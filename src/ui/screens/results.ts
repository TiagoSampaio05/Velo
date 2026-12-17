import { analyseLift, type LiftResult, type Rep } from '../../analysis/lift'
import { DROP, LIFTS } from '../../analysis/exercises'
import { ALGORITHM_VERSION } from '../../analysis/version'
import { requestPersistence } from '../../storage/repo'
import type { Series } from '../../storage/model'
import { newId } from '../../storage/id'
import { navigate, type Screen } from '../app'
import { pathChart, responsive, velocityChart } from '../charts'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { showMetric, type MetricKey } from '../metricHelp'
import { flow } from '../state'
import { dropResults } from './dropResults'

const msg = (title: string, text: string, back: string) => ({
  el: el(`<section><div class="page-head"><div><p class="eyebrow">Análise</p><h1>${esc(title)}<span class="accent">.</span></h1><p class="muted">${esc(text)}</p></div></div>
    <div class="head-actions"><button class="btn primary" id="back">${esc(back)}</button></div></section>`),
})

export function results(): Screen {
  const src = flow.src
  if (!src || flow.samples.length === 0) { void navigate('new'); return { el: el('<section></section>') } }
  if (flow.exercise === DROP) return dropResults()
  const key = flow.exercise
  const ex = LIFTS[key]
  const r = analyseLift(flow.samples, flow.mPerPx, flow.slow, key, flow.massKg)

  const retry = (s: { el: HTMLElement }) => { q(s.el, '#back').addEventListener('click', () => void navigate('calibration')); return s }
  if ('err' in r) return retry(msg('Não consegui analisar', r.err, 'Rever a calibração'))
  if (!r.reps.length) {
    return retry(msg('Sem repetições válidas', `Não encontrei nenhuma subida com mais de ${fmt(ex.minD * 100, 0)} cm. Confirma a calibração (diâmetro do disco) e se o vídeo inclui a série inteira.`, 'Rever a calibração'))
  }

  const oly = ex.kind === 'oly'
  const reps = r.reps
  const best = reps.reduce((b, p, i) => ((oly ? p.pv > reps[b]!.pv : p.mpv > reps[b]!.mpv) ? i : b), 0)
  const B = reps[best]!
  const when = new Date().toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const maxPeakPower = Math.max(...reps.map(p => p.pp))
  const lowConf = flow.samples.filter(s => s.state !== 'good').length

  const row = (p: Rep, i: number) => `<div class="rep-row${i === best ? ' best' : ''}"><b>${String(i + 1).padStart(2, '0')}${i === best ? ' <i>Melhor</i>' : ''}</b><span>${fmt(p.mv)}</span><span>${fmt(p.mpv)}</span><span>${fmt(p.pv)}</span><span>${fmt(p.disp * 100, 1)}</span><span>${fmt(p.fm, 0)}</span><span>${fmt(p.pm, 0)}</span><span>${fmt(p.pp, 0)}</span></div>`

  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Análise concluída · ${when}</p><h1>${esc(ex.nome)}<span class="accent">.</span></h1><p class="muted">${esc(flow.athleteName)} · ${fmt(flow.massKg, 1)} kg · ${reps.length} ${reps.length === 1 ? 'repetição' : 'repetições'}</p></div>
      <div class="head-actions"><button class="btn secondary" id="again">Nova análise</button><button class="btn primary" id="save">Guardar análise</button></div></div>
    <p class="field-error hidden" id="saveErr" role="alert"></p>
    <div class="result-hero"><div class="has-help" role="button" tabindex="0" data-metric="${oly ? 'pico' : 'vmp'}"><span class="eyebrow light">${oly ? 'Pico de velocidade' : 'VMP · Velocidade média propulsiva'}</span><div class="big-metric">${fmt(oly ? B.pv : B.mpv)} <small>m/s</small></div><span class="positive">Melhor repetição: ${best + 1}</span></div>
      <div class="result-hero-meta"><div><span>Carga</span><b>${fmt(flow.massKg, 1)} kg</b></div><div><span>Repetições</span><b>${String(reps.length).padStart(2, '0')}</b></div><div><span>Exercício</span><b>${esc(ex.nome)}</b></div></div><div class="hero-orbit"></div></div>
    <div class="metric-grid">
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="${oly ? 'vmp' : 'pico'}"><span>${oly ? 'VMP' : 'Pico de velocidade'}</span><b>${fmt(oly ? B.mpv : B.pv)} <small>m/s</small></b><em>Repetição ${best + 1}</em></div>
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="potencia"><span>Potência pico</span><b>${fmt(maxPeakPower, 0)} <small>W</small></b><em>Força na barra, não no chão</em></div>
      <div class="metric-card has-help" role="button" tabindex="0" data-metric="perda"><span>Perda de velocidade</span><b>${r.loss === null ? '—' : fmt(r.loss, 1)} <small>${r.loss === null ? '' : '%'}</small></b><em>${r.loss === null ? (oly ? 'Não se aplica aos olímpicos' : 'Precisa de 2 repetições') : 'Da melhor VMP à última repetição'}</em></div>
      <div class="metric-card"><span>Deslocamento</span><b>${fmt(B.disp * 100, 1)} <small>cm</small></b><em>Subida da repetição ${best + 1}</em></div>
    </div>
    <div class="charts-grid">
      <div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Desempenho</span><h3>Velocidade ao longo do tempo</h3></div><span class="chart-unit">m/s</span></div><div class="chart-box" id="vel"></div><div class="rep-legend"><span><i></i> Subidas detetadas (pico assinalado)</span></div></div>
      <div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Cinemática</span><h3>Trajetória da barra</h3></div><span class="chart-unit">cm</span></div><div class="chart-box" id="path"></div><div class="chart-foot"><span>Deslocamento vertical: <b>${fmt(B.disp * 100, 1)} cm</b></span><span>Desvio horizontal: <b>${fmt(horizontalSpread(r, B) * 100, 1)} cm</b></span></div></div>
    </div>
    <div class="panel table-panel result-table"><div class="table-title"><div><span class="eyebrow">Detalhe</span><h3>Métricas por repetição</h3></div><span class="chart-unit">${fmt(flow.massKg, 1)} kg</span></div><div class="rep-table"><div class="rep-row rep-head"><span>Rep.</span><span class="has-help" role="button" tabindex="0" data-metric="vm">VM (m/s)</span><span class="has-help" role="button" tabindex="0" data-metric="vmp">VMP (m/s)</span><span class="has-help" role="button" tabindex="0" data-metric="pico">Pico (m/s)</span><span>Desloc. (cm)</span><span class="has-help" role="button" tabindex="0" data-metric="forca">Força média (N)</span><span class="has-help" role="button" tabindex="0" data-metric="potencia">Potência média (W)</span><span class="has-help" role="button" tabindex="0" data-metric="potencia">Potência pico (W)</span></div>${reps.map(row).join('')}</div></div>
    <p class="muted note">Seguimento: ${flow.samples.length} frames, ${lowConf} com confiança baixa ou recuperados.${flow.stats && flow.stats.frames > 0 ? ` Análise em ${fmt(flow.stats.totalMs / 1000, 1)} s, ${fmt(flow.stats.totalMs / 1000 / Math.max(flow.stats.videoS, 0.001), 1)} s por segundo de vídeo (${fmt(flow.stats.totalMs / flow.stats.frames, 0)} ms por frame; por frame, ler o vídeo ${fmt((flow.stats.seekMs + flow.stats.grayMs) / flow.stats.frames, 0)} ms e seguir ${fmt(flow.stats.trackMs / flow.stats.frames, 0)} ms, em paralelo).` : ''} Toca numa métrica para ver o que significa. Valores calculados só a partir do vídeo; sem validação com um instrumento de referência.</p>
  </section>`)

  responsive(q(root, '#vel'), 190, (w, h) => velocityChart(r, w, h))
  responsive(q(root, '#path'), 220, (w, h) => pathChart(r, best, w, h))
  /** Abre a explicação se o alvo for (ou estiver dentro de) uma métrica; devolve se abriu. */
  const help = (t: EventTarget | null): boolean => {
    const m = (t as HTMLElement | null)?.closest<HTMLElement>('[data-metric]')
    if (m) showMetric(m.dataset.metric as MetricKey)
    return m !== null && m !== undefined
  }
  root.addEventListener('click', e => { help(e.target) })
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && help(e.target)) e.preventDefault() })
  q(root, '#again').addEventListener('click', () => void navigate('new'))

  const save = q<HTMLButtonElement>(root, '#save')
  save.addEventListener('click', async () => {
    save.disabled = true; save.textContent = 'A guardar…'
    q(root, '#saveErr').classList.add('hidden')
    try {
      const repo = await db()
      const day = new Date().toISOString().slice(0, 10)
      await repo.put('sessions', { id: day, data: day })
      const s: Series = {
        id: newId(), atletaId: flow.athleteId, sessaoId: day, exercicio: key, cargaKg: flow.massKg,
        vista: 'lado', fpsFicheiro: src.fps, fatorCamaraLenta: flow.slow, metrosPorPixel: flow.mPerPx, versaoAlgoritmo: ALGORITHM_VERSION,
        trajetoria: { t: flow.samples.map(p => p.t), x: flow.samples.map(p => p.x), y: flow.samples.map(p => p.y), confianca: flow.samples.map(p => p.conf) },
        reps,
      }
      await repo.put('series', s)
      void requestPersistence()
      save.textContent = 'Guardado ✓'
    } catch (e) {
      save.disabled = false; save.textContent = 'Guardar análise'
      const m = q(root, '#saveErr'); m.textContent = `Não consegui guardar: ${e instanceof Error ? e.message : e}. Os resultados continuam aqui; tenta outra vez.`; m.classList.remove('hidden')
    }
  })
  return { el: root }
}

/** Amplitude horizontal (m) da subida: máx − mín de x. */
function horizontalSpread(r: LiftResult, p: Rep): number {
  let lo = Infinity, hi = -Infinity
  for (let i = p.s; i <= p.e; i++) { lo = Math.min(lo, r.x[i]!); hi = Math.max(hi, r.x[i]!) }
  return hi - lo
}
