import { analyseDrop, nearestFactor } from '../../analysis/dropTest'
import { ALGORITHM_VERSION } from '../../analysis/version'
import type { DropRecord } from '../../storage/model'
import { requestPersistence } from '../../storage/repo'
import { localDay } from '../../storage/dates'
import { newId } from '../../storage/id'
import { navigate, type Screen } from '../app'
import { dropChart, responsive } from '../charts'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { flow } from '../state'

/** Critério do plano (docs/PLANO.md, Validação): aceleração medida a menos de 5% de 9,81 m/s². */
const TOLERANCE_PCT = 5

/** Resultado do teste de queda livre: gravidade medida, erro face a 9,81 e fator de câmara lenta sugerido. */
export function dropResults(): Screen {
  const src = flow.src
  const r = analyseDrop(flow.samples, flow.mPerPx, flow.slow)
  const back = (title: string, text: string): Screen => {
    const s = el(`<section><div class="page-head"><div><p class="eyebrow">Teste de queda</p><h1>${esc(title)}<span class="accent">.</span></h1><p class="muted">${esc(text)}</p></div></div>
      <div class="head-actions"><button class="btn primary" id="back">Rever a calibração</button></div></section>`)
    q(s, '#back').addEventListener('click', () => void navigate('calibration'))
    return { el: s }
  }
  if (!src) { void navigate('new'); return { el: el('<section></section>') } }
  if ('err' in r) return back('Não consegui analisar a queda', r.err)

  const d = r.drop
  const good = Math.abs(d.errPct) < TOLERANCE_PCT
  const sug = nearestFactor(d.suggest)
  const when = new Date().toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const advice = good
    ? `Erro abaixo de ${TOLERANCE_PCT}%: a escala e o fator de câmara lenta (${flow.slow}×) estão bem para este tipo de vídeo. É só um teste: repete-o com a definição de câmara lenta que vais usar nas séries.`
    : sug !== flow.slow
      ? `O fator de câmara lenta parece errado. Experimenta ${sug}× (o valor sugerido é ${fmt(d.suggest, 1)}×) e analisa de novo. Se o sugerido não ficar perto de 1, 2, 4 ou 8, revê a escala: a distância entre os pontos e a posição deles.`
      : `O fator ${flow.slow}× parece certo, por isso o erro vem da escala: revê a distância entre os pontos e a posição deles (têm de estar no plano da queda) e se a bola foi seguida até ao impacto.`

  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Teste de queda · ${when}</p><h1>${good ? 'Medição certa' : 'Medição a rever'}<span class="accent">.</span></h1><p class="muted">Referência ${fmt(flow.refDistM, 2)} m · câmara lenta ${flow.slow}× · ${src.fps} fps no ficheiro</p></div>
      <div class="head-actions"><button class="btn secondary" id="again">Novo teste</button><button class="btn primary" id="save">Guardar teste</button></div></div>
    <p class="field-error hidden" id="saveErr" role="alert"></p>
    <div class="result-hero"><div><span class="eyebrow light">Gravidade medida</span><div class="big-metric">${fmt(d.g)} <small>m/s²</small></div><span class="positive">${good ? '✓' : '!'} Erro de ${fmt(d.errPct, 1)}% face a 9,81 m/s² (critério: menos de ${TOLERANCE_PCT}%)</span></div><div class="hero-orbit"></div></div>
    <div class="metric-grid">
      <div class="metric-card"><span>Erro face a 9,81</span><b>${fmt(d.errPct, 1)} <small>%</small></b><em>${good ? 'Dentro do critério' : 'Fora do critério'}</em></div>
      <div class="metric-card"><span>Fator sugerido</span><b>${fmt(d.suggest, 1)} <small>×</small></b><em>Usado: ${flow.slow}× · mais próximo: ${sug}×</em></div>
      <div class="metric-card"><span>Velocidade no impacto</span><b>${fmt(d.vImpact)} <small>m/s</small></b><em>Pico da velocidade descendente</em></div>
      <div class="metric-card"><span>Queda analisada</span><b>${fmt(d.fall, 2)} <small>m</small></b><em>Só a janela usada no ajuste</em></div>
    </div>
    <div class="panel chart-panel"><div class="chart-heading"><div><span class="eyebrow">Desempenho</span><h2>Velocidade vertical da bola</h2></div><span class="chart-unit">m/s</span></div><div class="chart-box" id="vel"></div><div class="rep-legend"><span><i></i> Janela usada no ajuste de g</span></div></div>
    <div class="panel form-panel advice ${good ? 'ok' : 'warn'}"><b>${good ? 'A medição de tempo está certa' : 'O fator de câmara lenta ou a escala parecem errados'}</b><p class="muted">${esc(advice)}</p>
      ${!good && sug !== flow.slow ? `<button class="btn secondary" id="redo">Analisar de novo com ${sug}×</button>` : ''}</div>
    <p class="muted note">Um só teste não prova a precisão da app: serve para apanhar uma escala ou um fator de câmara lenta errados. Seguimento: ${flow.samples.length} frames.</p>
  </section>`)

  responsive(q(root, '#vel'), 200, (w, h) => dropChart(r, d, w, h))
  q(root, '#again').addEventListener('click', () => void navigate('new'))
  root.querySelector('#redo')?.addEventListener('click', () => { flow.slow = sug; void navigate('results') })

  const save = q<HTMLButtonElement>(root, '#save')
  save.addEventListener('click', async () => {
    save.disabled = true; save.textContent = 'A guardar…'
    q(root, '#saveErr').classList.add('hidden')
    try {
      const repo = await db()
      const now = new Date()
      const day = flow.filmDate || localDay(now)
      if (!(await repo.get('sessions', day))) await repo.put('sessions', { id: day, data: day })
      const rec: DropRecord = {
        id: newId(), sessaoId: day, data: now.toISOString(), dataFilmagem: day, distanciaRefM: flow.refDistM, fatorCamaraLenta: flow.slow,
        fpsFicheiro: src.fps, metrosPorPixel: flow.mPerPx, gMs2: d.g, erroPct: d.errPct, fatorSugerido: d.suggest, vImpactoMs: d.vImpact,
        alturaQuedaM: d.fall, versaoAlgoritmo: ALGORITHM_VERSION,
        trajetoria: { t: flow.samples.map(p => p.t), x: flow.samples.map(p => p.x), y: flow.samples.map(p => p.y), confianca: flow.samples.map(p => p.conf) },
      }
      await repo.put('drops', rec)
      void requestPersistence()
      save.textContent = 'Guardado ✓'
    } catch (e) {
      save.disabled = false; save.textContent = 'Guardar teste'
      const m = q(root, '#saveErr'); m.textContent = `Não consegui guardar: ${e instanceof Error ? e.message : e}. Os resultados continuam aqui; tenta outra vez.`; m.classList.remove('hidden')
    }
  })
  return { el: root }
}
