import { analyseLift, isCounted, velocityLoss, type LiftResult, type Rep } from '../../analysis/lift'
import { decidedAscents, decisionsOf, savedDecisions } from '../../analysis/decisions'
import { plausibilityIssues, savedIssues } from '../../analysis/plausibility'
import { findWeek, weekNameFor } from '../../analysis/testWeeks'
import { RULES } from '../../analysis/validity'
import { DROP, LIFTS } from '../../analysis/exercises'
import { ALGORITHM_VERSION } from '../../analysis/version'
import { tiltSeries } from '../../analysis/tilt'
import { olympicFrontMetrics } from '../../analysis/olympicFront'
import { requestPersistence } from '../../storage/repo'
import type { Series } from '../../storage/model'
import { filmDateProblem, localDay } from '../../storage/dates'
import { newId } from '../../storage/id'
import { removeUnusedSessions } from '../../storage/remove'
import { isStale } from '../../storage/recalc'
import { navigate, type Screen } from '../app'
import { pathChart, responsive, tiltChart, velocityChart } from '../charts'
import { db } from '../db'
import { el, esc, fieldError, q } from '../dom'
import { fmt } from '../format'
import { showMetric, type MetricKey } from '../metricHelp'
import { clearDraft, saveDraft } from '../draft'
import { flow, nextSeries, resetFlow } from '../state'
import { fmtWhen } from '../saved'
import { monthOptions } from '../months'
import { openNoVideoForm } from '../noVideoForm'
import { openModal } from '../overlay'
import { dropResults } from './dropResults'

/** "Guardar esta análise?" com três saídas: guardar, sair sem guardar, ou ficar (Esc ou toque fora). */
const askLeave = (): Promise<'save' | 'leave' | 'stay'> => new Promise(res => {
  const c = el(`<div class="modal-body"><h2>Guardar esta análise?</h2><p>Ainda não está guardada. Se saíres, perde-se (o Início só recupera a última).</p>
    <div class="guide-actions"><button class="btn secondary" data-leave>Sair sem guardar</button><button class="btn primary" data-save data-autofocus>Guardar</button></div></div>`)
  let answer: 'save' | 'leave' | 'stay' = 'stay'
  const close = openModal(c, 'Guardar esta análise?', () => res(answer))
  c.querySelector('[data-save]')!.addEventListener('click', () => { answer = 'save'; close() })
  c.querySelector('[data-leave]')!.addEventListener('click', () => { answer = 'leave'; close() })
})

const msg = (title: string, text: string, back: string) => ({
  el: el(`<section><div class="page-head"><div><p class="eyebrow">Análise</p><h1>${esc(title)}<span class="accent">.</span></h1><p class="muted">${esc(text)}</p></div></div>
    <div class="head-actions"><button class="btn primary" id="back">${esc(back)}</button></div></section>`),
})

