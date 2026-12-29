import { bestByLoad, bestVelocity, inversions, loadVelocityFit, trainingBests } from '../../analysis/history'
import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { diffTrend, oneRMText, personalMvt, referenceLoads, weekResults, type WeekResult } from '../../analysis/testWeeks'
import { athleteLabels } from '../../storage/athletes'
import { seriesToCsv, weekToCsv } from '../../storage/csv'
import type { Series } from '../../storage/model'
import { navigate, type Screen } from '../app'
import { loadVelocityChart, responsive, weeksChart } from '../charts'
import { copyText } from '../clipboard'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { showTestWeekGuide } from '../guide'
import { showMetric } from '../metricHelp'
import { openNoVideoForm } from '../noVideoForm'
import { resetFlow } from '../state'
import { mixedViewsNote } from '../../analysis/views'
import { fmtMonth, fmtWhen, openSaved, rowName, sortKey, strangeNote } from '../saved'
import { flushPending, hasPending, setPending } from '../pending'
import { confirmDialog } from '../overlay'
import { commitRemoval, emptiedWeeks, weeksOf, type Removal } from '../../storage/remove'

const ALL = '__all__'
/** Vista a repor quando o Histórico se reconstrói depois de acrescentar ou corrigir um resultado sem vídeo (atleta, exercício e separador). */
let restoreView: { a: string; l: string } | null = null
const reopenOn = (s: Series) => { restoreView = { a: s.atletaId, l: s.exercicio }; void navigate('history') }
/** Quanto tempo o "Desfazer" fica à vista; só depois disto se apaga do IndexedDB (se a app fechar antes, a análise fica). */
export const UNDO_MS = 8000

/** Botão "Apagar" (ou a caixa de seleção) à direita de uma linha; a linha fica à esquerda, com a grelha própria. */
const rowWrap = (id: string, kind: 's' | 'd', name: string, row: string, selecting: boolean, sel: Set<string>) =>
  `<div class="row-wrap">${row}${selecting
    ? `<label class="sel-box"><input type="checkbox" data-sel="${esc(id)}" aria-label="Escolher ${esc(name)}"${sel.has(id) ? ' checked' : ''}></label>`
    : `<button class="text-btn del-btn" data-del="${esc(id)}" data-kind="${kind}" aria-label="Apagar ${esc(name)}">Apagar</button>`}</div>`

