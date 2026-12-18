import { bestVelocity } from '../../analysis/history'
import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { navigate, type Screen } from '../app'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { clearDraft, loadDraft, restoreDraft } from '../draft'
import { resetFlow } from '../state'

export async function home(): Promise<Screen> {
  const repo = await db()
  const [series, athletes, sessions, drops] = await Promise.all([repo.all('series'), repo.all('athletes'), repo.all('sessions'), repo.all('drops')])
  const draft = await loadDraft()
  const name = new Map(athletes.map(a => [a.id, a.nome]))
  const date_ = new Map(sessions.map(s => [s.id, s.data]))
  type Item = { date: string; row: string }
  const items: Item[] = [
    ...series.map(s => {
      const ex = LIFTS[s.exercicio]
      const best = s.reps.length ? bestVelocity(s) : null
      const date = date_.get(s.sessaoId) ?? ''
      return { date, row: `<div class="analysis-row"><span><b>${ex.nome}</b><small class="row-sub">${esc(name.get(s.atletaId) ?? '')} · ${s.reps.length} rep.${s.semanaId ? (s.falhada ? ' · teste falhado' : ' · teste') : ''}${s.verificar?.length ? ' · a verificar' : ''}</small></span><span>${fmt(s.cargaKg, 1)} kg</span><strong>${best === null ? '—' : `${fmt(best)} m/s`}</strong><span>${esc(date)}</span></div>` }
    }),
    ...drops.map(d => ({ date: d.data.slice(0, 10), row: `<div class="analysis-row"><span><b>Teste de queda</b><small class="row-sub">Câmara lenta ${d.fatorCamaraLenta}× · erro ${fmt(d.erroPct, 1)}%</small></span><span>—</span><strong>${fmt(d.gMs2)} m/s²</strong><span>${esc(d.data.slice(0, 10))}</span></div>` })),
  ]
  const recent = items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const rows = recent.map(i => i.row).join('')

  const root = el(`<section>
    <div class="page-head home-head"><div><p class="eyebrow">A tua atividade</p><h1>Bom treino<span class="accent">.</span></h1><p class="muted">Mede a velocidade da barra só com o vídeo do telemóvel.</p></div><button class="btn primary home-primary" id="new"><span>＋</span> Nova análise</button></div>
    ${draft ? `<div class="panel form-panel" id="draftBox"><b>Há uma análise por guardar</b><p class="muted">${esc(LIFTS[draft.dados.exercise as LiftKey].nome)} · ${esc(draft.dados.athleteName)} · ${fmt(draft.dados.massKg, 1)} kg · ${esc(new Date(draft.guardadoEm).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</p>
      <div class="head-actions"><button class="btn primary" id="recover">Recuperar a última análise</button><button class="btn secondary" id="discard">Descartar</button></div></div>` : ''}
    <div class="section-head"><div><p class="eyebrow">Recente</p><h2>As últimas análises</h2></div></div>
    ${recent.length
      ? `<div class="panel table-panel home-recent"><div class="analysis-row table-head"><span>Exercício</span><span>Carga</span><span>VMP / pico</span><span>Data</span></div>${rows}</div>`
      : '<div class="panel form-panel"><b>Ainda não há análises.</b><p class="muted">Carrega em “Nova análise” para medir a tua primeira série.</p></div>'}
    <p class="muted version">Velo v${__APP_VERSION__}</p>
  </section>`)
  q(root, '#new').addEventListener('click', () => { resetFlow(); void navigate('new') })
  if (draft) {
    q(root, '#recover').addEventListener('click', () => { restoreDraft(draft); void navigate('results') })
    q(root, '#discard').addEventListener('click', () => { void clearDraft().then(() => q(root, '#draftBox').remove()) })
  }
  return { el: root }
}
