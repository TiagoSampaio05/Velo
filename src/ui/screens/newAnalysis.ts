import { DROP, LIFTS, type ExerciseKey, type LiftKey } from '../../analysis/exercises'
import { VideoSource } from '../../video/source'
import { DEFAULT_REC_FPS, isUhd, slowFactor } from '../../video/timebase'
import { athleteLabels } from '../../storage/athletes'
import { filmDateProblem, localDay } from '../../storage/dates'
import { newId } from '../../storage/id'
import { navigate, type Screen } from '../app'
import { db } from '../db'
import { el, esc, fieldError, q } from '../dom'
import { fmtTime } from '../format'
import { showFrontGuide, showHalfSquatGuide } from '../guide'
import { lastLoad, saveLoad, setPref, stepLoad } from '../prefs'
import { flow, tracking } from '../state'
import { confirmDialog } from '../overlay'

const ICONS: Record<LiftKey, string> = { agach: '▥', meioAgach: '▤', supino: '↗', arranque: '⇡', metida: '⇧', arremesso: '↟' }
const NEW = '__new__'

export async function newAnalysis(): Promise<Screen> {
  tracking() // o worker carrega já: se outro separador atualizar a app a meio, esta análise acaba com o seu
  const athletes = (await (await db()).all('athletes')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
  if (!athletes.some(a => a.id === flow.athleteId)) flow.athleteId = athletes[0]?.id ?? NEW
  /** fps a que a câmara gravou (120 ou 240) ou 0 se não foi câmara lenta. */
  let recFps = flow.recFps || (flow.slow > 1 ? 240 : DEFAULT_REC_FPS)

  const labels = athleteLabels(athletes)
  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Passo 1 de 4</p><h1>Nova análise<span class="accent">.</span></h1><p class="muted">Define os detalhes da série antes de escolher o vídeo.</p></div></div>
    <div class="form-layout">
      <div class="panel form-panel">
        <p class="repeat-note hidden" id="repeatNote"></p>
        <div class="field" id="fAthlete"><label for="athlete">Atleta</label><div class="select-wrap"><select id="athlete">
          ${athletes.map(a => `<option value="${esc(a.id)}">${esc(labels.get(a.id)!)}</option>`).join('')}<option value="${NEW}">＋ Novo atleta…</option></select><span>⌄</span></div>
          <input id="aname" class="text-input" type="text" placeholder="Nome do atleta" aria-label="Nome do atleta" autocomplete="off" maxlength="60"></div>
        <div class="field" id="fEx"><label id="exLabel">Exercício</label><div class="exercise-grid" role="group" aria-labelledby="exLabel">
          ${(Object.keys(LIFTS) as LiftKey[]).map(k => `<button class="exercise" data-ex="${k}"><span aria-hidden="true">${ICONS[k]}</span><b>${LIFTS[k].nome}</b></button>`).join('')}
          <button class="exercise exercise-validate" data-ex="${DROP}"><span aria-hidden="true">⤓</span><b>Teste de queda (validação)</b></button>
        </div>
          <p class="drop-note hidden" id="halfNote">Meio agachamento: desce até ~90° de joelho, sempre à mesma profundidade. <button type="button" class="text-btn" id="halfGuide">O que conta como meio agachamento</button></p>
          <p class="drop-note hidden" id="dropNote">Larga uma bola de uma altura conhecida, em frente a dois pontos de distância medida com fita (por exemplo 1,00 m), e filma com o telemóvel parado. O resultado diz se a escala e o fator de câmara lenta estão certos: a gravidade tem de dar perto de 9,81 m/s².</p></div>
        <div class="field" id="fView"><label id="viewLabel">Vista</label><div class="segmented" role="group" aria-labelledby="viewLabel"><button class="seg" data-view="lado">De lado</button><button class="seg" data-view="frente">De frente<i class="exp-tag hidden" id="expTag">Experimental</i></button></div>
          <small class="hint hidden" id="viewHint">Os dois discos têm de se ver inteiros durante toda a série. Só mede o movimento vertical. <span id="olyFrontNote" class="hidden"><b>Experimental:</b> de frente não há trajetória da barra; de lado é a vista recomendada nos olímpicos. Tem de ser em câmara lenta (120 ou 240 fps).</span> <button type="button" class="text-btn" id="frontGuide">Filmar de frente</button></small></div>
        <div class="field" id="fLoad"><label for="load">Carga utilizada</label><div class="input-unit"><input id="load" type="number" inputmode="decimal" min="0" step="0.5"><span>kg</span></div>
          <div class="load-steps" role="group" aria-label="Ajustar a carga">${[-5, -2.5, 2.5, 5].map(d => `<button type="button" class="btn secondary" data-step="${d}">${d > 0 ? '+' : '−'}${String(Math.abs(d)).replace('.', ',')} kg</button>`).join('')}</div><small class="hint">Inclui o peso total da barra e dos discos.</small></div>
        <div class="field" id="fSlow"><label id="slowLabel">Gravado em câmara lenta?</label><div class="segmented" role="group" aria-labelledby="slowLabel"><button class="seg" data-rec="0">Não</button><button class="seg" data-rec="120">120 fps</button><button class="seg" data-rec="240">240 fps</button></div>
          <small class="hint" id="slowhint"></small></div>
        <div class="field"><label>Vídeo da série</label>
          <input id="file" type="file" aria-label="Ficheiro de vídeo" accept="video/*" class="hidden">
          <button class="upload-zone" id="upload"><span class="upload-icon" aria-hidden="true">↑</span><b id="uptitle">Escolher vídeo</b><small id="upsub">MP4 ou MOV · O vídeo não sai do telemóvel</small></button>
          <p class="hint hidden" id="uhdWarn" role="status">Vídeo em 4K. Grava em 1080p a 60 fps: 4K torna a análise lenta e não melhora a medição.</p></div>
        <div class="field"><label for="filmDate">Data da filmagem</label><input id="filmDate" class="text-input" type="date" max="${localDay()}" aria-describedby="filmFrom"><small class="hint" id="filmFrom"></small></div>
        <p class="field-error hidden" id="formError" role="alert"></p>
        <div class="form-bottom"><span class="privacy"><span>▣</span> Processamento 100% local</span><button class="btn primary" id="next">Continuar <span>→</span></button></div>
      </div>
      <aside class="side-tip"><div class="tip-icon" aria-hidden="true">✳</div><h2>Uma boa medição começa aqui.</h2><p>Telemóvel estável e a barra visível durante toda a repetição: de lado, ou de frente com os dois discos inteiros.</p><div class="tip-divider"></div><span class="eyebrow">Dica Velo</span><b>60 fps</b><small>Recomendado para supino e agachamento. Usa câmara lenta nos olímpicos.</small></aside>
    </div>
  </section>`)

  const athlete = q<HTMLSelectElement>(root, '#athlete'), aname = q<HTMLInputElement>(root, '#aname')
  const load = q<HTMLInputElement>(root, '#load'), next = q<HTMLButtonElement>(root, '#next')
  const file = q<HTMLInputElement>(root, '#file'), formError = q(root, '#formError')

  q(root, '#halfGuide').addEventListener('click', showHalfSquatGuide)
  q(root, '#frontGuide').addEventListener('click', showFrontGuide)
  root.querySelectorAll<HTMLElement>('.seg[data-view]').forEach(b => b.addEventListener('click', () => { flow.view = b.dataset.view as 'lado' | 'frente'; sync() }))
  const sync = () => {
    aname.classList.toggle('hidden', athlete.value !== NEW)
    const drop = flow.exercise === DROP
    root.querySelectorAll<HTMLElement>('.exercise').forEach(b => { const on = b.dataset.ex === flow.exercise; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', String(on)) })
    const rep = flow.repeat && !drop
    q(root, '#fAthlete').classList.toggle('hidden', drop || rep)
    q(root, '#fEx').classList.toggle('hidden', rep)
    q(root, '#fSlow').classList.toggle('hidden', rep)
    q(root, '#repeatNote').classList.toggle('hidden', !rep)
    if (rep) q(root, '#repeatNote').innerHTML = `<b>Próxima série:</b> ${esc(flow.athleteName)} · ${esc(LIFTS[flow.exercise as LiftKey].nome)} · ${flow.view === 'frente' ? 'de frente' : 'de lado'} · disco de ${flow.diameterCm} cm · ${recFps ? `câmara lenta ${recFps} fps` : 'sem câmara lenta'}. <button type="button" class="text-btn" id="changeCfg">Mudar</button>`
    // vista: só no agachamento, meio agachamento e supino (os olímpicos ficam de lado)
    const olyLift = flow.exercise === 'arranque' || flow.exercise === 'metida' || flow.exercise === 'arremesso'
    const canFront = flow.exercise === 'agach' || flow.exercise === 'meioAgach' || flow.exercise === 'supino' || olyLift
    if (!canFront) flow.view = 'lado'
    q(root, '#expTag').classList.toggle('hidden', !olyLift)
    q(root, '#olyFrontNote').classList.toggle('hidden', !(olyLift && flow.view === 'frente'))
    q(root, '#fView').classList.toggle('hidden', !canFront || rep)
    root.querySelectorAll<HTMLElement>('.seg[data-view]').forEach(b => { const on = b.dataset.view === flow.view; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)) })
    q(root, '#viewHint').classList.toggle('hidden', flow.view !== 'frente')
    q(root, '#fLoad').classList.toggle('hidden', drop)
    q(root, '#dropNote').classList.toggle('hidden', !drop)
    q(root, '#halfNote').classList.toggle('hidden', flow.exercise !== 'meioAgach')
    root.querySelectorAll<HTMLElement>('.seg[data-rec]').forEach(b => { const on = Number(b.dataset.rec) === recFps; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)) })
    const fps = flow.src?.fps
    const factor = fps ? (flow.src ? slowFactor(recFps, flow.src.fps) : 1) : 0
    q(root, '#slowhint').textContent = (
      recFps === 0
        ? 'Escolhe 120 ou 240 fps se usaste a câmara lenta. No iPhone a câmara lenta chega ao ficheiro a ~30 fps com o tempo esticado (fator 4 ou 8): sem o fator certo as velocidades saem demasiado baixas.'
        : fps ? (factor > 1 ? `O ficheiro tem ~${fps} fps → fator ${factor}×. Confirma com o teste de queda antes de confiar nos números.` : `O ficheiro já tem ~${fps} fps, perto dos ${recFps}: o fator fica 1×. Se o vídeo parece em câmara lenta, escolhe outra opção.`) : 'O fator é os fps da gravação a dividir pelos fps do ficheiro. Escolhe primeiro o vídeo.')
  }

  athlete.value = flow.athleteId
  /** A última carga usada por este atleta neste exercício, se houver (a escrita à mão fica até mudar o atleta ou o exercício). */
  const applyLastLoad = () => { const l = athlete.value === NEW ? null : lastLoad(athlete.value, flow.exercise); if (l) load.value = String(l) }
  load.value = String(flow.massKg)
  if (!flow.repeat) applyLastLoad()
  root.querySelectorAll<HTMLElement>('[data-step]').forEach(b => b.addEventListener('click', () => { load.value = String(stepLoad(load.value, Number(b.dataset.step))); fieldError(load, null) }))
  q(root, '#repeatNote').addEventListener('click', e => { if ((e.target as HTMLElement).id === 'changeCfg') { flow.repeat = false; sync() } })
  root.querySelectorAll<HTMLElement>('.exercise').forEach(b => b.addEventListener('click', () => { flow.exercise = b.dataset.ex as ExerciseKey; applyLastLoad(); sync() }))
  root.querySelectorAll<HTMLElement>('.seg[data-rec]').forEach(b => b.addEventListener('click', () => { recFps = Number(b.dataset.rec); sync() }))
  athlete.addEventListener('change', () => { applyLastLoad(); sync() })
  const upload = q(root, '#upload')
  upload.addEventListener('click', () => file.click())

  /** Importação em curso: "Continuar" espera por ela em vez de dizer que falta o vídeo. */
  let importing: Promise<void> | null = null
  let loading: VideoSource | null = null
  file.addEventListener('change', () => { const f = file.files?.[0]; if (f) importing = importVideo(f) })
  const importVideo = async (f: File) => {
    fieldError(upload, null)
    q(root, '#uhdWarn').classList.add('hidden')
    q(root, '#uptitle').textContent = 'A importar…'
    q(root, '#upsub').textContent = f.name
    flow.src?.dispose()
    flow.src = null
    const src = loading = new VideoSource()
    try {
      await src.load(f)
      flow.src = src
      flow.fileName = f.name
      proposeFilm(src)
      flow.trimStart = 0
      flow.trimEnd = src.duration
      flow.trimMode = 'none'
      flow.target = null
      flow.refPts = []
      q(root, '#uhdWarn').classList.toggle('hidden', !isUhd(src.nativeW, src.nativeH))
      q(root, '#uptitle').textContent = f.name
      q(root, '#upsub').textContent = `${fmtTime(src.duration)} · ${src.nativeW}×${src.nativeH} · ${src.fps ? `~${src.fps} fps` : 'fps por medir'} · toca para trocar`
    } catch (e) {
      src.dispose()
      q(root, '#uptitle').textContent = 'Escolher vídeo'
      q(root, '#upsub').textContent = 'MP4 ou MOV · O vídeo não sai do telemóvel'
      fieldError(upload, e instanceof Error ? e.message : String(e))
    }
    sync()
  }

  // data da filmagem: a do ficheiro, ou hoje para confirmar; a escrita à mão fica até se escolher um vídeo que diga outra
  const filmInput = q<HTMLInputElement>(root, '#filmDate')
  const setFilm = (day: string, from: string) => { filmInput.value = day; fieldError(filmInput, null); q(root, '#filmFrom').textContent = from }
  const proposeFilm = (src: VideoSource | null) => {
    const d = src?.filmDate
    if (d) setFilm(d.day, d.sure ? 'Do vídeo.' : 'Do vídeo, confirma: se foi convertido ou reenviado, pode ser a data da conversão.')
    else if (!filmInput.value || q(root, '#filmFrom').textContent) setFilm(localDay(), 'Hoje, confirma: o vídeo não diz a data.')
  }
  proposeFilm(flow.src)
  if (!flow.src) q(root, '#filmFrom').textContent = 'Hoje, confirma. Se o vídeo disser a data, muda sozinha.'
  else if (flow.filmDate && flow.filmDate !== filmInput.value) setFilm(flow.filmDate, '') // voltou da calibração, com uma data escrita à mão
  filmInput.addEventListener('input', () => { q(root, '#filmFrom').textContent = '' })

  let busy = false // um segundo toque enquanto espera criava o atleta duas vezes
  next.addEventListener('click', async () => {
    if (busy) return
    ;(loading ?? flow.src)?.unlock() // dentro do toque e antes de qualquer await: é o que deixa o iPhone abrir o vídeo em poupança de energia
    busy = true
    try {
      formError.classList.add('hidden')
      const mass = Number(load.value)
      const name = aname.value.trim()
      const drop = flow.exercise === DROP
      if (!drop && athlete.value === NEW && !name) return fieldError(aname, 'Escreve o nome do atleta.')
      if (!drop && !(mass > 0)) return fieldError(load, 'Indica a carga total, em kg.')
      await importing
      const badDate = filmDateProblem(filmInput.value)
      if (!flow.src) { if (!upload.hasAttribute('aria-invalid')) fieldError(upload, 'Escolhe o vídeo da série.'); return } // se a importação falhou, a razão já lá está
      if (badDate) return fieldError(filmInput, badDate)
      flow.filmDate = filmInput.value
      if (drop) {
        flow.athleteName = ''
      } else if (athlete.value === NEW) {
        const a = { id: newId(), nome: name }
        await (await db()).put('athletes', a)
        flow.athleteId = a.id; flow.athleteName = a.nome
      } else {
        flow.athleteId = athlete.value
        flow.athleteName = athletes.find(a => a.id === athlete.value)?.nome ?? ''
      }
      if (!drop) { setPref('velo.athlete', flow.athleteId); flow.massKg = mass; saveLoad(flow.athleteId, flow.exercise, mass) }
      // olímpicos de frente (experimental): a 60 fps o disco anda ~5 cm entre frames e fica esticado; sem câmara lenta avisa antes de continuar
      if (!drop && flow.view === 'frente' && LIFTS[flow.exercise as LiftKey].kind === 'oly' && recFps < 120) {
        const go = await confirmDialog('De frente, sem câmara lenta?', '<p>Nos olímpicos a barra passa de 2 m/s. De frente a 60 fps o disco anda mais de 3 cm entre dois frames e aparece esticado, e a medida fica pouco fiável.</p><p>Filma em câmara lenta (120 ou 240 fps) e escolhe-a em “Gravado em câmara lenta?”, ou usa a vista de lado, que é a recomendada nos olímpicos.</p>', 'Continuar mesmo assim')
        if (!go) return
      }
      flow.recFps = recFps
      flow.slow = slowFactor(recFps, flow.src.fps) // se os fps ainda não se sabem, a calibração refaz a conta
      await navigate('calibration')
    } catch (e) {
      // qualquer falha (por exemplo ao guardar o atleta) aparece no ecrã em vez de o botão não fazer nada
      formError.textContent = `Não consegui continuar: ${e instanceof Error ? e.message : e}`; formError.classList.remove('hidden')
    } finally { busy = false }
  })

  sync()
  return { el: root }
}
