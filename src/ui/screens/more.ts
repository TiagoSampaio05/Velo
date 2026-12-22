import { addAthlete, deleteAthlete, renameAthlete, summarize } from '../../storage/athletes'
import { newId } from '../../storage/id'
import { countStale, recalcAll } from '../../storage/recalc'
import { requestPersistence } from '../../storage/repo'
import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { importResultsCsv } from '../importCsv'
import { backupFileName, exportBackup, importBackup, parseBackup, previewImport, summarizeImport, type AthleteImport, type ImportReport } from '../../storage/backup'
import type { Screen } from '../app'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { getPref, setPref } from '../prefs'
import { flow } from '../state'
import { showFrontGuide, showGuide, showInstallGuide, showHalfSquatGuide, showTestWeekGuide } from '../guide'
import { confirmDialog, openModal } from '../overlay'

const NOMES = { athletes: 'atletas', sessions: 'sessões', series: 'análises', sprints: 'sprints', drops: 'testes de queda', weeks: 'semanas de testes' } as const
const resumo = (r: ImportReport, campo: 'novos' | 'substituidos' | 'mantidos') =>
  (Object.keys(NOMES) as Array<keyof typeof NOMES>).filter(k => r[k][campo] > 0).map(k => `${r[k][campo]} ${NOMES[k]}`).join(', ') || 'nada'

/** Uma linha por atleta do que a cópia traz (HTML). */
const athleteLines = (xs: AthleteImport[]) => xs.length ? `<ul class="import-athletes">${xs.map(a => `<li><b>${esc(a.nome)}</b> · ${a.novo ? 'atleta novo' : 'já existe (mesmo id)'}${a.mesmoNomeOutroId ? ' <em class="check-tag">outro atleta com o mesmo nome: fica separado</em>' : ''}<br><small>${a.novas} ${a.novas === 1 ? 'análise nova' : 'análises novas'}${a.substituidas ? `, ${a.substituidas} a substituir` : ''}${a.mantidas ? `, ${a.mantidas} já mais ${a.mantidas === 1 ? 'recente' : 'recentes'} aqui` : ''}${a.testes ? `, ${a.testes} de teste (${esc(a.semanas.join('; '))})` : ''}</small></li>`).join('')}</ul>` : ''

