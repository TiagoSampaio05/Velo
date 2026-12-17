import { bestByLoad, bestVelocity, inversions, loadVelocityFit } from '../../analysis/history'
import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { seriesToCsv } from '../../storage/csv'
import { navigate, type Screen } from '../app'
import { loadVelocityChart, responsive } from '../charts'
import { copyText } from '../clipboard'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { resetFlow } from '../state'

const ALL = '__all__'

/** Histórico: análises guardadas por atleta e exercício, relação carga-velocidade e cópia do CSV. */
export async function history(): Promise<Screen> {
  const repo = await db()
  const [series, athletes, sessions, drops] = await Promise.all([repo.all('series'), repo.all('athletes'), repo.all('sessions'), repo.all('drops')])
  const nome = new Map(athletes.map(a => [a.id, a.nome]))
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

  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Dados no dispositivo</p><h1>Histórico<span class="accent">.</span></h1><p class="muted">A evolução é mais importante do que um resultado isolado.</p></div><button class="btn secondary" id="csv">Copiar CSV</button></div>
    <p class="field-error hidden" id="csvErr" role="alert"></p>
    <div class="filters panel"><div class="filter-field"><label for="fa">Atleta</label><select id="fa"><option value="${ALL}">Todos os atletas</option>${athleteIds.map(id => `<option value="${esc(id)}">${esc(nome.get(id) ?? 'Sem nome')}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="fl">Exercício</label><select id="fl"><option value="${ALL}">Todos</option>${lifts.map(k => `<option value="${k}">${LIFTS[k].nome}</option>`).join('')}</select></div></div>
    <div id="body"></div>
  </section>`)
  const fa = q<HTMLSelectElement>(root, '#fa'), fl = q<HTMLSelectElement>(root, '#fl'), body = q(root, '#body')
  fa.value = fAthlete; fl.value = fLift

  const filtered = () => series.filter(s => (fAthlete === ALL || s.atletaId === fAthlete) && (fLift === ALL || s.exercicio === fLift))
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))

  const render = () => {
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

  render()
  return { el: root }
}