/** "dez 26" a partir de AAAA-MM. */
const monthLabel = (mes: string) => { const [y, m] = mes.split('-').map(Number) as [number, number]; return `${new Date(y, m - 1, 1).toLocaleString('pt-PT', { month: 'short' }).replace('.', '')} ${String(y).slice(2)}` }
/** "novembro" a partir de AAAA-MM. */
const monthName = (mes: string) => { const [y, m] = mes.split('-').map(Number) as [number, number]; return new Date(y, m - 1, 1).toLocaleString('pt-PT', { month: 'long' }) }
const sign = (x: number, d = 2) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x), d)}`

/** O mesmo em texto simples, para o CSV. */
const rmPlain = (r: WeekResult | undefined): string => { const t = r && oneRMText(r); return t ? `${t.text ?? ''}${t.weak ? `${t.text ? ' (' : ''}pouco fiável${t.text ? ')' : ''}` : ''}` : '' }
const WEAK_TAG = '<em class="check-tag weak-tag">Pouco fiável</em>'
/** Célula do 1RM estimado (HTML): "88 kg ± 6", com "Pouco fiável" quando a margem é grande, ou só isso quando o número não diz nada. */
const rmCell = (r: WeekResult): string => { const t = oneRMText(r); return t ? `${t.text ?? ''}${t.weak ? ` ${WEAK_TAG}` : ''}` : '—' }

/** Vista principal do Histórico: evolução entre semanas de testes de um atleta e um exercício. */
function testesHtml(res: WeekResult[], mine: Series[], nameOf: (id: string) => string, whenOf: (id: string) => string, lift: LiftKey, selecting: boolean, sel: Set<string>, openWeeks: Set<string>): string {
  const oly = LIFTS[lift].kind === 'oly'
  const vName = oly ? 'Pico' : 'VMP'
  const last = res[res.length - 1]!
  const prev = res.length > 1 ? res[res.length - 2]! : null
  const dLoad = last.max && prev?.max ? last.max.load - prev.max.load : null
  const dV = last.max?.v != null && prev?.max?.v != null ? last.max.v - prev.max.v : null
  // um mês só com a carga (sem vídeo) não tem velocidade para comparar: diz-se em vez de um travessão
  const noVideoNote = prev?.max && last.max && (prev.max.v === null || last.max.v === null) ? `${monthName(prev.week.mes)}: ${prev.max.v === null ? 'sem vídeo, só carga' : 'com vídeo'}${last.max.v === null ? ` · ${monthName(last.week.mes)}: sem vídeo, só carga` : ''}` : null
  const mvtText = (r: WeekResult) => (r.mvt ? `${fmt(r.mvt.valor, 2)} m/s · ${r.mvt.origem === 'pessoal' ? `pessoal (média de ${r.mvt.semanas} ${r.mvt.semanas === 1 ? 'semana anterior' : 'semanas anteriores'})` : 'de referência'}` : '—')
  const rm = oneRMText(last)
  const kpis = `<div class="history-kpis">
    <div class="metric-card"><span>Carga máxima</span><b>${last.max ? fmt(last.max.load, 1) : '—'} <small>kg</small></b><em>${esc(last.week.nome)}${dLoad !== null ? ` · ${sign(dLoad, 1)} kg face à anterior` : ''}</em></div>
    <div class="metric-card"><span>${vName} da repetição máxima</span><b>${last.max?.v != null ? fmt(last.max.v) : '—'} <small>m/s</small></b><em>${dV !== null ? `${sign(dV)} m/s face à anterior` : noVideoNote ?? (last.max && last.max.v === null ? 'Sem vídeo, só carga' : 'Sem semana anterior para comparar')}</em></div>
    <div class="metric-card has-help" role="button" tabindex="0" data-metric="rm"><span>1RM estimado</span><b>${rm?.text ?? (rm ? 'Pouco fiável' : '—')}</b><em>${oly ? 'Só nos agachamentos e no supino' : rm?.weak ? `${rm.text ? 'Pouco fiável. ' : ''}${rm.advice}` : rm ? `Vel. mínima ${mvtText(last)}` : 'Precisa de 3 cargas abaixo da máxima'}</em></div></div>`
  const weekRow = (r: WeekResult) => `<div class="analysis-row week-row"><span><b>${esc(r.week.nome)}</b></span><span><small class="cell-l">Carga máxima</small>${r.max ? `${fmt(r.max.load, 1)} kg` : '—'}</span><span><small class="cell-l">${vName}</small><b>${r.max ? (r.max.v === null ? 'sem vídeo' : `${fmt(r.max.v)} m/s`) : '—'}</b></span><span><small class="cell-l">1RM estimado</small>${rmCell(r)}</span><span class="mvt-used"><small class="cell-l">Velocidade mínima usada</small>${esc(mvtText(r))}</span></div>`
  const table = `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Semana a semana</span><h2>Repetição máxima e 1RM estimado</h2></div><span class="chart-unit">${res.length} ${res.length === 1 ? 'semana' : 'semanas'}</span></div>
    <div class="analysis-row week-row table-head"><span>Semana</span><span>Carga máxima</span><span>${vName}</span><span>1RM estimado</span><span>Velocidade mínima usada</span></div>${res.map(weekRow).join('')}
    <p class="muted note">1RM estimado: reta carga–velocidade das séries abaixo da carga máxima, até à velocidade mínima. Usa a velocidade mínima pessoal (a da repetição máxima das semanas anteriores) quando existe, senão a de referência do exercício. O valor real cai dentro da margem (±) em cerca de 9 em cada 10 casos.</p></div>`
  // sem número para o estimado também não há diferença para mostrar
  const shown = res.map(r => (oneRMText(r)?.text ? r : { ...r, diff: null }))
  const trend = diffTrend(shown)
  const vsTable = LIFTS[lift].mvt === undefined ? '' : `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Fiabilidade da estimativa</span><h2>1RM real e estimado</h2></div><span class="chart-unit">kg</span></div>
    <div class="analysis-row vs-row table-head"><span>Semana</span><span>1RM real</span><span>Estimado</span><span>Diferença</span><span>Face ao mês anterior</span></div>
    ${shown.map((r, i) => `<div class="analysis-row vs-row"><span><b>${esc(r.week.nome)}</b></span><span><small class="cell-l">1RM real</small>${r.max ? `${fmt(r.max.load, 1)} <small>(${r.max.v === null ? 'sem vídeo' : `${fmt(r.max.v)} m/s`})</small>` : '—'}</span><span><small class="cell-l">Estimado</small>${rmCell(r)}</span><span><small class="cell-l">Diferença</small>${r.diff ? `${sign(r.diff.kg, 1)} kg (${sign(r.diff.pct, 1)}%)` : '—'}</span><span><small class="cell-l">Face ao mês anterior</small>${trend[i] === null || trend[i] === undefined ? '—' : `${sign(trend[i]!, 1)} pontos`}</span></div>`).join('')}
    <p class="muted note">Diferença = estimado − real. Perto de 0 quer dizer que o perfil carga–velocidade dos aquecimentos previu bem o 1RM; positivo, que passou o real. Cada semana tem o seu perfil nos detalhes abaixo.</p></div>`
  const refMvt = LIFTS[lift].mvt
  const pers = personalMvt(res.map(r => r.mvtMax))
  const fast = res.filter(r => r.max && r.max.v !== null && !r.mvtMax)
  const mvtCard = refMvt === undefined ? '' : `<div class="panel form-panel mvt-card"><span class="eyebrow">Velocidade mínima pessoal</span>
    <p><b>${pers ? `${fmt(pers.valor, 2)} m/s` : 'Ainda sem valor pessoal'}</b> <span class="muted">${pers ? `(média da repetição máxima de ${pers.semanas} ${pers.semanas === 1 ? 'semana' : 'semanas'})` : ''}</span></p>
    <p class="muted">Valor de referência do exercício: ${fmt(refMvt, 2)} m/s. ${pers ? 'O 1RM estimado da próxima semana de testes usa o pessoal.' : 'Até haver uma semana de testes com repetição máxima, o 1RM estimado usa o de referência.'}</p>
    ${fast.map(r => `<p class="muted">A repetição máxima de “${esc(r.week.nome)}” foi rápida demais para ser um 1RM real (${fmt(r.max!.v!, 2)} m/s): não entra na velocidade mínima pessoal.</p>`).join('')}</div>`
  const ref = referenceLoads(mine, res)
  const refTable = res.length < 2 ? '' : `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Mesma carga, meses diferentes</span><h2>Cargas de referência</h2></div><span class="chart-unit">${vName} (m/s)</span></div>
    ${ref.length ? `<div class="ref-scroll" role="region" aria-label="Cargas de referência" tabindex="0"><div class="analysis-row ref-row table-head" style="grid-template-columns:90px repeat(${res.length},minmax(70px,1fr)) 120px"><span>Carga</span>${res.map(r => `<span>${esc(monthLabel(r.week.mes))}</span>`).join('')}<span>Diferença</span></div>
      ${ref.map(r => `<div class="analysis-row ref-row" style="grid-template-columns:90px repeat(${res.length},minmax(70px,1fr)) 120px"><b>${fmt(r.load, 1)} kg</b>${r.v.map((v, i) => `<span><small class="cell-l">${esc(monthLabel(res[i]!.week.mes))}</small>${v === null ? '—' : fmt(v)}</span>`).join('')}<span class="${r.diff >= 0 ? 'diff-up' : 'diff-down'}"><small class="cell-l">Diferença</small>${sign(r.diff)} (${sign(r.diffPct, 1)}%)</span></div>`).join('')}</div>` : '<p class="muted">Ainda não há nenhuma carga repetida em dois meses. Quando houver, aparece aqui com a diferença.</p>'}</div>`
  const attempts = `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Detalhe</span><h2>Tentativas de cada semana</h2></div></div>
    ${[...res].reverse().map(r => `<details class="week-details" data-week="${esc(r.week.id)}"${openWeeks.has(r.week.id) ? ' open' : ''}><summary><b>${esc(r.week.nome)}</b> <span class="muted">${r.attempts.length} ${r.attempts.length === 1 ? 'série' : 'séries'}</span></summary>
      ${r.attempts.map(a => rowWrap(a.seriesId, 's', nameOf(a.seriesId), `<div class="analysis-row open-row" data-open="${esc(a.seriesId)}" role="button" tabindex="0"><span><span class="sr-only">${esc(LIFTS[lift].nome)}</span> ${fmt(a.load, 1)} kg${a.seriesId === r.max?.seriesId ? ' <i class="max-tag">máxima</i>' : ''}</span><b>${a.semVideo ? 'sem vídeo' : a.v === null ? '—' : `${fmt(a.v)} m/s`}</b><span>${a.falhada ? '<em class="check-tag">falhada</em>' : 'válida'} <span class="sr-only">${esc(whenOf(a.seriesId))}</span></span>${a.verificar ? '<span class="row-tags"><em class="check-tag">a verificar</em></span>' : ''}</div>`, selecting, sel)).join('')}
      ${r.perfil ? `<div class="week-profile"><div class="muted">Perfil dos aquecimentos (${r.warmups.length} cargas, R² ${fmt(r.perfil.r2, 2)}): 1RM real ${r.max ? fmt(r.max.load, 1) : '—'} kg, estimado ${oneRMText(r)?.text ?? 'pouco fiável'}${r.diff && oneRMText(r)?.text ? ` (${sign(r.diff.kg, 1)} kg, ${sign(r.diff.pct, 1)}%)` : ''}.${oneRMText(r)?.weak ? ` <b>Pouco fiável:</b> ${oneRMText(r)!.advice}` : ''}</div><div class="chart-box" data-profile="${esc(r.week.id)}"></div></div>` : '<p class="muted">Sem perfil: precisa de 3 cargas abaixo do 1RM, todas filmadas.</p>'}
      <button class="btn secondary" data-weekcsv="${esc(r.week.id)}">Copiar CSV da semana</button></details>`).join('')}</div>`
  return `${mixedViewsNote(mine, lift)}${kpis}${mvtCard}<div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Evolução</span><h2>Carga máxima e velocidade da repetição máxima</h2></div><span class="chart-unit">kg · m/s</span></div><div class="chart-box" id="wk"></div></div>${table}${vsTable}${refTable}${attempts}`
}

/** Histórico: análises guardadas por atleta e exercício, relação carga-velocidade e cópia do CSV. */
export async function history(): Promise<Screen> {
  const repo = await db()
  await flushPending()
  const [series, athletes, sessions, drops, weeks, strange] = await Promise.all([repo.all('series'), repo.all('athletes'), repo.all('sessions'), repo.all('drops'), repo.all('weeks'), repo.strange()])
  let selecting = false
  const openWeeks = new Set<string>() // detalhes de semana abertos: ficam abertos depois de apagar
  const sel = new Set<string>()
  const nome = athleteLabels(athletes)
  const dia = new Map(sessions.map(s => [s.id, s.data]))
  const dateOf = (s: { sessaoId: string }) => dia.get(s.sessaoId) ?? s.sessaoId
  const nameOf = (id: string) => { const s = series.find(x => x.id === id); return s ? rowName(s, dateOf(s)) : '' }
  const whenOf = (s: Series) => (s.semVideo ? fmtMonth(dateOf(s)) : fmtWhen(s.guardadaEm ?? dateOf(s)))

  if (!series.length && !drops.length) {
    const empty = el(`<section><div class="page-head"><div><p class="eyebrow">Dados no dispositivo</p><h1>Histórico<span class="accent">.</span></h1><p class="muted">A evolução é mais importante do que um resultado isolado.</p></div></div>${strangeNote(strange)}
      <div class="panel form-panel"><b>Ainda não há análises guardadas.</b><p class="muted">Faz uma análise e carrega em “Guardar análise” nos Resultados.</p><div class="head-actions empty-actions"><button class="btn primary" id="new">Nova análise</button><button class="btn secondary" id="addNv0">Acrescentar resultado sem vídeo</button></div></div></section>`)
    q(empty, '#addNv0').addEventListener('click', () => void openNoVideoForm({ onDone: reopenOn }))
    q(empty, '#new').addEventListener('click', () => { resetFlow(); void navigate('new') })
    return { el: empty }
  }

  const present = <T,>(xs: T[]) => [...new Set(xs)]
  const athleteIds = present(series.map(s => s.atletaId)).sort((a, b) => (nome.get(a) ?? '').localeCompare(nome.get(b) ?? '', 'pt'))
  const lifts = present(series.map(s => s.exercicio)).sort((a, b) => LIFTS[a].nome.localeCompare(LIFTS[b].nome, 'pt'))
  // por defeito mostra já o atleta e o exercício da análise mais recente: é o que dá logo um gráfico
  const latest = [...series].sort((a, b) => dateOf(b).localeCompare(dateOf(a)))[0]
  let fAthlete = latest ? latest.atletaId : ALL
  let fLift: string = latest ? latest.exercicio : ALL
  // vista principal: as semanas de testes; as análises de treino ficam no separador "Treino"
  const latestTest = [...series.filter(s => s.semanaId)].sort((a, b) => dateOf(b).localeCompare(dateOf(a)))[0]
  // sem nenhuma semana de testes guardada, abre no Treino (é onde há alguma coisa para ver)
  let tab: 'testes' | 'treino' = latestTest ? 'testes' : 'treino'
  if (latestTest) { fAthlete = latestTest.atletaId; fLift = latestTest.exercicio }
  if (restoreView) { fAthlete = restoreView.a; fLift = restoreView.l; tab = 'testes'; restoreView = null }

  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Dados no dispositivo</p><h1>Histórico<span class="accent">.</span></h1><p class="muted">A evolução é mais importante do que um resultado isolado.</p></div><div class="head-actions"><button class="btn secondary" id="csv">Copiar CSV</button></div></div>
    ${strangeNote(strange)}<p class="field-error hidden" id="csvErr" role="alert"></p>
    <div class="panel sel-bar hidden" id="selBar"><span id="selCount"></span><button class="btn danger" id="selDel" disabled>Apagar</button></div>
    <div class="filters panel"><div class="filter-field"><label for="fa">Atleta</label><div class="select-wrap"><select id="fa"><option value="${ALL}">Todos os atletas</option>${athleteIds.map(id => `<option value="${esc(id)}">${esc(nome.get(id) ?? 'Sem nome')}</option>`).join('')}</select><span>⌄</span></div></div>
      <div class="filter-field"><label for="fl">Exercício</label><div class="select-wrap"><select id="fl"><option value="${ALL}">Todos</option>${lifts.map(k => `<option value="${k}">${LIFTS[k].nome}</option>`).join('')}</select><span>⌄</span></div></div></div>
    <div class="tabs-row"><div class="segmented tabs" role="tablist"><button class="seg" role="tab" id="tabT">Semanas de testes</button><button class="seg" role="tab" id="tabN">Treino</button></div><button class="text-btn" id="selBtn">Selecionar</button></div>
    <button class="btn secondary hidden" id="addNv">Acrescentar resultado sem vídeo</button>
    <div id="body"></div>
  </section>`)
  const fa = q<HTMLSelectElement>(root, '#fa'), fl = q<HTMLSelectElement>(root, '#fl'), body = q(root, '#body')
  fa.value = fAthlete; fl.value = fLift

  const filtered = () => series.filter(s => (fAthlete === ALL || s.atletaId === fAthlete) && (fLift === ALL || s.exercicio === fLift))
    .sort((a, b) => sortKey(b, dateOf(b)).localeCompare(sortKey(a, dateOf(a))))

  const renderTreino = () => {
    const rows = filtered()
    const showDrops = fLift === ALL && fAthlete === ALL && drops.length > 0
    if (!rows.length && !showDrops) { body.innerHTML = '<div class="panel form-panel"><b>Nenhuma análise com estes filtros.</b><p class="muted">Muda o atleta ou o exercício.</p></div>'; return }

    const best = trainingBests(rows)
    const oly = rows.length > 0 && rows.every(s => LIFTS[s.exercicio].kind === 'oly')
    const slow = rows.length > 0 && rows.every(s => LIFTS[s.exercicio].kind === 'slow')
    const metric = oly ? 'pico' : slow ? 'VMP' : 'VMP / pico'
    const one = fAthlete !== ALL && fLift !== ALL
    const pts = one ? bestByLoad(rows) : []
    const fit = loadVelocityFit(pts)

    // agrupa por atleta e exercício
    const groups = new Map<string, typeof rows>()
    for (const s of rows) { const k = `${s.atletaId}|${s.exercicio}`; groups.set(k, [...(groups.get(k) ?? []), s]) }
    const groupHtml = [...groups].map(([k, g]) => {
      const [aid, ex] = k.split('|') as [string, LiftKey]
      return `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">${esc(nome.get(aid) ?? 'Sem nome')}</span><h2>${LIFTS[ex].nome}</h2></div><span class="chart-unit">${g.length} ${g.length === 1 ? 'análise' : 'análises'}</span></div>
        ${mixedViewsNote(g, ex)}
        <div class="analysis-row table-head"><span>Data</span><span>Carga</span><span>${LIFTS[ex].kind === 'oly' ? 'Pico' : 'VMP'}</span><span>Repetições</span></div>
        ${g.map(s => rowWrap(s.id, 's', nameOf(s.id), `<div class="analysis-row open-row" data-open="${esc(s.id)}" role="button" tabindex="0"><span><span class="sr-only">${esc(LIFTS[ex].nome)}</span> ${esc(whenOf(s))}</span><span>${fmt(s.cargaKg, 1)} kg</span><b>${s.semVideo ? 'sem vídeo' : s.reps.length ? `${fmt(bestVelocity(s))} m/s` : '—'}</b><span>${s.semVideo ? '—' : `${s.reps.length} rep.`}</span>${s.verificar?.length || s.falhada ? `<span class="row-tags">${s.falhada ? '<em class="check-tag">falhada</em>' : ''}${s.verificar?.length ? `<em class="check-tag" title="${esc(s.verificar.join('; '))}">a verificar</em>` : ''}</span>` : ''}</div>`, selecting, sel)).join('')}</div>`
    }).join('')
    const dropHtml = showDrops ? `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Validação</span><h2>Testes de queda</h2></div><span class="chart-unit">${drops.length}</span></div>
        <div class="analysis-row table-head"><span>Data</span><span>Câmara lenta</span><span>g</span><span>Erro</span></div>
        ${[...drops].sort((a, b) => b.data.localeCompare(a.data)).map(d => rowWrap(d.id, 'd', `teste de queda, ${d.data.slice(0, 10)}`, `<div class="analysis-row"><span>${esc(d.data.slice(0, 10))}</span><span>${d.fatorCamaraLenta}×</span><b>${fmt(d.gMs2)} m/s²</b><span>${fmt(d.erroPct, 1)}%</span></div>`, selecting, sel)).join('')}</div>` : ''

    const inv = inversions(pts)
    const chart = !one
      ? '<div class="panel form-panel"><b>Relação carga–velocidade</b><p class="muted">Escolhe um atleta e um exercício para ver como a velocidade muda com a carga.</p></div>'
      : pts.length === 0 ? ''
      : `<div class="panel chart-panel load-chart"><div class="chart-heading"><div><span class="eyebrow">Perfil de força</span><h2>Relação carga–velocidade</h2></div><span class="chart-unit">kg / m/s</span></div>
          <div class="chart-box" id="lv"></div>
          <div class="estimate"><span>R²</span><b>${fit && pts.length >= 3 ? fmt(fit.r2, 2) : '—'}</b>
            <small>${fit ? `Declive: ${fmt(fit.b * 10, 2)} m/s por 10 kg. ` : ''}${pts.length < 3 ? 'Precisa de 3 cargas diferentes para o R² dizer alguma coisa.' : inv === 0 ? 'A velocidade desce sempre com a carga.' : `Há ${inv} ${inv === 1 ? 'inversão' : 'inversões'}: uma carga maior deu mais velocidade do que a anterior.`}</small>
            <small>Melhor ${metric} por carga, ${pts.length} ${pts.length === 1 ? 'carga' : 'cargas'}.</small></div></div>`

    body.innerHTML = `<div class="history-kpis"><div class="metric-card"><span>Análises</span><b>${rows.length} <small>total</small></b><em>Com estes filtros</em></div>
      <div class="metric-card"><span>Melhor velocidade</span><b>${best.velocity === null ? '—' : `${fmt(best.velocity)} <small>m/s</small>`}</b><em>${metric}</em></div>
      <div class="metric-card"><span>Carga máxima</span><b>${best.load === null ? '—' : `${fmt(best.load, 1)} <small>kg</small>`}</b><em>${fAthlete === ALL || fLift === ALL ? 'Entre as análises filtradas' : LIFTS[fLift as LiftKey].nome}</em></div></div>
      ${chart}${groupHtml}${dropHtml}`
    const box = body.querySelector<HTMLElement>('#lv')
    if (box && pts.length) responsive(box, 230, (w, h) => loadVelocityChart(pts, pts.length >= 2 ? fit : null, w, h))
  }

  /** Vista principal: evolução entre semanas de testes de um atleta e um exercício. */
  const renderTestes = () => {
    q(root, '#csv').classList.add('hidden')
    if (fAthlete === ALL || fLift === ALL) { body.innerHTML = '<div class="panel form-panel"><b>Escolhe um atleta e um exercício.</b><p class="muted">A evolução entre semanas de testes é sempre de um atleta num exercício.</p></div>'; return }
    const lift = fLift as LiftKey
    const mine = series.filter(s => s.atletaId === fAthlete && s.exercicio === lift)
    const res = weekResults(mine, weeks, fAthlete, lift)
    if (!res.length) {
      body.innerHTML = `<div class="panel form-panel"><b>Ainda não há semanas de testes para ${esc(nome.get(fAthlete) ?? '')} em ${LIFTS[lift].nome}.</b><p class="muted">Nos Resultados, marca a análise como “É um teste” ao guardá-la. Em “Treino” vês as análises normais. <br><button class="text-btn" id="howWeek">Como fazer uma semana de testes</button></p></div>`
      body.querySelector('#howWeek')?.addEventListener('click', showTestWeekGuide)
      return
    }
    body.innerHTML = testesHtml(res, mine, nameOf, id => whenOf(series.find(s => s.id === id)!), lift, selecting, sel, openWeeks)
    body.querySelectorAll<HTMLDetailsElement>('details[data-week]').forEach(d => d.addEventListener('toggle', () => { if (d.open) openWeeks.add(d.dataset.week!); else openWeeks.delete(d.dataset.week!) }))
    const box = body.querySelector<HTMLElement>('#wk')
    if (box) responsive(box, 230, (w, h) => weeksChart(res.map(r => ({ label: monthLabel(r.week.mes), load: r.max?.load ?? null, v: r.max?.v ?? null, semVideo: r.max !== null && r.max.v === null })), w, h))
    body.querySelectorAll<HTMLElement>('[data-profile]').forEach(b => {
      const r = res.find(x => x.week.id === b.dataset.profile)!
      responsive(b, 200, (w, h) => loadVelocityChart(r.warmups, r.perfil, w, h))
    })
    body.querySelectorAll<HTMLButtonElement>('[data-weekcsv]').forEach(b => b.addEventListener('click', async () => {
      const w = weeks.find(x => x.id === b.dataset.weekcsv)!
      const wr = res.find(r => r.week.id === w.id)
      const text = weekToCsv(w, mine.filter(s => s.semanaId === w.id), athletes, sessions, wr?.max ?? null, rmPlain(wr))
      if (await copyText(text)) { b.textContent = 'Copiado ✓'; setTimeout(() => { b.textContent = 'Copiar CSV da semana' }, 2500) }
      else { err.innerHTML = 'Não consegui copiar sozinho. Seleciona o texto abaixo e copia-o:<textarea class="csv-fallback" readonly rows="6"></textarea>'; const ta = err.querySelector<HTMLTextAreaElement>('textarea')!; ta.value = text; err.classList.remove('hidden'); ta.focus(); ta.select() }
    }))
  }

  const render = () => {
    err.classList.add('hidden')
    q(root, '#addNv').classList.toggle('hidden', tab !== 'testes')
    if (tab === 'testes') renderTestes(); else { q(root, '#csv').classList.remove('hidden'); renderTreino() }
    q(root, '#selBtn').textContent = selecting ? 'Cancelar' : 'Selecionar'
    q(root, '#selBar').classList.toggle('hidden', !selecting)
    q(root, '#selCount').textContent = `${sel.size} ${sel.size === 1 ? 'escolhida' : 'escolhidas'}`
    q<HTMLButtonElement>(root, '#selDel').disabled = sel.size === 0
    q(root, '#selDel').setAttribute('aria-label', `Apagar ${sel.size} ${sel.size === 1 ? 'análise escolhida' : 'análises escolhidas'}`)
    body.querySelectorAll<HTMLInputElement>('[data-sel]').forEach(c => c.addEventListener('change', () => { if (c.checked) sel.add(c.dataset.sel!); else sel.delete(c.dataset.sel!); render() }))
    const open = (id: string) => {
      const s = series.find(x => x.id === id)
      if (!s) return
      if (s.semVideo) void openNoVideoForm({ series: s, onDone: reopenOn, onDelete: x => void askDelete([x]) }) // sem vídeo: formulário pequeno, não os Resultados
      else openSaved(s, nome.get(s.atletaId) ?? '', dateOf(s))
    }
    body.querySelectorAll<HTMLElement>('[data-open]').forEach(r => {
      if (selecting) { for (const a of ['role', 'tabindex']) r.removeAttribute(a); return }
      r.addEventListener('click', () => open(r.dataset.open!))
      r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r.dataset.open!) } })
    })
    body.querySelectorAll<HTMLElement>('[data-del]').forEach(b => b.addEventListener('click', () => void askDelete([b.dataset.del!])))
  }
  const setTab = (t: typeof tab) => {
    tab = t
    for (const [id, on] of [['#tabT', t === 'testes'], ['#tabN', t === 'treino']] as const) { const b = q(root, id); b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)) }
    render()
  }
  q(root, '#tabT').addEventListener('click', () => setTab('testes'))
  q(root, '#tabN').addEventListener('click', () => setTab('treino'))

  fa.addEventListener('change', () => { fAthlete = fa.value; render() })
  fl.addEventListener('change', () => { fLift = fl.value; render() })

  const csv = q<HTMLButtonElement>(root, '#csv'), err = q(root, '#csvErr')
  csv.addEventListener('click', async () => {
    err.classList.add('hidden')
    const rows = filtered()
    if (!rows.length) { err.textContent = 'Não há análises com estes filtros para copiar.'; err.classList.remove('hidden'); return }
    const text = seriesToCsv(rows, athletes, sessions)
    if (await copyText(text)) { csv.textContent = 'Copiado ✓'; setTimeout(() => { csv.textContent = 'Copiar CSV' }, 2500); return }
    // sem acesso à área de transferência: mostra o CSV para copiar à mão (nunca falha em silêncio)
    err.innerHTML = 'Não consegui copiar sozinho. Seleciona o texto abaixo e copia-o:<textarea class="csv-fallback" readonly rows="6"></textarea>'
    const ta = err.querySelector<HTMLTextAreaElement>('textarea')!
    ta.value = text
    err.classList.remove('hidden')
    ta.focus(); ta.select()
  })

  /** Confirma (com o resumo do que se apaga) e apaga com "Desfazer"; só depois do tempo sai do IndexedDB. */
  const askDelete = async (ids: string[]) => {
    const sIds = ids.filter(id => series.some(s => s.id === id)), dIds = ids.filter(id => drops.some(d => d.id === id))
    const total = sIds.length + dIds.length
    if (!total) return
    const line = (s: Series) => `${LIFTS[s.exercicio].nome}, ${fmt(s.cargaKg, 1)} kg, ${esc(whenOf(s))}, melhor ${LIFTS[s.exercicio].kind === 'oly' ? 'pico' : 'VMP'} ${s.semVideo ? 'sem vídeo' : s.reps.length ? `${fmt(bestVelocity(s))} m/s` : '—'}`
    const dline = (d: (typeof drops)[number]) => `Teste de queda, ${esc(d.data.slice(0, 10))}, g ${fmt(d.gMs2)} m/s²`
    const items = [...sIds.map(id => line(series.find(s => s.id === id)!)), ...dIds.map(id => dline(drops.find(d => d.id === id)!))]
    const inWeeks = weeksOf(series, weeks, sIds)
    const weekNote = inWeeks.length ? `<p><b>${total === 1 ? 'Faz parte' : 'Fazem parte'} da${inWeeks.length === 1 ? '' : 's'} semana${inWeeks.length === 1 ? '' : 's'} de testes ${inWeeks.map(w => `“${esc(w.nome)}”`).join(', ')}</b>: o perfil carga–velocidade e o 1RM estimado ${inWeeks.length === 1 ? 'dessa semana' : 'dessas semanas'} vão mudar, e a velocidade mínima pessoal e a evolução entre semanas são recalculadas.</p>` : ''
    const head = total === 1 ? 'Apagar esta análise?' : `Apagar ${total} análises?`
    const ok = await confirmDialog(head, `<ul class="del-list">${items.map(i => `<li>${i}</li>`).join('')}</ul>${weekNote}<p class="muted">O atleta fica. Podes desfazer durante ${UNDO_MS / 1000} s.</p>`, 'Apagar', true)
    if (!ok) return
    const empty = emptiedWeeks(series, weeks, sIds)
    let weekIds: string[] = []
    if (empty.length) {
      const del = await confirmDialog(empty.length === 1 ? 'Apagar também a semana?' : 'Apagar também as semanas?', `<p>${empty.map(w => `“${esc(w.nome)}”`).join(', ')} ficar${empty.length === 1 ? 'á' : 'ão'} sem análises.</p>`, 'Apagar a semana', true)
      if (del) weekIds = empty.map(w => w.id)
    }
    await removeWithUndo({ seriesIds: sIds, dropIds: dIds, weekIds }, total)
  }

  const removeWithUndo = async (r: Removal, total: number) => {
    await flushPending() // um apagamento de cada vez
    const out = { s: series.filter(s => r.seriesIds.includes(s.id)), d: drops.filter(d => r.dropIds.includes(d.id)), w: weeks.filter(w => r.weekIds.includes(w.id)) }
    const drop = <T extends { id: string }>(a: T[], ids: string[]) => { for (const id of ids) { const i = a.findIndex(x => x.id === id); if (i >= 0) a.splice(i, 1) } }
    drop(series, r.seriesIds); drop(drops, r.dropIds); drop(weeks, r.weekIds)
    sel.clear(); selecting = false
    const toast = el(`<div class="undo-toast" role="status"><span>${total === 1 ? 'Análise apagada' : `${total} análises apagadas`}</span><button class="text-btn" data-undo>Desfazer</button></div>`)
    document.body.append(toast)
    const h1 = q(root, 'h1'), backToPage = () => { if (toast.contains(document.activeElement)) h1.focus({ preventScroll: true }); toast.remove() }
    let timer = 0
    const commit = async () => {
      if (!hasPending()) return
      setPending(null); clearTimeout(timer); backToPage()
      try { await commitRemoval(repo, r) } catch (e) { series.push(...out.s); drops.push(...out.d); weeks.push(...out.w); render(); err.textContent = 'Não consegui apagar: a análise voltou à lista.'; err.classList.remove('hidden') }
    }
    setPending(commit)
    timer = window.setTimeout(() => void commit(), UNDO_MS)
    const undo = q(toast, '[data-undo]')
    undo.addEventListener('click', () => {
      setPending(null); clearTimeout(timer); backToPage()
      series.push(...out.s); drops.push(...out.d); weeks.push(...out.w)
      render()
    })
    if (!series.length && !drops.length) { // nada que mostrar: o Histórico vazio aparece ao voltar
      undo.focus({ preventScroll: true })
      body.innerHTML = '<div class="panel form-panel"><b>Já não há análises guardadas.</b><p class="muted">Podes desfazer em baixo.</p></div>'
      return
    }
    render()
    undo.focus({ preventScroll: true })
  }

  for (const ev of ['click', 'keydown'] as const) body.addEventListener(ev, e => {
    if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return
    if ((e.target as HTMLElement).closest('[data-metric=rm]')) { e.preventDefault(); showMetric('rm') }
  })
  q(root, '#addNv').addEventListener('click', () => void openNoVideoForm({ prefill: { ...(fAthlete !== ALL ? { atletaId: fAthlete } : {}), ...(fLift !== ALL ? { exercicio: fLift as LiftKey } : {}) }, onDone: reopenOn }))
  q(root, '#selBtn').addEventListener('click', () => { selecting = !selecting; sel.clear(); render() })
  q(root, '#selDel').addEventListener('click', () => void askDelete([...sel]))

  setTab(tab)
  return { el: root }
}