/** "Mais" (Definições): guia, cópia de segurança e, por fazer, as definições de medição. */
export async function more(): Promise<Screen> {
  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Preferências</p><h1>Definições<span class="accent">.</span></h1><p class="muted">Atletas, medição, ajuda e dados guardados neste dispositivo.</p></div></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Guia</span><h3>Como filmar</h3></div></div>
      <p class="muted">Telemóvel parado, de lado ou de frente, disco inteiro no quadro, 60 fps e um vídeo por série.</p>
      <div class="guide-list">
        <button class="list-row" id="guide"><span>Ver o guia</span><span aria-hidden="true">›</span></button>
        <button class="list-row" id="frontGuideBtn"><span>Filmar de frente</span><span aria-hidden="true">›</span></button>
        <button class="list-row" id="halfGuideBtn"><span>Meio agachamento: que profundidade</span><span aria-hidden="true">›</span></button>
        <button class="list-row" id="installGuideBtn"><span>Instalar no ecrã principal</span><span aria-hidden="true">›</span></button>
        <button class="list-row" id="weekGuide"><span>Como fazer uma semana de testes</span><span aria-hidden="true">›</span></button>
      </div></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Equipa</span><h3>Atletas</h3></div></div>
      <div id="athletes"></div>
      <div class="inline-add"><input id="newName" class="text-input" type="text" placeholder="Nome do novo atleta" autocomplete="off" maxlength="60" aria-label="Nome do novo atleta"><button class="btn secondary" id="addAthlete">Acrescentar</button></div>
      <p class="field-error hidden" id="athErr" role="alert"></p></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Medição</span><h3>Valores por defeito</h3></div></div>
      <div class="field"><label for="defEx">Exercício por defeito</label><div class="select-wrap"><select id="defEx">${(Object.keys(LIFTS) as LiftKey[]).map(k => `<option value="${k}">${LIFTS[k].nome}</option>`).join('')}</select><span>⌄</span></div></div>
      <div class="field"><label for="defDiam">Diâmetro do disco</label><div class="input-unit"><input id="defDiam" type="number" inputmode="decimal" min="10" max="80" step="0.5"><span>cm</span></div><small class="hint">45 cm nos discos olímpicos. Mede e altera se usares discos mais pequenos.</small></div>
      <p class="field-error hidden" id="defErr" role="alert"></p></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Medição</span><h3>Recalcular análises antigas</h3></div></div>
      <p class="muted" id="recalcInfo"></p>
      <div class="side-actions"><button class="btn secondary" id="recalc">Recalcular análises antigas</button></div>
      <p class="muted small-copy hidden" id="recalcOk" role="status"></p><p class="field-error hidden" id="recalcErr" role="alert"></p></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Dados</span><h3>Cópia de segurança</h3></div></div>
      <div class="muted">Os dados só existem neste telemóvel: guarda uma cópia de vez em quando. <details class="more-info"><summary>Saber mais</summary>Se o Safari os apagar ou perderes o telemóvel, perdem-se. A cópia é um ficheiro JSON com atletas, análises e testes de queda (os vídeos não entram). Para restaurar noutro telemóvel, escolhe o ficheiro aqui.</details></div>
      <div class="side-actions"><button class="btn primary" id="export">Guardar cópia</button><button class="btn secondary" id="import">Restaurar cópia…</button></div>
      <input id="importFile" type="file" accept="application/json,.json" class="hidden">
      <p class="muted small-copy" id="persist"></p>
      <p class="muted small-copy hidden" id="bkOk" role="status"></p><p class="field-error hidden" id="bkErr" role="alert"></p></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Dados</span><h3>Resultados sem vídeo</h3></div></div>
      <div class="muted">Para semanas de testes que não foram filmadas: importa um CSV com as colunas <b>atleta;exercicio;semana;mes;carga_kg;falhada</b> (separador “;”, vírgula ou ponto nos decimais). O mês é AAAA-MM.</div>
      <div class="side-actions"><button class="btn secondary" id="csvImport">Importar CSV…</button></div>
      <input id="csvFile" type="file" accept=".csv,text/csv,text/plain" class="hidden">
      <div class="muted small-copy hidden" id="csvOk" role="status"></div><div class="field-error hidden" id="csvErr" role="alert"></div></div>
    <p class="muted version">Velo v${__APP_VERSION__}</p>
  </section>`)
  q(root, '#guide').addEventListener('click', showGuide)
  q(root, '#weekGuide').addEventListener('click', showTestWeekGuide)
  q(root, '#frontGuideBtn').addEventListener('click', showFrontGuide)
  q(root, '#installGuideBtn').addEventListener('click', showInstallGuide)
  q(root, '#halfGuideBtn').addEventListener('click', showHalfSquatGuide)

  // --- atletas ---
  const repo = await db()
  const list = q(root, '#athletes'), athErr = q(root, '#athErr')
  const athFail = (e: unknown) => { athErr.textContent = e instanceof Error ? e.message : String(e); athErr.classList.remove('hidden') }
  const paintAthletes = async () => {
    athErr.classList.add('hidden')
    const rows = summarize(await repo.all('athletes'), await repo.all('series'))
    list.innerHTML = rows.length ? rows.map(a => `<div class="athlete-row" data-id="${esc(a.id)}"><div><b>${esc(a.rotulo)}</b><small>${a.analises} ${a.analises === 1 ? 'análise' : 'análises'}</small></div>
        <button class="text-btn" data-act="rename" aria-label="Renomear ${esc(a.nome)}">Renomear</button><button class="text-btn danger-text" data-act="delete" aria-label="Apagar ${esc(a.nome)}">Apagar</button></div>`).join('')
      : '<p class="muted">Ainda não há atletas. Acrescenta um aqui ou na Nova análise.</p>'
  }
  list.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); const id = b?.closest<HTMLElement>('[data-id]')?.dataset.id
    if (!b || !id) return
    try {
      const a = summarize(await repo.all('athletes'), await repo.all('series')).find(x => x.id === id)
      if (!a) return
      if (b.dataset.act === 'rename') {
        const nome = await askName(a.nome)
        if (nome !== null) await renameAthlete(repo, id, nome)
      } else if (await confirmDialog(`Apagar ${a.nome}?`, `<p>Vai apagar o atleta e <b>${a.analises} ${a.analises === 1 ? 'análise' : 'análises'}</b>. Não dá para desfazer.</p><p class="muted">Se não tens cópia de segurança, guarda uma antes.</p>`, 'Apagar', true)) {
        await deleteAthlete(repo, id)
        if (getPref('velo.athlete') === id) setPref('velo.athlete', '')
      }
      await paintAthletes()
    } catch (err) { athFail(err) }
  })
  q(root, '#addAthlete').addEventListener('click', async () => {
    const inp = q<HTMLInputElement>(root, '#newName')
    try { await addAthlete(repo, newId(), inp.value); inp.value = ''; await paintAthletes() } catch (err) { athFail(err) }
  })
  await paintAthletes()

  // --- valores por defeito ---
  const defEx = q<HTMLSelectElement>(root, '#defEx'), defDiam = q<HTMLInputElement>(root, '#defDiam'), defErr = q(root, '#defErr')
  defEx.value = getPref('velo.exercise') && (getPref('velo.exercise') as string) in LIFTS ? getPref('velo.exercise')! : flow.exercise in LIFTS ? flow.exercise : 'supino'
  defDiam.value = String(flow.diameterCm)
  defEx.addEventListener('change', () => { setPref('velo.exercise', defEx.value); flow.exercise = defEx.value as LiftKey })
  defDiam.addEventListener('change', () => {
    const v = Number(defDiam.value)
    if (!(v >= 10 && v <= 80)) { defErr.textContent = 'O diâmetro tem de estar entre 10 e 80 cm.'; defErr.classList.remove('hidden'); return }
    defErr.classList.add('hidden')
    setPref('velo.diameter', String(v)); flow.diameterCm = v
  })

  // --- recalcular ---
  const recalc = q<HTMLButtonElement>(root, '#recalc')
  const paintRecalc = async () => {
    const n = await countStale(repo)
    q(root, '#recalcInfo').textContent = n ? `${n} ${n === 1 ? 'análise foi feita' : 'análises foram feitas'} com uma versão anterior do cálculo: até recalcular, não ${n === 1 ? 'se compara' : 'se comparam'} bem com as novas.` : 'Todas as análises estão com a versão atual do cálculo.'
    recalc.disabled = n === 0
  }
  recalc.addEventListener('click', async () => {
    const ok_ = q(root, '#recalcOk'), err_ = q(root, '#recalcErr')
    ok_.classList.add('hidden'); err_.classList.add('hidden')
    if (!(await confirmDialog('Recalcular as análises antigas?', '<p>As velocidades, forças e potências guardadas são substituídas pelas da versão atual do cálculo, a partir das trajetórias guardadas. As repetições que incluíste ou excluíste ficam como as deixaste.</p>', 'Recalcular'))) return
    recalc.disabled = true
    try {
      const r = await recalcAll(repo)
      ok_.textContent = `Recalculadas: ${r.feitas}.${r.comOutrasReps ? ` Em ${r.comOutrasReps} mudou o número de repetições: confirma-as no Histórico.` : ''}${r.falhadas ? ` ${r.falhadas} ${r.falhadas === 1 ? 'ficou como estava, por não dar' : 'ficaram como estavam, por não darem'} resultado com a trajetória guardada.` : ''}`
      ok_.classList.remove('hidden')
    } catch (e) { err_.textContent = `Não consegui recalcular: ${e instanceof Error ? e.message : e}. Ficou tudo como estava.`; err_.classList.remove('hidden') }
    await paintRecalc()
  })
  await paintRecalc()

  // --- armazenamento persistente ---
  const persist = q(root, '#persist')
  void (async () => {
    const has = typeof navigator.storage?.persisted === 'function'
    if (!has) { persist.textContent = 'Armazenamento persistente: indisponível neste contexto (precisa de HTTPS ou da app instalada).'; return }
    let on = await navigator.storage.persisted()
    if (!on) on = await requestPersistence()
    persist.textContent = on ? 'Armazenamento persistente: sim (o navegador não apaga os dados sozinho).' : 'Armazenamento persistente: não concedido. Instala a app no ecrã principal e guarda cópias.'
  })()
  const ok = q(root, '#bkOk'), err = q(root, '#bkErr')
  const say = (m: string, bad = false) => { ok.classList.toggle('hidden', bad); err.classList.toggle('hidden', !bad); (bad ? err : ok).textContent = m }

  q(root, '#export').addEventListener('click', async () => {
    try {
      const b = await exportBackup(repo, __APP_VERSION__), strange = await repo.strange()
      const blob = new Blob([JSON.stringify(b)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob); a.download = backupFileName()
      document.body.append(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      say(`Cópia guardada (${a.download}): ${b.dados.athletes.length} atletas, ${b.dados.series.length} análises, ${b.dados.drops.length} testes de queda.${strange ? ` Ficaram de fora ${strange} ${strange === 1 ? 'registo' : 'registos'} que esta versão da Velo não reconhece.` : ''}`)
    } catch (e) { say(`Não consegui guardar a cópia: ${e instanceof Error ? e.message : e}`, true) }
  })

  const file = q<HTMLInputElement>(root, '#importFile')
  q(root, '#import').addEventListener('click', () => file.click())
  file.addEventListener('change', async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    try {
      const b = parseBackup(await f.text())
      const r = await previewImport(repo, b)
      const por = await summarizeImport(repo, b)
      const sim = await confirmDialog('Restaurar esta cópia?',
        `<p>Cópia de ${b.exportadoEm ? b.exportadoEm.slice(0, 10) : 'data desconhecida'}.</p><p>Vai acrescentar: <b>${resumo(r, 'novos')}</b>.</p><p>Vai substituir (mesmo id): <b>${resumo(r, 'substituidos')}</b>.</p>${resumo(r, 'mantidos') === 'nada' ? '' : `<p>Fica como está, por já teres uma versão mais recente: <b>${resumo(r, 'mantidos')}</b>.</p>`}${athleteLines(por)}<p class="muted">Os atletas juntam-se pelo id, não pelo nome. Não apaga nada do que já tens.</p>`, 'Restaurar')
      if (!sim) return
      const feito = await importBackup(repo, b)
      await paintAthletes(); await paintRecalc()
      say(`Cópia restaurada: acrescentei ${resumo(feito, 'novos')}; substituí ${resumo(feito, 'substituidos')}.`)
    } catch (e) { say(e instanceof Error ? e.message : String(e), true) }
  })

  // resultados sem vídeo: importar CSV (o Excel em PT pode gravar em Windows-1252: tenta UTF-8 e cai nele)
  const csvOk = q(root, '#csvOk'), csvErr = q(root, '#csvErr'), csvFile = q<HTMLInputElement>(root, '#csvFile')
  q(root, '#csvImport').addEventListener('click', () => csvFile.click())
  csvFile.addEventListener('change', async () => {
    const f = csvFile.files?.[0]
    csvFile.value = ''
    if (!f) return
    csvOk.classList.add('hidden'); csvErr.classList.add('hidden')
    try {
      const buf = await f.arrayBuffer()
      let text: string
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { text = new TextDecoder('windows-1252').decode(buf) }
      const r = await importResultsCsv(text, repo)
      const box = r.ok ? csvOk : csvErr
      box.innerHTML = r.html; box.classList.remove('hidden')
      if (r.ok) await paintAthletes()
    } catch (e) { csvErr.textContent = e instanceof Error ? e.message : String(e); csvErr.classList.remove('hidden') }
  })
  return { el: root }
}

/** Pede um nome numa janela modal. null se cancelar. */
function askName(current: string): Promise<string | null> {
  return new Promise(res => {
    const c = el(`<div class="modal-body"><h2>Renomear atleta</h2><div class="field"><label for="rn">Nome</label><input id="rn" class="text-input" type="text" maxlength="60" autocomplete="off" data-autofocus></div>
      <div class="guide-actions"><button class="btn secondary" data-no>Cancelar</button><button class="btn primary" data-yes>Guardar</button></div></div>`)
    const inp = q<HTMLInputElement>(c, '#rn'); inp.value = current
    let out: string | null = null
    const close = openModal(c, 'Renomear atleta', () => res(out))
    q(c, '[data-no]').addEventListener('click', close)
    q(c, '[data-yes]').addEventListener('click', () => { out = inp.value; close() })
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { out = inp.value; close() } })
  })
}
