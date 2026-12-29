import { DROP, LIFTS, type LiftKey } from '../../analysis/exercises'
import { FRONT_VMAX_OLY } from '../../tracking/frontDisc'
import { perspectiveCorrect } from '../../tracking/perspective'
import { DROP_TEMPLATE_RADIUS } from '../../tracking/manager'
import { navigate, type Screen } from '../app'
import { el, q } from '../dom'
import { FrameCanvas, type Pt } from '../frameCanvas'
import { fmtSec, fmtTime } from '../format'
import { flow, tracking } from '../state'
import { VideoError } from '../../video/source'
import { confirmDialog } from '../overlay'
import { keepAwake, letSleep } from '../wakeLock'
import type { GrayFrame, TrackSample } from '../../tracking/manager'

export function processing(): Screen {
  const src = flow.src
  if (!src || !flow.target || !(flow.mPerPx > 0)) { void navigate('new'); return { el: el('<section></section>') } }
  const target = flow.target
  const drop = flow.exercise === DROP
  const front = flow.view === 'frente' && !drop ? flow.front : null
  if (flow.view === 'frente' && !drop && !front) { void navigate('calibration'); return { el: el('<section></section>') } }

  const root = el(`<section class="processing-wrap">
    <div class="processing-video">
      <div class="video-top"><span>Análise em curso</span><span class="tag success" id="tag" role="status">A seguir o alvo</span></div>
      <div class="video-view" id="view"></div>
      <div class="video-controls"><span class="timeline"><i id="bar"></i></span><span class="mono" id="now">00:00.00</span></div>
    </div>
    <div class="processing-info"><div class="velo-spinner" id="spin"><span>V.</span></div>
      <p class="eyebrow">A processar no dispositivo</p><h1>A medir<br>o movimento<span class="accent">.</span></h1>
      <p class="muted">A acompanhar a barra frame a frame. Mantém a aplicação aberta.</p>
      <div class="progress-label"><b>${drop ? 'Trajetória da bola' : 'Trajetória da barra'}</b><span id="pct">0%</span></div><div class="progress" id="progBar" role="progressbar" aria-label="Análise do vídeo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="prog" style="width:0%"></i></div><p class="sr-only" id="progLive" role="status"></p>
      <div class="process-steps"><span class="done">✓ Vídeo preparado</span><span class="done">✓ Alvo calibrado</span><span class="current" id="stTrack">● A detetar trajetória</span><span id="stCalc">○ A calcular métricas</span></div>
      <div class="privacy"><span>▣</span> O vídeo permanece neste dispositivo.</div>
      <div class="side-actions" style="margin-top:18px"><button class="btn secondary" id="cancel">Cancelar</button></div>
    </div>
    <div class="error-demo hidden" id="lost" role="alert"><span class="error-icon">!</span><div><b id="lostTitle"></b><p id="lostHelp">${drop ? 'Toca na bola para voltar a acompanhá-la.' : 'Toca no disco para voltar a acompanhar a barra.'}</p></div><button class="btn primary hidden" id="loadVideo">Carregar vídeo</button><button class="btn secondary" id="finish">Usar o que já foi medido</button></div>
  </section>`)

  const fc = new FrameCanvas(src)
  q(root, '#view').append(fc.el)
  const tag = q(root, '#tag')
  let dead = false
  let done = false
  keepAwake()
  let waiting: ((p: Pt) => void) | null = null

  const samples: TrackSample[] = []
  const dt = 1 / src.fps
  const t0 = flow.trimStart
  const n = Math.max(1, Math.floor((flow.trimEnd - t0) / dt))

  const add = (s: TrackSample) => {
    samples.push(s)
    if (s.px) fc.ref = [{ x: s.px.lx, y: s.px.ly }, { x: s.px.rx, y: s.px.ry }] // de frente: uma linha entre os dois discos (mostra a inclinação)
    else { fc.path.push({ x: s.x, y: s.y }); fc.target = { x: s.x, y: s.y } }
  }
  let said = 0
  const paint = (k: number) => {
    const p = Math.round((k / n) * 100)
    q(root, '#pct').textContent = `${p}%`
    q(root, '#prog').style.width = `${p}%`
    q(root, '#bar').style.width = `${p}%`
    q(root, '#progBar').setAttribute('aria-valuenow', String(p))
    if (Math.floor(p / 25) > said) { said = Math.floor(p / 25); q(root, '#progLive').textContent = `Análise a ${said * 25}%` } // de 25 em 25%, para não falar sem parar
    q(root, '#now').textContent = fmtTime(k * dt)
    fc.render()
  }

  const finish = () => {
    stats.totalMs = performance.now() - runStart
    stats.videoS = stats.frames * dt
    flow.stats = { ...stats }
    flow.samples = front ? perspectiveCorrect(samples) : samples // de frente: escala que varia com a aproximação à câmara
    flow.saved = null // uma guardada aberta antes: sem isto, guardar esta análise escrevia por cima dela
    flow.decisions = []; flow.analysedAt = '' // análise nova: as decisões e a hora da anterior já não valem
    q(root, '#stTrack').textContent = '✓ Trajetória detetada'; q(root, '#stTrack').className = 'done'
    q(root, '#stCalc').textContent = '● A calcular métricas'; q(root, '#stCalc').className = 'current'
    done = true
    letSleep()
    void navigate('results')
  }
  q(root, '#finish').addEventListener('click', () => { if (waiting) { waiting = null; fc.pick(null) } ; stop = 'finish' })
  q(root, '#cancel').addEventListener('click', () => { dead = true; void navigate('calibration') })

  let stop: 'finish' | null = null

  /** Pausa e espera que o utilizador toque no disco (ou escolha usar o que já há). */
  const askHelp = (t: number): Promise<Pt | null> => {
    tag.textContent = 'Alvo perdido'; tag.classList.remove('success')
    q(root, '#lostTitle').textContent = `Perdi o alvo aos ${fmtSec(t - t0)}`
    q(root, '#lost').classList.remove('hidden')
    fc.el.scrollIntoView({ block: 'center' }) // o vídeo onde é preciso tocar fica à vista
    q(root, '#spin').style.animationPlayState = 'paused'
    return new Promise(res => {
      waiting = p => res(p)
      fc.pick(p => { fc.pick(null); waiting = null; res(p) })
      const poll = setInterval(() => { if (stop || dead) { clearInterval(poll); fc.pick(null); res(null) } }, 100)
    }).finally(() => {
      q(root, '#lost').classList.add('hidden'); q(root, '#spin').style.animationPlayState = 'running'
      tag.textContent = 'A seguir o alvo'; tag.classList.add('success')
    }) as Promise<Pt | null>
  }

  /** O vídeo deixou de dar imagem: espera por "Carregar vídeo" (true) ou por o utilizador parar (false). */
  const askVideo = (e: VideoError): Promise<boolean> => {
    const load = q(root, '#loadVideo'), help = q(root, '#lostHelp'), was = help.textContent
    tag.textContent = 'Vídeo por abrir'; tag.classList.remove('success')
    q(root, '#lostTitle').textContent = 'A análise parou'
    help.textContent = e.message
    load.classList.remove('hidden')
    q(root, '#finish').classList.toggle('hidden', samples.length <= 8)
    q(root, '#lost').classList.remove('hidden')
    q(root, '#lost').scrollIntoView({ block: 'center' })
    q(root, '#spin').style.animationPlayState = 'paused'
    return new Promise<boolean>(res => {
      const poll = setInterval(() => { if (stop || dead) { clearInterval(poll); res(false) } }, 100)
      load.onclick = () => { src.unlock(); clearInterval(poll); res(true) } // o unlock tem de ser a primeira coisa do toque
    }).finally(() => {
      load.classList.add('hidden'); help.textContent = was
      q(root, '#finish').classList.remove('hidden'); q(root, '#lost').classList.add('hidden')
      q(root, '#spin').style.animationPlayState = 'running'
      tag.textContent = 'A seguir o alvo'; tag.classList.add('success')
    })
  }
  /** `src.seek` que só devolve com um frame verdadeiro: sem imagem a análise espera, nunca segue um canvas vazio. */
  const seek = async (t: number): Promise<number> => {
    for (;;) {
      try { return await src.seek(t) } catch (e) { if (dead || !(e instanceof VideoError) || !(await askVideo(e))) throw e }
    }
  }

  const stats = { frames: 0, videoS: 0, totalMs: 0, seekMs: 0, grayMs: 0, trackMs: 0 }
  const timed = async <T>(k: 'seekMs' | 'grayMs' | 'trackMs', f: () => T | Promise<T>): Promise<T> => {
    const t = performance.now()
    try { return await f() } finally { stats[k] += performance.now() - t }
  }
  const runStart = performance.now()

  void (async () => {
    try {
      const tr = tracking()
      const tFirst = await seek(t0)
      fc.path = []
      // levantamento: segue o disco pelo contorno (não depende da rotação); bola: por modelo pequeno
      const first = await (front ? tr.startFront(src.gray(), front.l, front.r, tFirst, flow.diameterCm / 100, { slow: flow.slow, vMax: LIFTS[flow.exercise as LiftKey].kind === 'oly' ? FRONT_VMAX_OLY : 0 }) : tr.start(src.gray(), target.x, target.y, tFirst, drop ? { templateRadius: DROP_TEMPLATE_RADIUS } : { discRadius: flow.discR > 0 ? flow.discR : undefined, pair: flow.pair }))
      if (!first) throw new Error('O alvo está demasiado perto da borda do vídeo. Volta à calibração e marca-o mais ao centro.')
      add(first)
      paint(0)
      // Em paralelo: enquanto o worker segue o frame k, o ecrã já lê o frame k+1 (ler o vídeo é o passo mais lento).
      // Só há uma leitura de cada vez (o elemento de vídeo é um só).
      const read = async (k: number) => {
        const t = await timed('seekMs', () => seek(t0 + k * dt))
        return { t, frame: await timed('grayMs', () => src.gray()) }
      }
      // se a análise acabar antes de alguém esperar por esta leitura, a falha dela não é um erro da app
      const grab = (k: number) => { const p = read(k); p.catch(() => {}); return p }
      let nextP: Promise<{ t: number; frame: GrayFrame }> | null = n >= 1 ? grab(1) : null
      for (let k = 1; k <= n && !dead && !stop; k++) {
        // tempo real do frame (fps variável); se o seek devolver o mesmo frame, o Tracker ignora-o
        const { t, frame } = await nextP!
        const stepP = timed('trackMs', () => tr.step(frame, t))
        nextP = k < n ? grab(k + 1) : null
        const r = await stepP
        stats.frames++
        if (dead) return
        if (r.status === 'ok' || r.status === 'doubtful' || r.status === 'recovered') {
          if (r.sample.t > samples[samples.length - 1]!.t) add(r.sample)
        }
        else if (r.status === 'help' && front) {
          break // de frente não há ajuda manual: a análise usa o que já foi seguido (os dois discos perdidos)
        }
        else if (r.status === 'help') {
          await nextP?.catch(() => null) // deixa a leitura em curso acabar e volta ao frame onde o alvo se perdeu
          await seek(t)
          fc.render()
          const p = await askHelp(t)
          if (!p || dead) break
          const f2 = src.gray()
          if (!(await tr.resume(f2, p.x, p.y, t))) { q(root, '#lostTitle').textContent = 'Alvo demasiado perto da borda'; continue }
          add({ t, x: p.x, y: p.y, conf: 1, state: 'recovered' })
        }
        paint(k)
      }
      if (!dead) finish()
    } catch (e) {
      if (dead) return
      if (stop === 'finish' && samples.length > 8) return finish()
      letSleep() // com erro o ecrã já pode apagar
      tag.textContent = 'Erro'; tag.classList.remove('success')
      q(root, '#lostTitle').textContent = e instanceof Error ? e.message : String(e)
      q(root, '#lost').classList.remove('hidden')
      q(root, '#finish').textContent = samples.length > 8 ? 'Usar o que já foi medido' : 'Voltar à calibração'
      q(root, '#finish').onclick = () => { if (samples.length > 8) finish(); else void navigate('calibration') }
    }
  })()

  return {
    el: root,
    // voltar atrás (gesto, seta, separador) a meio da análise pergunta primeiro
    beforeLeave: async () => dead || done || confirmDialog('Parar a análise?', '<p>A análise está a meio. Se saíres, perde-se o que já foi seguido.</p>', 'Parar a análise', true),
    destroy: () => { dead = true; letSleep(); fc.pick(null) },
  }
}

