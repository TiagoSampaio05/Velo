import { LIFTS } from '../../analysis/exercises'
import { scaleFromDisc } from '../../tracking/disc'
import { navigate, type Screen } from '../app'
import { el, q } from '../dom'
import { FrameCanvas, type Pt } from '../frameCanvas'
import { fmt, fmtTime } from '../format'
import { flow, tracking } from '../state'

const MIN_GAP = 0.3

export function calibration(): Screen {
  const src = flow.src
  if (!src) { void navigate('new'); return { el: el('<section></section>') } }

  const root = el(`<section>
    <div class="page-head compact"><div><p class="eyebrow">Passo 2 de 4 · Calibração</p><h1>Define o alvo<span class="accent">.</span></h1><p class="muted" id="sub">Confirma o disco para converter píxeis em centímetros.</p></div><span class="tag" id="tag">A procurar o disco…</span></div>
    <div class="video-workspace">
      <div class="video-stage">
        <div class="video-top"><span>${LIFTS[flow.exercise].nome} · ${fmt(flow.massKg, 1)} kg</span><span id="clock"></span></div>
        <div class="video-view" id="view"></div>
        <div class="video-controls"><button class="control-btn" id="back" aria-label="Frame anterior">◀</button><button class="control-btn" id="fwd" aria-label="Frame seguinte">▶</button><span class="timeline" id="line" role="slider" aria-label="Posição no vídeo"><i></i></span><span class="mono" id="now"></span></div>
      </div>
      <div class="calibration-side panel">
        <span class="eyebrow">1 · Alvo</span><h3 id="h3">A procurar o disco</h3><p class="muted small-copy" id="help"></p>
        <div class="target-preview"><div class="target-ring"><span></span></div><div><b id="tpTitle">Disco</b><small id="tpSub">—</small></div><span class="check" id="check"></span></div>
        <div class="field"><label for="diam">Diâmetro real do disco</label><div class="input-unit"><input id="diam" type="number" inputmode="decimal" min="10" max="80" step="0.5"><span>cm</span></div></div>
        <div class="side-actions"><button class="btn secondary" id="reset">Repor alvo</button><button class="btn primary" id="ok" disabled>Confirmar alvo →</button></div>
      </div>
    </div>
    <div class="trim-panel panel"><div><span class="eyebrow">2 · Intervalo da série</span><b>Recorta o início e o fim</b></div>
      <div class="trim-track" id="trim"><i id="trimFill"></i><span class="trim-handle left" id="hL" role="slider" aria-label="Início da série"></span><span class="trim-handle right" id="hR" role="slider" aria-label="Fim da série"></span></div>
      <span class="mono" id="trimLabel"></span></div>
    <div class="trim-actions"><button class="btn secondary" id="setL">Início aqui</button><button class="btn secondary" id="setR">Fim aqui</button></div>
  </section>`)

  const fc = new FrameCanvas(src)
  q(root, '#view').append(fc.el)
  const tag = q(root, '#tag'), diam = q<HTMLInputElement>(root, '#diam'), ok = q<HTMLButtonElement>(root, '#ok')
  let cur = flow.trimStart
  let phase: 'detecting' | 'ready' | 'center' | 'edge' = 'detecting'
  let token = 0
  let seeking = Promise.resolve()
  let dead = false
  /** true se o disco foi detetado sozinho (e não marcado à mão). */
  let auto = false

  const dur = src.duration
  const pct = (t: number) => `${(t / dur) * 100}%`

  const paintTrim = () => {
    q(root, '#hL').style.left = pct(flow.trimStart)
    q(root, '#hR').style.left = pct(flow.trimEnd)
    const f = q(root, '#trimFill')
    f.style.left = pct(flow.trimStart); f.style.right = `${100 - (flow.trimEnd / dur) * 100}%`
    q(root, '#trimLabel').textContent = `${fmtTime(flow.trimStart)} — ${fmtTime(flow.trimEnd)}`
  }
  const paintClock = () => {
    q(root, '#now').textContent = fmtTime(cur)
    q(root, '#clock').textContent = `${fmtTime(cur)} / ${fmtTime(dur)}`
    q(root, '.timeline i').style.width = pct(cur)
  }
  const show = (t: number) => {
    cur = Math.max(0, Math.min(dur, t))
    paintClock()
    seeking = seeking.then(async () => { if (!dead) { await src.seek(cur); fc.render() } })
    return seeking
  }

  const paintTarget = () => {
    fc.target = flow.target
    fc.disc = flow.target && flow.discR > 0 ? { ...flow.target, r: flow.discR } : null
    fc.render()
    const mpp = flow.discR > 0 ? scaleFromDisc(flow.discR, flow.diameterCm / 100) : 0
    flow.mPerPx = mpp
    const set = (t: boolean, h3: string, help: string, title: string, sub: string, ready: boolean) => {
      tag.textContent = phase === 'detecting' ? 'A procurar o disco…' : auto ? '● Disco detetado' : '○ Alvo manual'
      tag.classList.toggle('success', t && auto)
      q(root, '#h3').textContent = h3; q(root, '#help').textContent = help
      q(root, '#tpTitle').textContent = title; q(root, '#tpSub').textContent = sub
      q(root, '#check').textContent = ready ? '✓' : ''
      ok.disabled = !ready
    }
    if (phase === 'detecting') set(false, 'A procurar o disco', 'Pode demorar um ou dois segundos.', 'Disco', '—', false)
    else if (phase === 'center') set(false, 'Toca no centro do disco', 'Não consegui detetar o disco. Toca no centro do disco ou na ponta da barra para definir o alvo; a lupa ajuda a afinar.', 'Alvo manual', 'Falta o centro', false)
    else if (phase === 'edge') set(false, 'Toca no rebordo do disco', 'Agora toca num ponto do rebordo do disco, para eu saber o tamanho.', 'Alvo manual', 'Falta o rebordo', false)
    else set(flow.target !== null && flow.discR > 0 && fc.disc !== null, 'Confirma o disco', 'Toca no centro do disco no vídeo para ajustar a posição.', 'Disco olímpico', mpp ? `${fmt(flow.discR * 2, 0)} px · 1 px = ${fmt(mpp * 1000, 2)} mm` : '—', mpp > 0)
  }

  const detect = async () => {
    const my = ++token
    phase = 'detecting'; flow.target = null; flow.discR = 0; paintTarget()
    await seeking
    const side = Math.max(src.w, src.h)
    const d = await tracking().findDisc(src.gray(), Math.max(12, Math.round(side * 0.03)), Math.round(side * 0.3))
    if (my !== token || dead) return
    if (d && d.coverage >= 0.5) {
      flow.target = { x: d.x, y: d.y }; flow.discR = d.r; phase = 'ready'; auto = true
    } else { phase = 'center'; auto = false }
    paintTarget()
  }

  fc.pick((p: Pt) => {
    if (phase === 'detecting') return
    if (cur > flow.trimEnd - MIN_GAP) { q(root, '#help').textContent = 'O alvo tem de estar antes do fim da série.'; return }
    if (phase === 'center') { auto = false; flow.trimStart = cur; flow.target = p; flow.discR = 0; phase = 'edge'; paintTrim() }
    else if (phase === 'edge' && flow.target) { flow.discR = Math.max(4, Math.hypot(p.x - flow.target.x, p.y - flow.target.y)); phase = 'ready' }
    else if (flow.target) { flow.trimStart = cur; flow.target = p; paintTrim() }
    paintTarget()
  })

  // recorte: arrastar as pegas (ou usar os botões)
  const drag = (handle: HTMLElement, side: 'L' | 'R') => {
    let on = false
    const t = (e: PointerEvent) => {
      const b = q(root, '#trim').getBoundingClientRect()
      return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * dur
    }
    handle.addEventListener('pointerdown', e => { on = true; handle.setPointerCapture(e.pointerId); e.preventDefault() })
    handle.addEventListener('pointermove', e => {
      if (!on) return
      const v = t(e)
      if (side === 'L') flow.trimStart = Math.min(v, flow.trimEnd - MIN_GAP)
      else flow.trimEnd = Math.max(v, flow.trimStart + MIN_GAP)
      paintTrim(); void show(side === 'L' ? flow.trimStart : flow.trimEnd)
    })
    handle.addEventListener('pointerup', () => { if (on) { on = false; if (side === 'L') void detect() } })
  }
  drag(q(root, '#hL'), 'L'); drag(q(root, '#hR'), 'R')

  q(root, '#setL').addEventListener('click', () => { flow.trimStart = Math.min(cur, flow.trimEnd - MIN_GAP); paintTrim(); void show(flow.trimStart).then(detect) })
  q(root, '#setR').addEventListener('click', () => { flow.trimEnd = Math.max(cur, flow.trimStart + MIN_GAP); paintTrim() })
  const step = (d: number) => void show(cur + d / src.fps)
  q(root, '#back').addEventListener('click', () => step(-1))
  q(root, '#fwd').addEventListener('click', () => step(1))
  q(root, '#line').addEventListener('pointerdown', e => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect()
    void show(((e.clientX - b.left) / b.width) * dur)
  })
  q(root, '#reset').addEventListener('click', () => { void show(flow.trimStart).then(detect) })
  diam.value = String(flow.diameterCm)
  diam.addEventListener('input', () => {
    const v = Number(diam.value)
    if (v >= 10 && v <= 80) { flow.diameterCm = v; localStorage.setItem('velo.diameter', String(v)); paintTarget() }
  })
  ok.addEventListener('click', () => { if (flow.mPerPx > 0) void navigate('processing') })

  paintTrim(); paintClock()
  void show(flow.trimStart).then(detect)
  return { el: root, destroy: () => { dead = true; token++; fc.pick(null) } }
}