export function results(): Screen {
  const src = flow.src
  // sem vídeo (análise recuperada do rascunho) os Resultados mostram-se na mesma: só precisam das amostras e do fps do ficheiro
  if (flow.samples.length === 0 || (!src && !flow.fileFps)) { void navigate('new'); return { el: el('<section></section>') } }
  if (flow.exercise === DROP) return dropResults()
  const key = flow.exercise
  const ex = LIFTS[key]
  const r = analyseLift(flow.samples, flow.mPerPx, flow.slow, key, flow.massKg)

  const retry = (s: { el: HTMLElement }) => { q(s.el, '#back').addEventListener('click', () => void navigate('calibration')); return s }
  if ('err' in r) return retry(msg('Não consegui analisar', r.err, 'Rever a calibração'))
  if (!r.ascents.length) {
    return retry(msg('Sem repetições válidas', `Não encontrei nenhuma subida com mais de ${fmt((ex.kind === 'slow' ? RULES.candidateMinD : ex.minD) * 100, 0)} cm. Confirma a calibração (diâmetro do disco) e se o vídeo inclui a série inteira.`, 'Rever a calibração'))
  }

  if (src) flow.fileFps = src.fps
  if (!flow.analysedAt) flow.analysedAt = new Date().toISOString()
  if (!flow.filmDate) flow.filmDate = localDay(new Date(flow.analysedAt)) // um rascunho da 0.7.0 não a tem
  const oly = ex.kind === 'oly'
  const isFront = flow.view === 'frente'
  /** Vista de frente: inclinação (cm) na mesma escala de tempo da trajetória, e o máximo de cada subida. */
  const tiltCm = isFront ? tiltSeries(flow.samples, r.t, flow.slow) : [] // com o tempo do ficheiro posto na escala da trajetória (corte do início e câmara lenta)
  const olyFront = isFront && oly // experimental
  const frontDiff = isFront && flow.front ? Math.abs(flow.front.l.h - flow.front.r.h) / ((flow.front.l.h + flow.front.r.h) / 2) : null
  const saved = flow.saved
  // decisões do utilizador: as desta análise (também as do rascunho) ou, numa guardada acabada de abrir, as que ficaram com ela.
  // Um rascunho da 0.6.0 ainda as tem pelo índice do início da subida: 0,1 s depois já se está dentro dela com qualquer filtro
  const decisions = flow.decisions.length || !saved ? flow.decisions.map(d => ('t' in d ? d : { ...(d as { contada: boolean }), t: r.t[(d as { s: number }).s]! + 0.1 })) : savedDecisions(saved, r.fs)
  /** Todas as subidas detetadas, por ordem; o utilizador pode incluir ou excluir cada uma (as métricas recalculam). */
  const ascents = decidedAscents(r, isFront ? tiltCm : null, decisions)
  /** Guardada com uma versão anterior do cálculo: aqui já se vê com a atual. */
  const stale = !!saved && isStale(saved)
  const when = fmtWhen(flow.analysedAt)
  const lowConf = flow.samples.filter(s => s.state !== 'good').length
  /** Uma análise guardada antiga não diz que frames foram incertos. */
  const knowsState = !saved || !!saved.trajetoria.estado
  const issuesOf = (reps: Rep[]) => (saved ? savedIssues(saved, reps) : plausibilityIssues(key, reps, lowConf / flow.samples.length, flow.discFlat, frontDiff))
  const backN = flow.samples.filter(s => s.back).length
  /** Id da análise já guardada: guardar outra vez, depois de mudar o que conta, atualiza em vez de duplicar. */
  let savedId: string | null = saved?.id ?? null
  /** Sessão em que está guardada: se a data mudar, a antiga pode ficar vazia. */
  let savedDay = saved?.sessaoId ?? null
  const disposers: Array<() => void> = []

  const root = el(`<section>
    <div class="page-head"><div id="titleBox"></div>
      <div class="head-actions"><button class="btn secondary" id="again">Nova análise</button><button class="btn secondary" id="nextSet">Próxima série</button></div></div>
    <div class="panel form-panel film-box"><div class="field"><label for="filmDate">Data da filmagem</label><input id="filmDate" class="text-input" type="date" max="${localDay()}" value="${esc(flow.filmDate)}">${saved && !saved.dataFilmagem ? '<small class="hint">É o dia da análise. Muda-o se o vídeo foi filmado noutro.</small>' : ''}</div></div>
    <div class="panel form-panel test-box" id="testBox">
      <label class="check"><input type="checkbox" id="isTest"><span><b>É um teste</b><small class="muted block">Entra numa semana de testes, para comparar entre meses.</small></span></label>
      <div class="test-fields hidden" id="testFields">
        <div class="field"><label for="weekMonth">Mês</label><div class="select-wrap"><select id="weekMonth"></select><span>⌄</span></div></div>
        <div class="field"><label for="weekName">Semana de testes</label><input id="weekName" class="text-input" type="text" list="weekList" maxlength="60" autocomplete="off"><datalist id="weekList"></datalist>
          <small class="hint">Proposta pelo mês; escreve outro nome para criar outra semana, ou escolhe uma que já existe.</small></div>
        <label class="check"><input type="checkbox" id="failedAttempt"><span><b>Tentativa falhada</b><small class="muted block">Aparece, mas não conta como carga máxima.</small></span></label>
        <button class="text-btn" id="addNoVideo" type="button">Acrescentar um resultado sem vídeo nesta semana</button><p class="muted small-copy hidden" id="nvOk" role="status">Resultado sem vídeo guardado. Vê-o no Histórico.</p>
      </div>
    </div>
    <div class="save-row"><button class="btn primary" id="save">Guardar análise</button></div>
    <p class="field-error hidden" id="saveErr" role="alert"></p>
    <p class="muted small-copy hidden" id="staleNote">Esta análise foi guardada com uma versão anterior do cálculo. Os valores em baixo já são os da versão atual: “Atualizar” guarda-os. Para todas de uma vez: Definições › Recalcular análises antigas.</p>
    <div id="body"></div>
  </section>`)

  // semana de testes: o mês proposto é o da filmagem e o nome acompanha o mês; os dois só até serem editados à mão
  const isTest = q<HTMLInputElement>(root, '#isTest'), weekMonth = q<HTMLSelectElement>(root, '#weekMonth'), weekName = q<HTMLInputElement>(root, '#weekName')
  const failedAttempt = q<HTMLInputElement>(root, '#failedAttempt')
  let nameEdited = false, monthEdited = false
  const film = q<HTMLInputElement>(root, '#filmDate')
  const proposeMonth = () => {
    if (monthEdited) return
    const mes = flow.filmDate.slice(0, 7)
    weekMonth.innerHTML = monthOptions(mes); weekMonth.value = mes
    if (!nameEdited) weekName.value = weekNameFor(mes)
  }
  proposeMonth()
  void db().then(r => r.all('weeks')).then(ws => {
    q(root, '#weekList').innerHTML = ws.map(w => `<option value="${esc(w.nome)}"></option>`).join('')
  }).catch(() => { /* sem lista: continua a poder escrever o nome */ })
  weekMonth.addEventListener('input', () => { monthEdited = true; if (!nameEdited && weekMonth.value) weekName.value = weekNameFor(weekMonth.value) })
  weekName.addEventListener('input', () => { nameEdited = true })
  film.addEventListener('change', () => {
    const bad = filmDateProblem(film.value)
    if (!bad) { flow.filmDate = film.value; proposeMonth(); if (!savedId) void saveDraft() }
    dirty()
    if (bad) fieldError(film, bad)
  })
  const dirty = () => { const sv = q<HTMLButtonElement>(root, '#save'); sv.disabled = false; sv.classList.replace('secondary', 'primary'); sv.textContent = savedId ? 'Atualizar análise guardada' : 'Guardar análise' }
  q(root, '#addNoVideo').addEventListener('click', () => void openNoVideoForm({ prefill: { atletaId: flow.athleteId, exercicio: key, mes: weekMonth.value, semana: weekName.value }, onDone: () => q(root, '#nvOk').classList.remove('hidden') }))
  isTest.addEventListener('change', () => { q(root, '#testFields').classList.toggle('hidden', !isTest.checked); dirty() })
  for (const i of [weekMonth, weekName, failedAttempt]) i.addEventListener('input', dirty)

  const label = (a: Rep) => a.rotulo ?? 'excluída'
  const paint = () => {
    disposers.splice(0).forEach(d => d())
    const reps = ascents.filter(isCounted)
    const loss = oly ? null : velocityLoss(reps)
    const best = reps.length ? reps.reduce((b, p, i) => ((oly ? p.pv > reps[b]!.pv : p.mpv > reps[b]!.mpv) ? i : b), 0) : -1
    const B = best >= 0 ? reps[best]! : null
    const bestAsc = B ? ascents.indexOf(ascents.find(a => a.s === B.s)!) : -1
    const maxPeakPower = reps.length ? Math.max(...reps.map(p => p.pp)) : null
    const of = olyFront ? olympicFrontMetrics(r, reps, tiltCm) : null
    const issues = issuesOf(reps)
    const v = (x: number | null | undefined, d = 2) => (x === null || x === undefined ? '—' : fmt(x, d))
    const desc = (p: Rep | null) => v(p?.desc === undefined ? null : p.desc * 100, 1)
    const row = (p: Rep, i: number) => `<div class="rep-row${i === best ? ' best' : ''}"><b>${String(i + 1)}${i === best ? ' <i>Melhor</i>' : ''}</b><span>${fmt(p.mv)}</span><span>${fmt(p.mpv)}</span><span>${fmt(p.pv)}</span><span>${fmt(p.disp * 100, 1)}</span><span>${desc(p)}</span><span>${fmt(p.fm, 0)}</span><span>${fmt(p.pm, 0)}</span><span>${fmt(p.pp, 0)}</span></div>`
    let n = 0
    const ascRow = (a: Rep, i: number) => {
      const on = isCounted(a)
      const num = on ? String(++n) : '—'
      const why = on ? (a.manual ? 'Incluída por ti' : '') : `${esc(label(a))}${a.motivo ? ` · ${esc(a.motivo)}` : ''}`
      return `<div class="asc-row${on ? '' : ' off'}"><b>${num}</b><span>${fmt(r.t[a.s]!, 1)} s · ${fmt(a.disp * 100, 0)} cm</span><span class="asc-why">${why}</span><button class="text-btn" data-asc="${i}" aria-label="${on ? 'Excluir' : 'Incluir'} a subida às ${fmt(r.t[a.s]!, 1)} s">${on ? 'Excluir' : 'Incluir'}</button></div>`
    }
    q(root, '#titleBox').innerHTML = `<p class="eyebrow">${saved ? 'Análise guardada' : 'Análise concluída'} · ${when}</p><h1>${esc(ex.nome)}<span class="accent">.</span></h1><p class="muted">${esc(flow.athleteName)} · ${fmt(flow.massKg, 1)} kg · ${reps.length} ${reps.length === 1 ? 'repetição' : 'repetições'}</p>`
    q(root, '#body').innerHTML = `
    ${issues.length ? `<div class="error-demo check-banner" role="status"><span class="error-icon">?</span><div><b>A verificar</b><ul>${issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div></div>` : ''}
    ${olyFront ? '<div class="error-demo check-banner" role="status"><span class="error-icon">?</span><div><b>De frente nos olímpicos: experimental</b><p>Ainda só foi testado com vídeos sintéticos, nenhum real. De lado é a vista recomendada nos olímpicos.</p></div></div>' : ''}
    ${reps.length ? '' : '<div class="error-demo" role="status"><span class="error-icon">!</span><div><b>Nenhuma subida conta.</b><p>Toca numa subida (no gráfico ou na lista) para a incluir.</p></div></div>'}
    <div class="result-hero"><div class="has-help" role="button" tabindex="0" data-metric="${oly ? 'pico' : 'vmp'}"><span class="eyebrow light">${oly ? 'Pico de velocidade' : 'VMP · Velocidade média propulsiva'}</span><div class="big-metric">${v(B && (oly ? B.pv : B.mpv))} <small>m/s</small></div><span class="positive">${B ? `Melhor repetição: ${best + 1}` : 'Sem repetições'}</span></div>
      <div class="result-hero-meta"><div><span>Carga</span><b>${fmt(flow.massKg, 1)} kg</b></div><div><span>Repetições</span><b>${reps.length}</b></div><div><span>Exercício</span><b>${esc(ex.nome)}</b></div></div><div class="hero-orbit"></div></div>
    <div class="metric-grid">
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="${oly ? 'vmp' : 'pico'}"><span>${oly ? 'VMP' : 'Pico de velocidade'}</span><b>${v(B && (oly ? B.mpv : B.pv))} <small>m/s</small></b><em>${B ? `Repetição ${best + 1}` : '—'}</em></div>
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="potencia"><span>Potência pico</span><b>${v(maxPeakPower, 0)} <small>W</small></b><em>Potência na barra, não no chão</em></div>
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="deslocamento"><span>Deslocamento</span><b>${v(B && B.disp * 100, 1)} <small>cm</small></b><em>${B ? `Subida da repetição ${best + 1}` : '—'}</em></div>
      ${oly ? '' : `<div class="metric-card has-help" role="button" tabindex="0" data-metric="descida"><span>Descida</span><b>${desc(B)} <small>cm</small></b><em>Do ponto mais alto ao fundo</em></div>`}
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="perda"><span>Perda de velocidade</span><b>${loss === null ? '—' : fmt(loss, 1)} <small>${loss === null ? '' : '%'}</small></b><em>${loss === null ? (oly ? 'Não se aplica aos olímpicos' : 'Precisa de 2 repetições') : 'Da melhor VMP à última repetição'}</em></div>
    </div>
    ${olyFront ? `<div class="panel table-panel"><div class="table-title"><div><span class="eyebrow">Experimental</span><h2>Puxão e receção</h2></div><span class="chart-unit">de frente</span></div>
      <div class="metric-grid">${of ? `
        <div class="metric-card"><span>Altura máxima da barra</span><b>${v(of.maxHeight * 100, 1)} <small>cm</small></b><em>Desde o início do puxão</em></div>
        <div class="metric-card"><span>Altura da receção</span><b>${v(of.catchHeight * 100, 1)} <small>cm</small></b><em>Ponto mais baixo depois do máximo</em></div>
        <div class="metric-card"><span>Descida para baixo da barra</span><b>${v(of.catchDrop * 100, 1)} <small>cm</small></b><em>Altura máxima − altura da receção</em></div>
        <div class="metric-card"><span>Tempo até ao pico</span><b>${v(of.tPeak, 2)} <small>s</small></b><em>Desde o início do puxão</em></div>
        <div class="metric-card"><span>Inclinação no puxão</span><b>${v(of.tiltPull, 1)} <small>cm</small></b><em>Esquerda − direita, máxima</em></div>
        <div class="metric-card"><span>Inclinação na receção</span><b>${v(of.tiltCatch, 1)} <small>cm</small></b><em>Esquerda − direita, máxima</em></div>` : '<p class="muted">Sem puxão contado.</p>'}</div></div>` : ''}
    <div class="charts-grid">
      <div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Desempenho</span><h2>Velocidade ao longo do tempo</h2></div><span class="chart-unit">m/s</span></div><div class="chart-box" id="vel"></div><div class="rep-legend"><span><i></i> Subidas contadas (pico assinalado)</span><span class="legend-off"><i></i> Não contadas: toca numa subida para a incluir ou excluir</span></div></div>
      <div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Cinemática</span><h2>${olyFront ? 'Trajetória da barra' : isFront ? 'Inclinação da barra' : 'Trajetória da barra'}</h2></div><span class="chart-unit">cm</span></div>${olyFront ? '<p class="muted note">Sem trajetória nem desvio horizontal: de frente só se mede o movimento vertical e a inclinação (em baixo). Para ver a trajetória da barra, filma de lado.</p>' : ''}<div class="chart-box" id="path"></div><div class="chart-foot"><span>Deslocamento vertical: <b>${v(B && B.disp * 100, 1)} cm</b></span>${isFront ? `<span>Inclinação máxima: <b>${v(B && B.incl, 1)} cm</b> <small class="muted">(esquerda − direita, relativa ao início)</small></span>` : `<span>Desvio horizontal: <b>${v(B && horizontalSpread(r, B) * 100, 1)} cm</b></span>`}</div></div>
    </div>
    <div class="panel table-panel result-table"><div class="table-title"><div><span class="eyebrow">Subidas detetadas</span><h2>Quais contam como repetição</h2></div><span class="chart-unit">${reps.length} de ${ascents.length}</span></div>
      <div class="asc-list">${ascents.map(ascRow).join('')}</div></div>
    <div class="panel table-panel result-table"><div class="table-title"><div><span class="eyebrow">Detalhe</span><h2>Métricas por repetição</h2></div><span class="chart-unit">${fmt(flow.massKg, 1)} kg</span></div><div class="rep-table"><div class="rep-row rep-head"><span>Rep.</span><span class="has-help" role="button" tabindex="0" data-metric="vm">VM (m/s)</span><span class="has-help" role="button" tabindex="0" data-metric="vmp">VMP (m/s)</span><span class="has-help" role="button" tabindex="0" data-metric="pico">Pico (m/s)</span><span>Desloc. (cm)</span><span>Descida (cm)</span><span class="has-help" role="button" tabindex="0" data-metric="forca">Força média (N)</span><span class="has-help" role="button" tabindex="0" data-metric="potencia">Potência média (W)</span><span class="has-help" role="button" tabindex="0" data-metric="potencia">Potência pico (W)</span></div>${reps.map(row).join('')}</div><p class="scroll-hint">Desliza para o lado para ver o deslocamento${oly ? '' : ', a descida'}, a força e a potência →</p></div>
    <div class="muted note">Seguimento: ${flow.samples.length} frames, ${knowsState ? `${lowConf} com confiança baixa ou recuperados` : 'sem registo dos que tiveram confiança baixa (análise antiga)'}${backN ? ` (${backN} recuperados pelo disco de trás)` : ''}. Valores calculados só a partir do vídeo; sem validação com um instrumento de referência. Toca numa métrica para ver o que significa.
    ${flow.stats && flow.stats.frames > 0 ? `<details class="more-info"><summary>Detalhes técnicos</summary>Análise em ${fmt(flow.stats.totalMs / 1000, 1)} s, ${fmt(flow.stats.totalMs / 1000 / Math.max(flow.stats.videoS, 0.001), 1)} s por segundo de vídeo (${fmt(flow.stats.totalMs / flow.stats.frames, 0)} ms por frame; por frame, ler o vídeo ${fmt((flow.stats.seekMs + flow.stats.grayMs) / flow.stats.frames, 0)} ms e seguir ${fmt(flow.stats.trackMs / flow.stats.frames, 0)} ms, em paralelo).</details>` : ''}</div>`
    disposers.push(responsive(q(root, '#vel'), 190, (w, h) => velocityChart(r, ascents, w, h)))
    disposers.push(responsive(q(root, '#path'), 220, (w, h) => (isFront ? tiltChart(r.t, tiltCm, ascents, w, h) : pathChart(r, ascents, bestAsc, w, h))))
    const sv = q<HTMLButtonElement>(root, '#save')
    if (savedId && !sv.disabled) sv.textContent = 'Atualizar análise guardada'
  }

  /** Inclui ou exclui a subida i por decisão do utilizador; tudo recalcula. */
  const toggle = (i: number) => {
    const a = ascents[i]
    if (!a) return
    a.contada = !isCounted(a)
    a.manual = true
    if (!a.contada && !a.rotulo) { a.rotulo = 'excluída'; a.motivo = 'Excluída por ti' }
    flow.decisions = decisionsOf(ascents, r.fs)
    if (!savedId) void saveDraft()
    q(root, '#saveErr').classList.add('hidden')
    const sv = q<HTMLButtonElement>(root, '#save')
    sv.disabled = false
    sv.textContent = savedId ? 'Atualizar análise guardada' : 'Guardar análise'
    paint()
  }

  /** Abre a explicação se o alvo for (ou estiver dentro de) uma métrica, ou alterna a subida tocada; devolve se tratou. */
  const act = (t: EventTarget | null): boolean => {
    const el_ = t as HTMLElement | null
    const asc = el_?.closest<HTMLElement>('[data-asc]')
    if (asc) { toggle(Number(asc.dataset.asc)); return true }
    const m = el_?.closest<HTMLElement>('[data-metric]')
    if (m) { showMetric(m.dataset.metric as MetricKey); return true }
    return false
  }
  root.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('.asc-row [data-asc]')?.getAttribute('data-asc')
    act(e.target)
    if (b) root.querySelector<HTMLElement>(`.asc-row [data-asc="${b}"]`)?.focus({ preventScroll: true }) // a lista redesenhou-se: o foco fica no mesmo botão
  })
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).closest('[data-metric], svg [data-asc]') && act(e.target)) e.preventDefault() })
  const save = q<HTMLButtonElement>(root, '#save')
  /** Sair dos Resultados com repetições por guardar: pergunta (Guardar / Sair sem guardar; Esc ou fora = ficar). */
  let leaving = false
  const confirmLeave = async (): Promise<boolean> => {
    if (leaving || savedId || !ascents.some(isCounted)) return true
    const a = await askLeave()
    if (a === 'save' && !(await doSave())) return false
    if (a === 'stay') return false
    leaving = true
    return true
  }
  if (saved) { // análise guardada: voltar ao ecrã de onde se veio (Início ou Histórico); o resto (teste, próxima série) não se aplica
    q(root, '#again').textContent = 'Voltar'
    q(root, '#again').addEventListener('click', () => window.history.back())
    q(root, '#nextSet').classList.add('hidden'); q(root, '#testBox').classList.add('hidden')
    if (stale) q(root, '#staleNote').classList.remove('hidden') // "Atualizar" fica logo disponível
    else { save.disabled = true; save.textContent = 'Guardada ✓'; save.classList.replace('primary', 'secondary') }
  } else {
    q(root, '#again').addEventListener('click', async () => { if (await confirmLeave()) { void clearDraft(); resetFlow(); void navigate('new') } })
    q(root, '#nextSet').addEventListener('click', async () => { if (await confirmLeave()) { void clearDraft(); nextSeries(); void navigate('new') } })
  }

  const doSave = async (): Promise<boolean> => {
    const reps = ascents.filter(isCounted)
    const err = q(root, '#saveErr')
    err.classList.add('hidden')
    const test = isTest.checked
    if (!reps.length && !(test && failedAttempt.checked) && !saved?.falhada) { err.textContent = 'Inclui pelo menos uma repetição para guardar (ou marca "Tentativa falhada" num teste).'; err.classList.remove('hidden'); return false }
    if (test && (!weekName.value.trim() || !/^\d{4}-\d{2}$/.test(weekMonth.value))) { fieldError(weekName.value.trim() ? weekMonth : weekName, 'Escolhe o mês e o nome da semana de testes.'); return false }
    const badDate = filmDateProblem(film.value)
    if (badDate) { fieldError(film, badDate); return false }
    save.disabled = true; save.textContent = 'A guardar…'
    try {
      const repo = await db()
      // o dia da sessão é o da filmagem; uma análise antiga em que não se mexeu na data fica como estava
      const day = film.value, keepDay = !!saved && !saved.dataFilmagem && day === film.defaultValue
      if (!keepDay && !(await repo.get('sessions', day))) await repo.put('sessions', { id: day, data: day })
      const s: Series = {
        ...(saved ?? { achatamento: flow.discFlat, ...(frontDiff !== null ? { difDiscos: frontDiff } : {}) }), // atualizar mantém a semana de testes, a tentativa falhada e o dia; uma análise antiga (só com o dia) continua sem hora
        id: savedId ?? newId(), atletaId: flow.athleteId, sessaoId: keepDay ? saved.sessaoId : day, ...(keepDay ? {} : { dataFilmagem: day }), guardadaEm: (saved ? saved.guardadaEm : flow.analysedAt) as string, exercicio: key, cargaKg: flow.massKg,
        vista: flow.view, fpsFicheiro: flow.fileFps, fatorCamaraLenta: flow.slow, metrosPorPixel: flow.mPerPx, versaoAlgoritmo: ALGORITHM_VERSION,
        trajetoria: { t: flow.samples.map(p => p.t), x: flow.samples.map(p => p.x), y: flow.samples.map(p => p.y), confianca: flow.samples.map(p => p.conf), ...(knowsState ? { estado: flow.samples.map(p => p.state) } : {}), ...(isFront ? { inclinacao: flow.samples.map(p => p.tilt ?? 0) } : {}) },
        reps,
        // as subidas não contadas (e as decisões do utilizador) guardam-se com a análise
        naoContadas: ascents.filter(a => !isCounted(a)),
        verificar: issuesOf(reps),
      }
      if (test) {
        const weeks = await repo.all('weeks')
        const w = findWeek(weeks, weekName.value) ?? await repo.put('weeks', { id: newId(), nome: weekName.value.trim().replace(/\s+/g, ' '), mes: weekMonth.value })
        s.semanaId = w.id
        if (failedAttempt.checked) s.falhada = true
      }
      await repo.put('series', s)
      if (savedDay && savedDay !== s.sessaoId) await removeUnusedSessions(repo, [savedDay])
      savedDay = s.sessaoId
      savedId = s.id
      if (!saved) await clearDraft()
      void requestPersistence()
      save.textContent = 'Guardado ✓'; save.classList.replace('primary', 'secondary'); q(root, '#staleNote').classList.add('hidden')
      return true
    } catch (e) {
      save.disabled = false; save.textContent = savedId ? 'Atualizar análise guardada' : 'Guardar análise'
      err.textContent = `Não consegui guardar: ${e instanceof Error ? e.message : e}. Os resultados continuam aqui; tenta outra vez.`; err.classList.remove('hidden')
      return false
    }
  }
  save.addEventListener('click', () => void doSave())
  paint()
  if (!saved) void saveDraft() // rede de segurança: se a página recarregar, a análise recupera-se do Início
  return { el: root, beforeLeave: confirmLeave, destroy: () => disposers.splice(0).forEach(d => d()) }
}

function horizontalSpread(r: LiftResult, p: Rep): number {
  let lo = Infinity, hi = -Infinity
  for (let i = p.s; i <= p.e; i++) { lo = Math.min(lo, r.x[i]!); hi = Math.max(hi, r.x[i]!) }
  return hi - lo
}
