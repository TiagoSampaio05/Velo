import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { VideoSource } from '../../video/source'
import { navigate, type Screen } from '../app'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmtTime } from '../format'
import { flow } from '../state'

const ICONS: Record<LiftKey, string> = { agach: '▥', supino: '↗', arranque: '⇡', metida: '⇧', arremesso: '↟' }
const NEW = '__new__'

export async function newAnalysis(): Promise<Screen> {
  const athletes = (await (await db()).all('athletes')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
  if (!athletes.some(a => a.id === flow.athleteId)) flow.athleteId = athletes[0]?.id ?? NEW
  let recFps = 240

  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Passo 1 de 4</p><h1>Nova análise<span class="accent">.</span></h1><p class="muted">Define os detalhes da série antes de escolher o vídeo.</p></div></div>
    <div class="form-layout">
      <div class="panel form-panel">
        <div class="field"><label for="athlete">Atleta</label><div class="select-wrap"><select id="athlete">
          ${athletes.map(a => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('')}<option value="${NEW}">＋ Novo atleta…</option></select><span>⌄</span></div>
          <input id="aname" class="text-input" type="text" placeholder="Nome do atleta" autocomplete="off" maxlength="60"></div>
        <div class="field"><label>Exercício</label><div class="exercise-grid">
          ${(Object.keys(LIFTS) as LiftKey[]).map(k => `<button class="exercise" data-ex="${k}"><span aria-hidden="true">${ICONS[k]}</span><b>${LIFTS[k].nome}</b></button>`).join('')}
        </div></div>
        <div class="field"><label for="load">Carga utilizada</label><div class="input-unit"><input id="load" type="number" inputmode="decimal" min="0" step="0.5"><span>kg</span></div><small class="hint">Inclui o peso total da barra e dos discos.</small></div>
        <div class="field"><label>Tipo de vídeo</label><div class="segmented"><button class="seg" data-slow="0">Velocidade normal</button><button class="seg" data-slow="1">Câmara lenta</button></div>
          <div id="slowrow" class="hidden slow-row"><label for="rec">Gravado a</label><select id="rec" class="inline-select"><option value="120">120 fps</option><option value="240" selected>240 fps</option></select><small class="hint" id="slowhint"></small></div></div>
        <div class="field"><label>Vídeo da série</label>
          <input id="file" type="file" accept="video/*" class="hidden">
          <button class="upload-zone" id="upload"><span class="upload-icon" aria-hidden="true">↑</span><b id="uptitle">Escolher vídeo</b><small id="upsub">MP4 ou MOV · O vídeo não sai do telemóvel</small></button>
          <p class="field-error hidden" id="vError" role="alert"></p></div>
        <p class="field-error hidden" id="formError" role="alert"></p>
        <div class="form-bottom"><span class="privacy"><span>▣</span> Processamento 100% local</span><button class="btn primary" id="next" disabled>Continuar <span>→</span></button></div>
      </div>
      <aside class="side-tip"><div class="tip-icon" aria-hidden="true">✳</div><h3>Uma boa medição começa aqui.</h3><p>Coloca o telemóvel estável, perpendicular ao plano de movimento e com a barra visível durante toda a repetição.</p><div class="tip-divider"></div><span class="eyebrow">Dica Velo</span><b>60 fps</b><small>Recomendado para supino e agachamento. Usa câmara lenta nos olímpicos e no sprint.</small></aside>
    </div>
  </section>`)

  const athlete = q<HTMLSelectElement>(root, '#athlete'), aname = q<HTMLInputElement>(root, '#aname')
  const load = q<HTMLInputElement>(root, '#load'), next = q<HTMLButtonElement>(root, '#next')
  const slowRow = q(root, '#slowrow'), rec = q<HTMLSelectElement>(root, '#rec')
  const file = q<HTMLInputElement>(root, '#file'), vError = q(root, '#vError'), formError = q(root, '#formError')
  let slowMode = flow.slow > 1

  const sync = () => {
    aname.classList.toggle('hidden', athlete.value !== NEW)
    root.querySelectorAll<HTMLElement>('.exercise').forEach(b => b.classList.toggle('selected', b.dataset.ex === flow.exercise))
    root.querySelectorAll<HTMLElement>('.seg').forEach(b => b.classList.toggle('active', (b.dataset.slow === '1') === slowMode))
    slowRow.classList.toggle('hidden', !slowMode)
    const fps = flow.src?.fps
    q(root, '#slowhint').textContent = fps
      ? `O ficheiro tem ~${fps} fps → fator ${fmtFactor(recFps / fps)}×. Confirma com o teste de queda antes de confiar nos números.`
      : 'O fator é os fps da gravação a dividir pelos fps do ficheiro. Escolhe primeiro o vídeo.'
    next.disabled = !flow.src
  }
  const fmtFactor = (f: number) => String(Math.max(1, Math.round(f)))

  athlete.value = flow.athleteId
  load.value = String(flow.massKg)
  root.querySelectorAll<HTMLElement>('.exercise').forEach(b => b.addEventListener('click', () => { flow.exercise = b.dataset.ex as LiftKey; sync() }))
  root.querySelectorAll<HTMLElement>('.seg').forEach(b => b.addEventListener('click', () => { slowMode = b.dataset.slow === '1'; sync() }))
  athlete.addEventListener('change', sync)
  rec.addEventListener('change', () => { recFps = Number(rec.value); sync() })
  q(root, '#upload').addEventListener('click', () => file.click())

  file.addEventListener('change', async () => {
    const f = file.files?.[0]
    if (!f) return
    vError.classList.add('hidden')
    q(root, '#uptitle').textContent = 'A importar…'
    q(root, '#upsub').textContent = f.name
    next.disabled = true
    flow.src?.dispose()
    flow.src = null
    const src = new VideoSource()
    try {
      await src.load(f)
      flow.src = src
      flow.fileName = f.name
      flow.trimStart = 0
      flow.trimEnd = src.duration
      flow.target = null
      q(root, '#uptitle').textContent = f.name
      q(root, '#upsub').textContent = `${fmtTime(src.duration)} · ${src.w}×${src.h} · ~${src.fps} fps · toca para trocar`
    } catch (e) {
      src.dispose()
      q(root, '#uptitle').textContent = 'Escolher vídeo'
      q(root, '#upsub').textContent = 'MP4 ou MOV · O vídeo não sai do telemóvel'
      vError.textContent = e instanceof Error ? e.message : String(e)
      vError.classList.remove('hidden')
    }
    sync()
  })

  next.addEventListener('click', async () => {
    formError.classList.add('hidden')
    const mass = Number(load.value)
    const name = aname.value.trim()
    const fail = (m: string) => { formError.textContent = m; formError.classList.remove('hidden') }
    if (athlete.value === NEW && !name) return fail('Escreve o nome do atleta.')
    if (!(mass > 0)) return fail('Indica a carga total, em kg.')
    if (!flow.src) return fail('Escolhe o vídeo da série.')
    if (athlete.value === NEW) {
      const a = { id: crypto.randomUUID(), nome: name }
      await (await db()).put('athletes', a)
      flow.athleteId = a.id; flow.athleteName = a.nome
    } else {
      flow.athleteId = athlete.value
      flow.athleteName = athletes.find(a => a.id === athlete.value)?.nome ?? ''
    }
    localStorage.setItem('velo.athlete', flow.athleteId)
    flow.massKg = mass
    flow.slow = slowMode ? Math.max(1, Math.round(recFps / flow.src.fps)) : 1
    await navigate('calibration')
  })

  sync()
  return { el: root }
}
