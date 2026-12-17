import { LIFTS } from '../../analysis/exercises'
import { navigate, type Screen } from '../app'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { resetFlow } from '../state'

export async function home(): Promise<Screen> {
  const repo = await db()
  const [series, athletes, sessions] = await Promise.all([repo.all('series'), repo.all('athletes'), repo.all('sessions')])
  const name = new Map(athletes.map(a => [a.id, a.nome]))
  const date = new Map(sessions.map(s => [s.id, s.data]))
  const recent = series.sort((a, b) => (date.get(b.sessaoId) ?? '').localeCompare(date.get(a.sessaoId) ?? '')).slice(0, 8)

  const rows = recent.map(s => {
    const ex = LIFTS[s.exercicio]
    const best = ex.kind === 'oly' ? Math.max(...s.reps.map(r => r.pv)) : Math.max(...s.reps.map(r => r.mpv))
    return `<div class="analysis-row"><span><b>${ex.nome}</b><small class="row-sub">${esc(name.get(s.atletaId) ?? '')} · ${s.reps.length} rep.</small></span><span>${fmt(s.cargaKg, 1)} kg</span><strong>${fmt(best)} m/s</strong><span>${esc(date.get(s.sessaoId) ?? '')}</span></div>`
  }).join('')

  const root = el(`<section>
    <div class="page-head home-head"><div><p class="eyebrow">A tua atividade</p><h1>Bom treino<span class="accent">.</span></h1><p class="muted">Mede a velocidade da barra só com o vídeo do telemóvel.</p></div><button class="btn primary home-primary" id="new"><span>＋</span> Nova análise</button></div>
    <div class="section-head"><div><p class="eyebrow">Recente</p><h2>As últimas análises</h2></div></div>
    ${recent.length
      ? `<div class="panel table-panel home-recent"><div class="analysis-row table-head"><span>Exercício</span><span>Carga</span><span>VMP / pico</span><span>Data</span></div>${rows}</div>`
      : '<div class="panel form-panel"><b>Ainda não há análises.</b><p class="muted">Carrega em “Nova análise” para medir a tua primeira série.</p></div>'}
    <p class="muted version">Velo v${__APP_VERSION__}</p>
  </section>`)
  q(root, '#new').addEventListener('click', () => { resetFlow(); void navigate('new') })
  return { el: root }
}
