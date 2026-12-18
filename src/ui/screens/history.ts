import { bestByLoad, bestVelocity, inversions, loadVelocityFit } from '../../analysis/history'
import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { diffTrend, personalMvt, referenceLoads, weekResults, type WeekResult } from '../../analysis/testWeeks'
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
import { resetFlow } from '../state'

const ALL = '__all__'

/** "dez 26" a partir de AAAA-MM. */
const monthLabel = (mes: string) => { const [y, m] = mes.split('-').map(Number) as [number, number]; return `${new Date(y, m - 1, 1).toLocaleString('pt-PT', { month: 'short' }).replace('.', '')} ${String(y).slice(2)}` }
const sign = (x: number, d = 2) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x), d)}`

/** Vista principal do Histórico: evolução entre semanas de testes de um atleta e um exercício. */
function testesHtml(res: WeekResult[], mine: Series[], lift: LiftKey): string {
  const oly = LIFTS[lift].kind === 'oly'
  const vName = oly ? 'Pico' : 'VMP'
  const last = res[res.length - 1]!
  const prev = res.length > 1 ? res[res.length - 2]! : null
  const dLoad = last.max && prev?.max ? last.max.load - prev.max.load : null
  const dV = last.max && prev?.max ? last.max.v - prev.max.v : null
  const mvtText = (r: WeekResult) => (r.mvt ? `${fmt(r.mvt.valor, 2)} m/s · ${r.mvt.origem === 'pessoal' ? `pessoal (média de ${r.mvt.semanas} ${r.mvt.semanas === 1 ? 'semana anterior' : 'semanas anteriores'})` : 'de referência'}` : '—')
  const kpis = `<div class="history-kpis">
    <div class="metric-card"><span>Carga máxima</span><b>${last.max ? fmt(last.max.load, 1) : '—'} <small>kg</small></b><em>${esc(last.week.nome)}${dLoad !== null ? ` · ${sign(dLoad, 1)} kg face à anterior` : ''}</em></div>
    <div class="metric-card"><span>${vName} da repetição máxima</span><b>${last.max ? fmt(last.max.v) : '—'} <small>m/s</small></b><em>${dV !== null ? `${sign(dV)} m/s face à anterior` : 'Sem semana anterior para comparar'}</em></div>
    <div class="metric-card"><span>1RM estimado</span><b>${last.oneRMEstimado ? fmt(last.oneRMEstimado, 1) : '—'} <small>${last.oneRMEstimado ? 'kg' : ''}</small></b><em>${oly ? 'Só no agachamento e no supino' : last.oneRMEstimado ? `Vel. mínima ${mvtText(last)}` : 'Precisa de 3 cargas abaixo da máxima'}</em></div></div>`
  const weekRow = (r: WeekResult) => `<div class="analysis-row week-row"><span><b>${esc(r.week.nome)}</b></span><span>${r.max ? `${fmt(r.max.load, 1)} kg` : '—'}</span><b>${r.max ? `${fmt(r.max.v)} m/s` : '—'}</b><span>${r.oneRMEstimado ? `${fmt(r.oneRMEstimado, 1)} kg` : '—'}</span><span class="mvt-used">${esc(mvtText(r))}</span></div>`
  const table = `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Semana a semana</span><h3>Repetição máxima e 1RM estimado</h3></div><span class="chart-unit">${res.length} ${res.length === 1 ? 'semana' : 'semanas'}</span></div>
    <div class="analysis-row week-row table-head"><span>Semana</span><span>Carga máxima</span><span>${vName}</span><span>1RM estimado</span><span>Velocidade mínima usada</span></div>${res.map(weekRow).join('')}
    <p class="muted note">1RM estimado: reta carga–velocidade das séries abaixo da carga máxima, até à velocidade mínima. Usa a velocidade mínima pessoal (a da repetição máxima das semanas anteriores) quando existe, senão a de referência do exercício.</p></div>`
  const trend = diffTrend(res)
  const vsTable = LIFTS[lift].mvt === undefined ? '' : `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Fiabilidade da estimativa</span><h3>1RM real e estimado</h3></div><span class="chart-unit">kg</span></div>
    <div class="analysis-row vs-row table-head"><span>Semana</span><span>1RM real</span><span>Estimado</span><span>Diferença</span><span>Face ao mês anterior</span></div>
    ${res.map((r, i) => `<div class="analysis-row vs-row"><span><b>${esc(r.week.nome)}</b></span><span>${r.max ? `${fmt(r.max.load, 1)} <small>(${fmt(r.max.v)} m/s)</small>` : '—'}</span><span>${r.oneRMEstimado ? fmt(r.oneRMEstimado, 1) : '—'}</span><span>${r.diff ? `${sign(r.diff.kg, 1)} kg (${sign(r.diff.pct, 1)}%)` : '—'}</span><span>${trend[i] === null || trend[i] === undefined ? '—' : `${sign(trend[i]!, 1)} pontos`}</span></div>`).join('')}
    <p class="muted note">Diferença = estimado − real. Perto de 0 quer dizer que o perfil carga–velocidade dos aquecimentos previu bem o 1RM; positivo, que passou o real. Cada semana tem o seu perfil nos detalhes abaixo.</p></div>`
  const refMvt = LIFTS[lift].mvt
  const pers = personalMvt(res.map(r => r.max))
  const mvtCard = refMvt === undefined ? '' : `<div class="panel form-panel mvt-card"><span class="eyebrow">Velocidade mínima pessoal</span>
    <p><b>${pers ? `${fmt(pers.valor, 2)} m/s` : 'Ainda sem valor pessoal'}</b> <span class="muted">${pers ? `(média da repetição máxima de ${pers.semanas} ${pers.semanas === 1 ? 'semana' : 'semanas'})` : ''}</span></p>
    <p class="muted">Valor de referência do exercício: ${fmt(refMvt, 2)} m/s. ${pers ? 'O 1RM estimado da próxima semana de testes usa o pessoal.' : 'Até haver uma semana de testes com repetição máxima, o 1RM estimado usa o de referência.'}</p></div>`
  const ref = referenceLoads(mine, res)
  const refTable = res.length < 2 ? '' : `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Mesma carga, meses diferentes</span><h3>Cargas de referência</h3></div><span class="chart-unit">${vName} (m/s)</span></div>
    ${ref.length ? `<div class="ref-scroll"><div class="analysis-row ref-row table-head" style="grid-template-columns:90px repeat(${res.length},minmax(70px,1fr)) 120px"><span>Carga</span>${res.map(r => `<span>${esc(monthLabel(r.week.mes))}</span>`).join('')}<span>Diferença</span></div>
      ${ref.map(r => `<div class="analysis-row ref-row" style="grid-template-columns:90px repeat(${res.length},minmax(70px,1fr)) 120px"><b>${fmt(r.load, 1)} kg</b>${r.v.map(v => `<span>${v === null ? '—' : fmt(v)}</span>`).join('')}<span class="${r.diff >= 0 ? 'diff-up' : 'diff-down'}">${sign(r.diff)} (${sign(r.diffPct, 1)}%)</span></div>`).join('')}</div>` : '<p class="muted">Ainda não há nenhuma carga repetida em dois meses. Quando houver, aparece aqui com a diferença.</p>'}</div>`
  const attempts = `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Detalhe</span><h3>Tentativas de cada semana</h3></div></div>
    ${[...res].reverse().map(r => `<details class="week-details"><summary><b>${esc(r.week.nome)}</b> <span class="muted">${r.attempts.length} ${r.attempts.length === 1 ? 'série' : 'séries'}</span></summary>
      ${r.attempts.map(a => `<div class="analysis-row"><span>${fmt(a.load, 1)} kg${a.seriesId === r.max?.seriesId ? ' <i class="max-tag">máxima</i>' : ''}</span><b>${a.v === null ? '—' : `${fmt(a.v)} m/s`}</b><span>${a.falhada ? '<em class="check-tag">falhada</em>' : 'válida'}${a.verificar ? ' <em class="check-tag">a verificar</em>' : ''}</span></div>`).join('')}
      ${r.perfil ? `<div class="week-profile"><div class="muted">Perfil dos aquecimentos (${r.warmups.length} cargas, R² ${fmt(r.perfil.r2, 2)}): 1RM real ${r.max ? fmt(r.max.load, 1) : '—'} kg, estimado ${r.oneRMEstimado ? fmt(r.oneRMEstimado, 1) : '—'} kg${r.diff ? ` (${sign(r.diff.kg, 1)} kg, ${sign(r.diff.pct, 1)}%)` : ''}.</div><div class="chart-box" data-profile="${esc(r.week.id)}"></div></div>` : '<p class="muted">Sem perfil: precisa de 3 cargas abaixo do 1RM, todas filmadas.</p>'}
      <button class="btn secondary" data-weekcsv="${esc(r.week.id)}">Copiar CSV da semana</button></details>`).join('')}</div>`
  return `${kpis}${mvtCard}<div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Evolução</span><h3>Carga máxima e velocidade da repetição máxima</h3></div><span class="chart-unit">kg · m/s</span></div><div class="chart-box" id="wk"></div></div>${table}${vsTable}${refTable}${attempts}`
}

/** Histórico: análises guardadas por atleta e exercício, relação carga-velocidade e cópia do CSV. */
export async function history(): Promise<Screen> {
  const repo = await db()
  const [series, athletes, sessions, drops, weeks] = await Promise.all([repo.all('series'), repo.all('athletes'), repo.all('sessions'), repo.all('drops'), repo.all('weeks')])
  const nome = athleteLabels(athletes)
  const dia = new Map(sessions.map(s => [s.id, s.data]))
  const dateOf = (s: { sessaoId: string }) => dia.get(s.sessaoId) ?? s.sessaoId

  if (!series.length && !drops.length) {
    const empty = el(`<section><div class="page-head"><div><p class="eyebrow">Dados no dispositivo</p><h1>Histórico<span class="accent">.</span></h1><p class="muted">A evolução é mais importante do que um resultado isolado.</p></div></div>
      <div class="panel form-panel"><b>Ainda não há análises guardadas.</b><p class="muted">Faz uma análise e carrega em “Guardar análise” nos Resultados.</p><button class="btn primary" id="new">Nova análise</button></div></section>`)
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

  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Dados no dispositivo</p><h1>Histórico<span class="accent">.</span></h1><p class="muted">A evolução é mais importante do que um resultado isolado.</p></div><button class="btn secondary" id="csv">Copiar CSV</button></div>
    <p class="field-error hidden" id="csvErr" role="alert"></p>
    <div class="filters panel"><div class="filter-field"><label for="fa">Atleta</label><select id="fa"><option value="${ALL}">Todos os atletas</option>${athleteIds.map(id => `<option value="${esc(id)}">${esc(nome.get(id) ?? 'Sem nome')}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="fl">Exercício</label><select id="fl"><option value="${ALL}">Todos</option>${lifts.map(k => `<option value="${k}">${LIFTS[k].nome}</option>`).join('')}</select></div></div>
    <div class="segmented tabs" role="tablist"><button class="seg" role="tab" id="tabT">Semanas de testes</button><button class="seg" role="tab" id="tabN">Treino</button></div>
    <div id="body"></div>
  </section>`)
  const fa = q<HTMLSelectElement>(root, '#fa'), fl = q<HTMLSelectElement>(root, '#fl'), body = q(root, '#body')
  fa.value = fAthlete; fl.value = fLift

  const filtered = () => series.filter(s => (fAthlete === ALL || s.atletaId === fAthlete) && (fLift === ALL || s.exercicio === fLift))
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))

  const renderTreino = () => {
    const rows = filtered()
    const showDrops = fLift === ALL && fAthlete === ALL && drops.length > 0
    if (!rows.length && !showDrops) { body.innerHTML = '<div class="panel form-panel"><b>Nenhuma análise com estes filtros.</b><p class="muted">Muda o atleta ou o exercício.</p></div>'; return }

    const bests = rows.map(bestVelocity)
    const maxLoad = rows.length ? Math.max(...rows.map(s => s.cargaKg)) : 0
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
      return `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">${esc(nome.get(aid) ?? 'Sem nome')}</span><h3>${LIFTS[ex].nome}</h3></div><span class="chart-unit">${g.length} ${g.length === 1 ? 'análise' : 'análises'}</span></div>
        <div class="analysis-row table-head"><span>Data</span><span>Carga</span><span>${LIFTS[ex].kind === 'oly' ? 'Pico' : 'VMP'}</span><span>Repetições</span></div>
        ${g.map(s => `<div class="analysis-row"><span>${esc(dateOf(s))}</span><span>${fmt(s.cargaKg, 1)} kg</span><b>${fmt(bestVelocity(s))} m/s</b><span>${s.reps.length}${s.verificar?.length ? ` <em class="check-tag" title="${esc(s.verificar.join('; '))}">a verificar</em>` : ''}</span></div>`).join('')}</div>`
    }).join('')
    const dropHtml = showDrops ? `<div class="panel table-panel history-group"><div class="table-title"><div><span class="eyebrow">Validação</span><h3>Testes de queda</h3></div><span class="chart-unit">${drops.length}</span></div>
        <div class="analysis-row table-head"><span>Data</span><span>Câmara lenta</span><span>g</span><span>Erro</span></div>
        ${[...drops].sort((a, b) => b.data.localeCompare(a.data)).map(d => `<div class="analysis-row"><span>${esc(d.data.slice(0, 10))}</span><span>${d.fatorCamaraLenta}×</span><b>${fmt(d.gMs2)} m/s²</b><span>${fmt(d.erroPct, 1)}%</span></div>`).join('')}</div>` : ''

    const inv = inversions(pts)
    const chart = !one
      ? '<div class="panel form-panel"><b>Relação carga–velocidade</b><p class="muted">Escolhe um atleta e um exercício para ver como a velocidade muda com a carga.</p></div>'
      : pts.length === 0 ? ''
      : `<div class="panel chart-panel load-chart"><div class="chart-heading"><div><span class="eyebrow">Perfil de força</span><h3>Relação carga–velocidade</h3></div><span class="chart-unit">kg / m/s</span></div>
          <div class="chart-box" id="lv"></div>
          <div class="estimate"><span>R²</span><b>${fit && pts.length >= 3 ? fmt(fit.r2, 2) : '—'}</b>
            <small>${fit ? `Declive: ${fmt(fit.b * 10, 2)} m/s por 10 kg. ` : ''}${pts.length < 3 ? 'Precisa de 3 cargas diferentes para o R² dizer alguma coisa.' : inv === 0 ? 'A velocidade desce sempre com a carga.' : `Há ${inv} ${inv === 1 ? 'inversão' : 'inversões'}: uma carga maior deu mais velocidade do que a anterior.`}</small>
            <small>Melhor ${metric} por carga, ${pts.length} ${pts.length === 1 ? 'carga' : 'cargas'}.</small></div></div>`

    body.innerHTML = `<div class="history-kpis"><div class="metric-card"><span>Análises</span><b>${rows.length} <small>total</small></b><em>Com estes filtros</em></div>
      <div class="metric-card"><span>Melhor velocidade</span><b>${rows.length ? fmt(Math.max(...bests)) : '—'} <small>m/s</small></b><em>${metric}</em></div>
      <div class="metric-card"><span>Carga máxima</span><b>${rows.length ? fmt(maxLoad, 1) : '—'} <small>kg</small></b><em>${fAthlete === ALL || fLift === ALL ? 'Entre as análises filtradas' : LIFTS[fLift as LiftKey].nome}</em></div></div>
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
    body.innerHTML = testesHtml(res, mine, lift)
    const box = body.querySelector<HTMLElement>('#wk')
    if (box) responsive(box, 230, (w, h) => weeksChart(res.map(r => ({ label: monthLabel(r.week.mes), load: r.max?.load ?? null, v: r.max?.v ?? null })), w, h))
    body.querySelectorAll<HTMLElement>('[data-profile]').forEach(b => {
      const r = res.find(x => x.week.id === b.dataset.profile)!
      responsive(b, 200, (w, h) => loadVelocityChart(r.warmups, r.perfil, w, h))
    })
    body.querySelectorAll<HTMLButtonElement>('[data-weekcsv]').forEach(b => b.addEventListener('click', async () => {
      const w = weeks.find(x => x.id === b.dataset.weekcsv)!
      const wr = res.find(r => r.week.id === w.id)
      const text = weekToCsv(w, mine.filter(s => s.semanaId === w.id), athletes, sessions, wr?.max ?? null)
      if (await copyText(text)) { b.textContent = 'Copiado ✓'; setTimeout(() => { b.textContent = 'Copiar CSV da semana' }, 2500) }
      else { err.innerHTML = 'Não consegui copiar sozinho. Seleciona o texto abaixo e copia-o:<textarea class="csv-fallback" readonly rows="6"></textarea>'; const ta = err.querySelector<HTMLTextAreaElement>('textarea')!; ta.value = text; err.classList.remove('hidden'); ta.focus(); ta.select() }
    }))
  }

  const render = () => { err.classList.add('hidden'); if (tab === 'testes') renderTestes(); else { q(root, '#csv').classList.remove('hidden'); renderTreino() } }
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

  setTab(tab)
  return { el: root }
}
