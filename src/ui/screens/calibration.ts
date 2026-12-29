import { DROP, exerciseName } from '../../analysis/exercises'
import { discFlattening } from '../../tracking/ellipse'
import { pairOf, scaleFromDisc, type Disc } from '../../tracking/disc'
import { CONFIRM_DTS, movedPair, type PairObs } from '../../tracking/pair'
import { frontRange, type Box } from '../../tracking/frontDisc'
import { holdRepeat } from '../hold'
import { navigate, type Screen } from '../app'
import { autoTrim, frameActivity } from '../../analysis/autotrim'
import { el, keySlider, q } from '../dom'
import { openModal } from '../overlay'
import { FrameCanvas, type Pt } from '../frameCanvas'
import { fmt, fmtTime } from '../format'
import { setPref } from '../prefs'
import { flow, tracking } from '../state'
import { slowFactor } from '../../video/timebase'

const MIN_GAP = 0.3
/** Distância mínima (px) entre os dois pontos de referência do teste de queda. */
const MIN_REF_PX = 20

type Phase = 'detecting' | 'ready' | 'center' | 'edge' | 'rim' | 'p1' | 'p2' | 'ball'

export function calibration(): Screen {
  const src = flow.src
  if (!src) { void navigate('new'); return { el: el('<section></section>') } }
  const drop = flow.exercise === DROP
  const front = flow.view === 'frente' && !drop

  const root = el(`<section>
    <div class="page-head compact"><div><p class="eyebrow">Passo 2 de 4 · Calibração</p><h1>Define o alvo<span class="accent">.</span></h1><p class="muted" id="sub">${drop ? 'Marca a escala e escolhe a bola.' : 'Confirma o disco para converter píxeis em centímetros.'}</p></div><span class="tag" id="tag" role="status"></span></div>
    <div class="video-workspace">
      <div class="video-stage">
        <div class="video-top"><span>${exerciseName(flow.exercise)}${drop ? '' : ` · ${fmt(flow.massKg, 1)} kg`}</span><span id="clock"></span></div>
        <div class="video-view" id="view"></div>
        <div class="no-video hidden" id="noVideo"><p id="noVideoMsg" role="alert"></p><button class="btn primary" id="loadVideo">Carregar vídeo</button></div>
        <div class="video-controls"><button class="control-btn" id="back" aria-label="Frame anterior">◀</button><button class="control-btn" id="fwd" aria-label="Frame seguinte">▶</button><span class="timeline" id="line" role="slider" aria-label="Posição no vídeo"><i></i></span><span class="mono" id="now"></span></div>
      </div>
      <div class="calibration-side panel">
        <span class="eyebrow">1 · ${drop ? 'Escala e bola' : 'Alvo'}</span><div class="h3-row"><h2 id="h3"></h2><button type="button" class="q-btn hidden" id="pairHelp" aria-label="O que é o tracejado azul?">?</button></div><p class="muted small-copy" id="help" aria-live="polite"></p>
        <div id="liftBox" class="${drop ? 'hidden' : ''}">
          <div class="target-preview"><div class="target-ring"><span></span></div><div><b id="tpTitle">Disco</b><small id="tpSub">—</small></div><span class="check" id="check"></span></div>
          <div class="cal-actions">
            <button class="btn secondary hidden" id="notDisc">Não é este</button>
            <button class="btn secondary hidden" id="notLeft">Não é o da esquerda</button>
            <button class="btn secondary hidden" id="notRight">Não é o da direita</button>
            <button class="btn secondary hidden" id="swapDisc">Trocar pelo disco de trás</button>
          </div>
          <div class="field"><label for="diam">Diâmetro real do disco</label><div class="input-unit"><input id="diam" type="number" inputmode="decimal" min="10" max="80" step="0.5"><span>cm</span></div></div>
        </div>
        <div id="dropBox" class="${drop ? '' : 'hidden'}">
          <div class="step-row" id="rowScale"><span class="step-dot" id="dotScale"></span><div><b>Escala</b><small id="scaleSub">Dois pontos a uma distância conhecida</small></div><button class="text-btn" id="redoScale">Refazer</button></div>
          <div class="step-row" id="rowBall"><span class="step-dot" id="dotBall"></span><div><b>Bola</b><small id="ballSub">No frame antes de a largares</small></div><button class="text-btn" id="redoBall">Refazer</button></div>
          <div class="field"><label for="dist">Distância real entre os pontos</label><div class="input-unit"><input id="dist" type="number" inputmode="decimal" min="0.1" max="10" step="0.01"><span>m</span></div><small class="hint">Mede-a com fita. Por defeito 1,00 m.</small></div>
        </div>
        <div class="side-actions"><button class="btn secondary" id="reset">${drop ? 'Repor tudo' : 'Repor alvo'}</button></div>
      </div>
    </div>
    <div class="trim-panel panel"><div><span class="eyebrow">2 · Intervalo da série</span><b>Recorta o início e o fim</b></div>
      <div class="trim-track" id="trim"><i id="trimFill"></i><span class="trim-handle left" id="hL" role="slider" aria-label="Início da série"></span><span class="trim-handle right" id="hR" role="slider" aria-label="Fim da série"></span></div>
      <span class="mono" id="trimLabel"></span><span class="tag success hidden" id="trimTag">Proposto automaticamente</span>
      <div class="trim-actions"><button class="btn secondary" id="setL">Início aqui</button><button class="btn secondary" id="setR">Fim aqui</button></div>
      <button class="btn secondary ${drop ? 'hidden' : ''}" id="autoTrim">Corte automático</button><button class="btn secondary ${drop ? 'hidden' : ''}" id="useAll">Usar o vídeo inteiro</button></div>
    <div class="save-row go-row"><p class="muted small-copy" id="okWhy"></p><button class="btn primary" id="ok" disabled>${drop ? 'Analisar queda' : 'Analisar série'} →</button></div>
  </section>`)

  const fc = new FrameCanvas(src)
  q(root, '#view').append(fc.el)
  const tag = q(root, '#tag'), diam = q<HTMLInputElement>(root, '#diam'), dist = q<HTMLInputElement>(root, '#dist'), ok = q<HTMLButtonElement>(root, '#ok')
  let cur = flow.trimStart
  let phase: Phase = drop ? 'p1' : 'detecting'
  let token = 0
  let seeking = Promise.resolve()
  let dead = false
  /** Sem um frame no ecrã ('opening', 'failed') não se procura o disco, não se aceitam toques e não se analisa. */
  let video: 'opening' | 'ok' | 'failed' = 'opening'
  /** true enquanto o corte automático percorre o vídeo (o botão Confirmar espera). */
  let scanning = false
  /** true se o disco foi detetado sozinho (e não marcado à mão). */
  let auto = false
  /** Vista de frente: que disco o utilizador está a corrigir ('l', 'r') ou os que já marcou à mão. */
  let pickSide: 'l' | 'r' | null = null
  let manual: Box[] = []

  const dur = src.duration
  const pct = (t: number) => `${(t / dur) * 100}%`
  const setText = (id: string, t: string) => { const e = q(root, id); if (e.textContent !== t) e.textContent = t } // só se mudou: as regiões vivas repetiam-se

  let syncTrim = () => {}, syncLine = () => {} // valores das barras para o leitor de ecrã (ligadas em baixo)
  const paintTrim = () => {
    q(root, '#hL').style.left = pct(flow.trimStart)
    q(root, '#hR').style.left = pct(flow.trimEnd)
    const f = q(root, '#trimFill')
    f.style.left = pct(flow.trimStart); f.style.right = `${100 - (flow.trimEnd / dur) * 100}%`
    setText('#trimLabel', `${fmtTime(flow.trimStart)} — ${fmtTime(flow.trimEnd)}`)
    syncTrim()
    q(root, '#trimTag').classList.toggle('hidden', flow.trimMode !== 'auto')
  }
  const paintClock = () => {
    syncLine()
    setText('#now', fmtTime(cur))
    setText('#clock', `${fmtTime(cur)} / ${fmtTime(dur)}`)
    q(root, '.timeline i').style.width = pct(cur)
  }
  const show = (t: number) => {
    cur = Math.max(0, Math.min(dur, t))
    paintClock()
    seeking = seeking.then(async () => { if (!dead && video === 'ok' && (await seekTo(cur)) !== null) fc.render() })
    return seeking
  }
  /** `src.seek` que mostra "Carregar vídeo" se o vídeo não der imagem; null nesse caso (e o que estava em curso fica cancelado). */
  const seekTo = async (t: number): Promise<number | null> => {
    try { return await src.seek(t) } catch (e) { videoFailed(e); return null }
  }
  const videoFailed = (e: unknown) => {
    if (dead) return
    token++
    scanning = false
    video = 'failed'
    setText('#noVideoMsg', e instanceof Error ? e.message : String(e))
    paint()
    q(root, '#noVideo').scrollIntoView({ block: 'center' })
  }
  /** Abre o vídeo no início da série, ao entrar e em cada "Carregar vídeo"; depois retoma o que estava por fazer. */
  const openVideo = async () => {
    video = 'opening'
    paint()
    const newFps = !src.fps
    try { await src.prepare(cur) } catch (e) { videoFailed(e); return }
    if (dead) return
    video = 'ok'
    if (newFps) flow.slow = slowFactor(flow.recFps, src.fps) // só agora se sabem os fps do ficheiro
    if (phase === 'detecting') return detect()
    paint()
    maybeAutoTrim()
  }

  let asked: Phase | null = null
  const toVideo = () => q(root, '#view').scrollIntoView({ block: 'start' })
  const setPanel = (h3: string, help: string, ready: boolean) => { setText('#h3', h3); setText('#help', help); ok.disabled = !ready || scanning || video !== 'ok'
    setText('#okWhy', scanning ? 'Espera pelo corte automático, ou cancela-o.' : ready || phase === 'detecting' ? '' : `Antes de analisar: ${h3.toLowerCase()}.`)
    // ao pedir um toque no disco, o vídeo inteiro fica à vista (o painel está por baixo dele)
    if (phase !== asked) { asked = phase; if (['center', 'edge', 'rim'].includes(phase)) toVideo() }
  }

  /** Painel e sobreposições do modo levantamento (disco). */
  const paintLift = () => {
    if (front) return paintFront()
    fc.ref = []
    fc.target = flow.target
    fc.disc = flow.target && flow.discR > 0 ? { ...flow.target, r: flow.discR } : null
    fc.back = flow.target && flow.discR > 0 && flow.pair ? { x: flow.target.x + flow.pair.dx, y: flow.target.y + flow.pair.dy, r: flow.discR * flow.pair.ratio } : null
    fc.render()
    const mpp = flow.discR > 0 ? scaleFromDisc(flow.discR, flow.diameterCm / 100) : 0
    flow.mPerPx = mpp
    setText('#tag', phase === 'detecting' ? 'A procurar o disco…' : auto ? '● Disco detetado' : '○ Alvo manual')
    tag.classList.toggle('success', phase === 'ready' && auto)
    const info = (title: string, sub: string, ready: boolean) => { setText('#tpTitle', title); setText('#tpSub', sub); setText('#check', ready ? '✓' : '') }
    if (phase === 'detecting') { setPanel('A procurar o disco', 'Pode demorar um ou dois segundos.', false); info('Disco', '—', false) }
    else if (phase === 'center') { setPanel('Toca no centro do disco', 'Não consegui detetar o disco. Toca no centro do disco ou na ponta da barra para definir o alvo; a lupa ajuda a afinar.', false); info('Alvo manual', 'Falta o centro', false) }
    else if (phase === 'edge') { setPanel('Toca no rebordo do disco', 'Agora toca num ponto do rebordo do disco, para eu saber o tamanho.', false); info('Alvo manual', 'Falta o rebordo', false) }
    else if (phase === 'rim') { setPanel('Toca no rebordo certo', 'Toca num ponto da borda de fora do disco inteiro (não no miolo escuro nem no anel de dentro).', false); info('Disco', 'Falta o rebordo', false) }
    else {
      setPanel('Confirma o disco', 'O círculo verde tem de ser o disco inteiro. Se não for, toca em “Não é este”.', mpp > 0)
      info('Disco olímpico', mpp ? `${fmt(flow.discR * 2, 0)} px · 1 px = ${fmt(mpp * 1000, 2)} mm` : '—', mpp > 0)
    }
    q(root, '#notDisc').classList.toggle('hidden', phase !== 'ready')
    q(root, '#swapDisc').classList.toggle('hidden', phase !== 'ready' || !flow.pair)
    q(root, '#pairHelp').classList.toggle('hidden', phase !== 'ready' || !flow.pair)
  }

  /** Vista de frente: dois retângulos verdes (esquerda e direita), a escala de cada um e o aviso se as alturas diferem mais de 10%. */
  const paintFront = () => {
    const fr = flow.front
    fc.ref = []; fc.disc = null; fc.back = null; fc.target = null
    fc.boxes = fr ? [fr.l, fr.r] : manual
    fc.render()
    const mm = (b: Box) => (flow.diameterCm / 100 / b.h) * 1000
    setText('#tag', phase === 'detecting' ? 'A procurar os discos…' : phase === 'ready' ? (auto ? '● Discos detetados' : '○ Discos marcados à mão') : '○ Marca os discos')
    tag.classList.toggle('success', phase === 'ready' && auto)
    const info = (title: string, sub: string, ready: boolean) => { setText('#tpTitle', title); setText('#tpSub', sub); setText('#check', ready ? '✓' : '') }
    if (phase === 'detecting') { setPanel('A procurar os discos', 'Pode demorar um ou dois segundos.', false); info('Discos de frente', '—', false) }
    else if (phase === 'center') { setPanel(manual.length ? 'Toca no outro disco' : 'Toca num disco', 'Não consegui detetar os dois discos. Toca num disco (a lupa ajuda) e depois no outro.', false); info('Discos de frente', `${manual.length} de 2`, false) }
    else if (phase === 'rim') { setPanel(`Toca no disco da ${pickSide === 'l' ? 'esquerda' : 'direita'}`, 'Toca no disco certo, no meio dele.', false); info('Discos de frente', '—', false) }
    else if (fr) {
      const diff = Math.abs(fr.l.h - fr.r.h) / ((fr.l.h + fr.r.h) / 2)
      const warn = diff > 0.1 ? ` Atenção: os discos têm alturas diferentes (${fmt(diff * 100, 0)}%): o atleta não está de frente para a câmara e a escala pode estar errada.` : ''
      flow.mPerPx = 0.001 // o seguimento de frente devolve a barra já em mm
      setPanel('Confirma os dois discos', `Os dois retângulos verdes têm de ser os discos, de cima a baixo. Se um não for, corrige-o em baixo.${warn}`, true)
      info('Discos de frente', `esq. ${fmt(fr.l.h, 0)} px (1 px = ${fmt(mm(fr.l), 2)} mm) · dir. ${fmt(fr.r.h, 0)} px (1 px = ${fmt(mm(fr.r), 2)} mm)`, true)
    }
    q(root, '#notDisc').classList.add('hidden')
    q(root, '#swapDisc').classList.add('hidden')
    q(root, '#pairHelp').classList.add('hidden')
    q(root, '#notLeft').classList.toggle('hidden', phase !== 'ready')
    q(root, '#notRight').classList.toggle('hidden', phase !== 'ready')
  }

  /** Painel e sobreposições do teste de queda: escala (2 pontos) e bola. */
  const paintDrop = () => {
    fc.disc = null
    fc.ref = flow.refPts
    fc.target = flow.target
    fc.render()
    const [a, b] = flow.refPts
    const px = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0
    flow.mPerPx = px > 0 && flow.refDistM > 0 ? flow.refDistM / px : 0
    const scaleOk = flow.mPerPx > 0, ballOk = flow.target !== null
    q(root, '#dotScale').classList.toggle('done', scaleOk)
    q(root, '#dotBall').classList.toggle('done', ballOk)
    q(root, '#rowScale').classList.toggle('active', phase === 'p1' || phase === 'p2')
    q(root, '#rowBall').classList.toggle('active', phase === 'ball')
    setText('#scaleSub', scaleOk ? `${fmt(px, 0)} px = ${fmt(flow.refDistM, 2)} m · 1 px = ${fmt(flow.mPerPx * 1000, 2)} mm` : phase === 'p2' ? 'Falta o segundo ponto' : 'Dois pontos a uma distância conhecida')
    setText('#ballSub', ballOk ? 'Bola marcada' : 'No frame antes de a largares')
    setText('#tag', phase === 'ready' ? '● Pronto' : phase === 'p1' ? 'Ponto 1 de 2' : phase === 'p2' ? 'Ponto 2 de 2' : 'Escolhe a bola')
    tag.classList.toggle('success', phase === 'ready')
    if (phase === 'p1') setPanel('Marca o primeiro ponto', 'Toca num ponto de referência (por exemplo uma marca na parede ou na régua). A lupa ajuda a afinar.', false)
    else if (phase === 'p2') setPanel('Marca o segundo ponto', `Toca no outro ponto, a ${fmt(flow.refDistM, 2)} m do primeiro (ajusta a distância se for outra).`, false)
    else if (phase === 'ball') setPanel('Toca na bola', 'Vai ao frame em que a bola ainda está parada, antes de a largares, e toca no centro dela. A análise começa nesse frame.', false)
    else setPanel('Tudo marcado', 'Confirma para analisar a queda. Podes refazer a escala ou a bola.', scaleOk && ballOk)
  }
  const paint = () => {
    const ok_ = video === 'ok'
    q(root, '#view').classList.toggle('hidden', video === 'failed')
    q(root, '#noVideo').classList.toggle('hidden', video !== 'failed')
    // com o disco detetado sozinho, um toque no vídeo não muda nada: para isso há "Não é este" e "Repor alvo"
    const canPick = drop || (front ? phase === 'center' || phase === 'rim' : phase !== 'detecting' && !(phase === 'ready' && auto))
    fc.pick(ok_ && canPick ? onPick : null)
    for (const id of ['#reset', '#autoTrim', '#useAll', '#setL', '#setR', '#back', '#fwd']) q<HTMLButtonElement>(root, id).disabled = !ok_
    if (!ok_) { fc.disc = fc.back = fc.target = null; fc.ref = []; fc.boxes = []; fc.render() } else if (drop) paintDrop(); else paintLift()
    if (ok_) return
    const failed = video === 'failed'
    setText('#tag', failed ? 'Vídeo por abrir' : 'A abrir o vídeo…')
    tag.classList.remove('success')
    setPanel(failed ? 'Falta abrir o vídeo' : 'A abrir o vídeo', failed ? 'Toca em “Carregar vídeo”.' : 'Pode demorar um ou dois segundos.', false)
    setText('#okWhy', failed ? 'Antes de analisar: carrega o vídeo.' : '')
    for (const id of ['#notDisc', '#swapDisc', '#pairHelp', '#notLeft', '#notRight']) q(root, id).classList.add('hidden')
  }
  q(root, '#pairHelp').addEventListener('click', () => {
    const c = el('<div class="modal-body"><h2>O tracejado azul</h2><div class="confirm-text"><p>É o disco do outro lado da barra, que também vi nos primeiros frames. Serve de apoio quando o disco da frente fica tapado.</p><p>Se o círculo verde for afinal esse, toca em “Trocar pelo disco de trás”.</p></div><div class="guide-actions"><button class="btn primary" data-autofocus>Percebi</button></div></div>')
    const close = openModal(c, 'O tracejado azul')
    c.querySelector('button')!.addEventListener('click', close)
  })

  /** Mede o achatamento do disco no frame que está no ecrã (centro e raio já confirmados). */
  const measureFlat = (back: { x: number; y: number; r: number } | null = null) => { flow.discFlat = !front && flow.target && flow.discR > 0 ? discFlattening(src.gray(), flow.target.x, flow.target.y, flow.discR, back) : null }
  const detect = async () => {
    const my = ++token
    phase = 'detecting'; flow.target = null; flow.discR = 0; paint()
    await seeking
    if (my !== token || dead || video !== 'ok') return
    if (front) return detectFront(my)
    const side = Math.max(src.w, src.h)
    const d = await tracking().findDisc(src.gray(), Math.max(12, Math.round(side * 0.03)), Math.round(side * 0.3))
    if (my !== token || dead) return
    if (d && d.coverage >= 0.5) {
      useDisc(d); phase = 'ready'; auto = true; measureFlat(d.back)
      paint()
      // com o corte automático por fazer, o disco volta a ser procurado no novo início: confirma-se aí
      if (flow.trimMode !== 'none') await confirmPairOverTime(d, my)
      if (my !== token || dead) return
    } else { phase = 'center'; auto = false; flow.pair = null }
    paint()
    maybeAutoTrim()
  }

  /** Vista de frente: procura os dois discos; se não os encontra, o utilizador toca em cada um. */
  const detectFront = async (my: number) => {
    const [hMin, hMax] = frontRange({ h: src.h })
    const r = await tracking().findFront(src.gray(), hMin, hMax)
    if (my !== token || dead) return
    manual = []
    if (r?.right) { setFront(r.left, r.right); phase = 'ready'; auto = true } else { flow.front = null; flow.target = null; flow.discR = 0; phase = 'center'; auto = false }
    paint()
    maybeAutoTrim()
  }
  /** Os dois discos confirmados: o alvo (para o resto do fluxo) é o meio da barra. */
  const setFront = (a: Box, b: Box) => {
    const [l, r] = a.x < b.x ? [a, b] : [b, a]
    flow.front = { l, r }
    flow.target = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 }
    flow.discR = (l.h + r.h) / 4
    flow.mPerPx = 0.001
  }
  /** Toque num disco (vista de frente): fica a caixa com mais contorno ali; corrige um dos lados ou marca os dois à mão. */
  const pickFront = async (p: Pt) => {
    const my = ++token
    const prev = phase
    phase = 'detecting'; paint()
    await seeking
    if (my !== token || dead) return
    const [hMin, hMax] = frontRange({ h: src.h })
    const r = await tracking().findFront(src.gray(), hMin, hMax, p)
    if (my !== token || dead) return
    if (!r) { phase = prev; paint(); setText('#help', 'Não encontrei um disco aí. Toca mais perto do meio do disco.'); return }
    if (prev === 'rim' && flow.front && pickSide) {
      setFront(pickSide === 'l' ? r.left : flow.front.l, pickSide === 'l' ? flow.front.r : r.left)
      phase = 'ready'; auto = false
    } else {
      manual.push(r.left)
      if (manual.length === 2) { setFront(manual[0]!, manual[1]!); manual = []; phase = 'ready'; auto = false } else phase = 'center'
    }
    paint()
    if (phase === 'ready') maybeAutoTrim()
  }

  /** Corte automático por defeito: uma vez por vídeo, assim que o disco está confirmado, se o utilizador ainda não cortou. */
  const maybeAutoTrim = () => { if (!drop && phase === 'ready' && flow.trimMode === 'none') void runAutoTrim() }

  /** O início da série mudou: o disco volta a ser procurado; no teste de queda a bola tem de ser marcada de novo. */
  const startChanged = () => {
    if (video !== 'ok') return
    if (!drop) return detect()
    flow.target = null
    phase = flow.refPts.length === 2 ? 'ball' : 'p1'
    paint()
  }

  /**
   * O disco de trás só fica como par (e só aparece a tracejado) depois de se confirmar em ≥3 frames com a barra já a mexer-se
   * (`movedPair`); na dúvida não se mostra nenhum. No fim volta ao frame que estava no ecrã.
   */
  const confirmPairOverTime = async (d: Disc, my: number) => {
    if (!d.back) return // sem par num frame, só se aprende durante o seguimento
    const obs: PairObs[] = [{ ...pairOf(d)!, fx: d.x, fy: d.y }]
    let at = { x: d.x, y: d.y, r: d.r }
    const t0 = cur
    let pair = null
    for (const dt of CONFIRM_DTS) {
      if (t0 + dt > dur) break
      await seekTo(t0 + dt)
      if (my !== token || dead) return
      const o = await tracking().pairAt(src.gray(), at.x, at.y, at.r)
      if (my !== token || dead) return
      if (!o) continue
      at = o.front
      if (o.obs) obs.push(o.obs)
      if ((pair = movedPair(obs, d.r))) break
    }
    await seekTo(cur)
    if (my !== token || dead) return
    flow.pair = pair
    paint()
  }

  /** O disco da frente passa a ser o alvo e a escala; o de trás só conta depois de confirmado (`confirmPairOverTime`). */
  const useDisc = (d: Disc) => { flow.target = { x: d.x, y: d.y }; flow.discR = d.r; flow.pair = null }

  const discRange = () => { const side = Math.max(src.w, src.h); return [Math.max(12, Math.round(side * 0.03)), Math.round(side * 0.3)] as const }

  /** "Não é este": o utilizador toca no rebordo certo e fica o círculo mais forte que passa por aí. */
  const pickRim = async (p: Pt) => {
    const my = ++token
    phase = 'detecting'; paint()
    await seeking
    if (my !== token || dead) return
    const [rMin, rMax] = discRange()
    const d = await tracking().findDisc(src.gray(), rMin, rMax, { through: p })
    if (my !== token || dead) return
    if (d && d.coverage >= 0.4) {
      useDisc(d); auto = true; phase = 'ready'; measureFlat(d.back)
    } else {
      auto = false; phase = 'center'; flow.target = null; flow.discR = 0; flow.pair = null
    }
    paint()
    if (phase === 'center') setText('#help', 'Não encontrei um círculo aí. Toca no centro do disco e depois no rebordo.')
    else if (flow.trimMode === 'none') maybeAutoTrim()
    else if (d) await confirmPairOverTime(d, my)
  }

  /** Alvo marcado à mão (centro e rebordo): se à volta do centro há um círculo forte e maior (o disco inteiro, quando se tocou no miolo), fica esse. */
  const snapToRim = async () => {
    const c = flow.target, r0 = flow.discR
    if (!c || r0 <= 0) return
    const my = ++token
    await seeking
    if (my !== token || dead) return
    const [rMin, rMax] = discRange()
    const d = await tracking().findDisc(src.gray(), Math.max(rMin, Math.round(r0 * 0.6)), Math.min(rMax, Math.round(r0 * 3)), { center: { x: c.x, y: c.y, maxDist: 0.25 * r0 } })
    if (my !== token || dead || !flow.target || phase !== 'ready') return
    if (d && d.coverage >= 0.6 && d.r >= 1.1 * r0) {
      useDisc(d); measureFlat(d.back); paint()
      setText('#help', 'Ajustei ao rebordo de fora do disco. Confirma que o círculo verde é o disco inteiro.')
    }
  }

  const pickLift = (p: Pt) => {
    if (phase === 'detecting') return
    if (front) { if (phase === 'center' || phase === 'rim') void pickFront(p); return }
    if (cur > flow.trimEnd - MIN_GAP) { setText('#help', 'O alvo tem de estar antes do fim da série.'); return }
    if (phase === 'rim') { void pickRim(p); return }
    if (phase === 'center') { auto = false; flow.trimStart = cur; flow.target = p; flow.discR = 0; phase = 'edge'; paintTrim() }
    else if (phase === 'edge' && flow.target) {
      flow.discR = Math.max(4, Math.hypot(p.x - flow.target.x, p.y - flow.target.y)); phase = 'ready'; measureFlat(); paint(); maybeAutoTrim()
      void snapToRim()
      return
    }
    else if (flow.target) { flow.trimStart = cur; flow.target = p; paintTrim() }
    paint()
  }

  const pickDrop = (p: Pt) => {
    if (phase === 'p1') { flow.refPts = [p]; phase = 'p2' }
    else if (phase === 'p2') {
      const a = flow.refPts[0]!
      if (Math.hypot(p.x - a.x, p.y - a.y) < MIN_REF_PX) { setText('#help', 'Os dois pontos estão demasiado perto: toca noutro sítio, mais afastado.'); return }
      flow.refPts = [a, p]; phase = flow.target ? 'ready' : 'ball'
    } else {
      if (cur > flow.trimEnd - MIN_GAP) { setText('#help', 'A bola tem de estar marcada antes do fim da série.'); return }
      flow.trimStart = cur; flow.target = p; phase = flow.refPts.length === 2 ? 'ready' : 'p1'; paintTrim()
    }
    paint()
  }
  const onPick = (p: Pt) => (drop ? pickDrop(p) : pickLift(p))

  // recorte: arrastar as pegas (ou usar os botões)
  const drag = (handle: HTMLElement, side: 'L' | 'R') => {
    let on = false
    const t = (e: PointerEvent) => {
      const b = q(root, '#trim').getBoundingClientRect()
      return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * dur
    }
    handle.addEventListener('pointerdown', e => { markManual(); on = true; handle.setPointerCapture(e.pointerId); e.preventDefault() })
    handle.addEventListener('pointermove', e => {
      if (!on) return
      const v = t(e)
      if (side === 'L') flow.trimStart = Math.min(v, flow.trimEnd - MIN_GAP)
      else flow.trimEnd = Math.max(v, flow.trimStart + MIN_GAP)
      paintTrim(); void show(side === 'L' ? flow.trimStart : flow.trimEnd)
    })
    handle.addEventListener('pointerup', () => { if (on) { on = false; if (side === 'L') void startChanged() } })
  }
  drag(q(root, '#hL'), 'L'); drag(q(root, '#hR'), 'R')
  const syncL = keySlider(q(root, '#hL'), { step: 0.1, get: () => flow.trimStart, range: () => [0, flow.trimEnd - MIN_GAP], text: fmtTime, set: v => { markManual(); flow.trimStart = v; paintTrim(); void show(v) }, done: () => void startChanged() })
  const syncR = keySlider(q(root, '#hR'), { step: 0.1, get: () => flow.trimEnd, range: () => [flow.trimStart + MIN_GAP, dur], text: fmtTime, set: v => { markManual(); flow.trimEnd = v; paintTrim(); void show(v) } })
  syncTrim = () => { syncL(); syncR() }
  syncLine = keySlider(q(root, '#line'), { get step() { return 1 / (src.fps || 30) }, get: () => cur, range: () => [0, dur], text: fmtTime, set: v => void show(v) })

  q(root, '#setL').addEventListener('click', () => { markManual(); flow.trimStart = Math.min(cur, flow.trimEnd - MIN_GAP); paintTrim(); void show(flow.trimStart).then(startChanged) })
  q(root, '#setR').addEventListener('click', () => { markManual(); flow.trimEnd = Math.max(cur, flow.trimStart + MIN_GAP); paintTrim() })

  /** O utilizador mexeu no corte: a partir daqui nunca se muda sozinho. Cancela um corte automático em curso. */
  function markManual() {
    flow.trimMode = 'manual'
    scanning = false
    q(root, '#trimTag').classList.add('hidden')
    autoBtn.textContent = 'Corte automático'
  }
  q(root, '#useAll').addEventListener('click', () => {
    markManual()
    flow.trimStart = 0; flow.trimEnd = dur
    paintTrim()
    void show(0).then(startChanged)
  })

  // corte automático: percorre o vídeo a 10 amostras/s, mede o movimento à volta do disco e propõe início e fim.
  // Corre sozinho quando o disco é detetado (só se o corte ainda não foi decidido) e também no botão.
  const autoBtn = q<HTMLButtonElement>(root, '#autoTrim')
  const runAutoTrim = async () => {
    if (scanning || drop || video !== 'ok') return
    scanning = true
    autoBtn.textContent = 'Cancelar corte'
    paint()
    let result: { start: number; end: number } | null = null
    let cancelled = false
    try {
      const step = 0.1
      const n = Math.floor(dur / step) + 1
      const x0 = flow.front ? flow.front.l.x - flow.front.l.w : flow.target && flow.discR > 0 ? flow.target.x - 1.3 * flow.discR : 0
      const x1 = flow.front ? flow.front.r.x + flow.front.r.w : flow.target && flow.discR > 0 ? flow.target.x + 1.3 * flow.discR : src.w
      const times: number[] = [], act: number[] = []
      let prev: ReturnType<typeof src.gray> | null = null
      for (let i = 0; i < n && scanning && !dead; i++) {
        const t = await seekTo(i * step)
        if (t === null) break
        const g = src.gray()
        times.push(t); act.push(prev ? frameActivity(prev, g, x0, x1) : 0)
        prev = g
        if (i % 5 === 0) setText('#trimLabel', `A procurar o movimento… ${Math.round((i / n) * 100)}%`)
      }
      if (dead) return
      if (video !== 'ok') { autoBtn.textContent = 'Corte automático'; paintTrim(); return } // volta a correr quando o vídeo abrir
      cancelled = !scanning
      if (!cancelled) result = autoTrim(times, act, dur)
    } catch (e) {
      setText('#help', `Não consegui cortar sozinho: ${e instanceof Error ? e.message : e}`)
      cancelled = true
    }
    scanning = false
    autoBtn.textContent = 'Corte automático'
    if (flow.trimMode === 'manual') { paintTrim(); paint(); return } // o utilizador mexeu entretanto: o corte dele vale
    if (!result) {
      if (!cancelled) { flow.trimMode = 'tried'; setText('#help', 'Não encontrei um movimento claro neste vídeo. Corta à mão com “Início aqui” e “Fim aqui”.') }
      else flow.trimMode = 'tried'
      paintTrim(); paint(); void show(flow.trimStart)
      return
    }
    flow.trimMode = 'auto'
    flow.trimStart = result.start; flow.trimEnd = Math.max(result.end, result.start + MIN_GAP)
    paintTrim()
    await show(flow.trimStart)
    await startChanged() // o disco é procurado outra vez no novo início
  }
  autoBtn.addEventListener('click', () => { if (scanning) { markManual(); return } flow.trimMode = 'none'; void runAutoTrim() }) // segundo toque cancela
  const step = (d: number) => void show(cur + d / (src.fps || 30))
  holdRepeat(q(root, '#back'), () => step(-1))
  holdRepeat(q(root, '#fwd'), () => step(1))
  q(root, '#line').addEventListener('pointerdown', e => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect()
    void show(((e.clientX - b.left) / b.width) * dur)
  })

  q(root, '#swapDisc').addEventListener('click', () => {
    const t = flow.target, pr = flow.pair, r = flow.discR
    if (!t || !pr) return
    // o disco de trás passa a alvo e a escala; o vetor e a razão invertem-se
    flow.target = { x: t.x + pr.dx, y: t.y + pr.dy }; flow.discR = flow.discR * pr.ratio
    flow.pair = { dx: -pr.dx, dy: -pr.dy, ratio: 1 / pr.ratio }
    measureFlat({ ...t, r }); paint()
  })
  q(root, '#notDisc').addEventListener('click', () => { token++; phase = 'rim'; paint() })
  q(root, '#notLeft').addEventListener('click', () => { token++; pickSide = 'l'; phase = 'rim'; paint() })
  q(root, '#notRight').addEventListener('click', () => { token++; pickSide = 'r'; phase = 'rim'; paint() })
  q(root, '#reset').addEventListener('click', () => {
    if (!drop) { void show(flow.trimStart).then(detect); return }
    flow.refPts = []; flow.target = null; phase = 'p1'; paint()
  })
  q(root, '#redoScale').addEventListener('click', () => { flow.refPts = []; phase = 'p1'; paint(); toVideo() })
  q(root, '#redoBall').addEventListener('click', () => { flow.target = null; phase = flow.refPts.length === 2 ? 'ball' : 'p1'; paint(); toVideo() })

  diam.value = String(flow.diameterCm)
  diam.addEventListener('input', () => {
    const v = Number(diam.value)
    if (v >= 10 && v <= 80) { flow.diameterCm = v; setPref('velo.diameter', String(v)); paint() }
  })
  dist.value = flow.refDistM.toFixed(2)
  dist.addEventListener('input', () => {
    const v = Number(dist.value)
    if (v >= 0.1 && v <= 10) { flow.refDistM = v; setPref('velo.refdist', String(v)); paint() }
  })
  ok.addEventListener('click', () => { if (flow.mPerPx > 0 && flow.target) void navigate('processing') })

  paintTrim(); paintClock()
  if (drop) phase = flow.refPts.length === 2 ? (flow.target ? 'ready' : 'ball') : 'p1'
  q(root, '#loadVideo').addEventListener('click', () => { src.unlock(); void openVideo() }) // o unlock tem de ser a primeira coisa do toque
  void openVideo()
  return { el: root, destroy: () => { dead = true; token++; fc.pick(null) } }
}
