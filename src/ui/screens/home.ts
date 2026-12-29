import { bestVelocity } from '../../analysis/history'
import { LIFTS, type LiftKey } from '../../analysis/exercises'
import { navigate, type Screen } from '../app'
import { db } from '../db'
import { el, esc, q } from '../dom'
import { fmt } from '../format'
import { clearDraft, loadDraft, restoreDraft } from '../draft'
import { resetFlow } from '../state'
import { dropSortKey, dropWhen, openSaved, sortKey, strangeNote, whenOf } from '../saved'
import { openNoVideoForm } from '../noVideoForm'
import { backupReminder, saveBackup, snoozeBackup } from '../saveBackup'

export async function home(): Promise<Screen> {
  const repo = await db()
  const [series, athletes, sessions, drops, strange] = await Promise.all([repo.all('series'), repo.all('athletes'), repo.all('sessions'), repo.all('drops'), repo.strange()])
  const draft = await loadDraft(), remind = await backupReminder()
  const name = new Map(athletes.map(a => [a.id, a.nome]))
  const date_ = new Map(sessions.map(s => [s.id, s.data]))
  type Item = { date: string; row: string }
  const items: Item[] = [
    ...series.map(s => {
      const ex = LIFTS[s.exercicio]
      const best = s.reps.length ? bestVelocity(s) : null
      const day = date_.get(s.sessaoId) ?? ''
      const date = sortKey(s, day)
      return { date, row: `<div class="analysis-row open-row" data-open="${esc(s.id)}" role="button" tabindex="0"><span><b>${ex.nome}</b><small class="row-sub">${esc(name.get(s.atletaId) ?? '')} · ${s.semVideo ? 'sem vídeo' : `${s.reps.length} rep.`}${s.semanaId ? (s.falhada ? ' · teste falhado' : ' · teste') : ''}${s.verificar?.length ? ' · a verificar' : ''}</small></span><span>${fmt(s.cargaKg, 1)} kg</span><strong>${s.semVideo ? 'sem vídeo' : best === null ? '—' : `${fmt(best)} m/s`}</strong><span>${esc(whenOf(s, day))}</span></div>` }
    }),
    ...drops.map(d => ({ date: dropSortKey(d), row: `<div class="analysis-row"><span><b>Teste de queda</b><small class="row-sub">Câmara lenta ${d.fatorCamaraLenta}× · erro ${fmt(d.erroPct, 1)}%</small></span><span>—</span><strong>${fmt(d.gMs2)} m/s²</strong><span>${esc(dropWhen(d))}</span></div>` })),
  ]
  const recent = items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const rows = recent.map(i => i.row).join('')

  const root = el(`<section>
    <div class="page-head home-head"><div><p class="eyebrow">A tua atividade</p><h1>Bom treino<span class="accent">.</span></h1><p class="muted">Mede a velocidade da barra só com o vídeo do telemóvel.</p></div><button class="btn primary home-primary" id="new"><span>＋</span> Nova análise</button></div>
    ${draft ? `<div class="panel form-panel" id="draftBox"><b>Há uma análise por guardar</b><p class="muted">${esc(LIFTS[draft.dados.exercise as LiftKey].nome)} · ${esc(draft.dados.athleteName)} · ${fmt(draft.dados.massKg, 1)} kg · ${esc(new Date(draft.guardadoEm).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</p>
      <div class="head-actions"><button class="btn primary" id="recover">Recuperar a última análise</button><button class="btn secondary" id="discard">Descartar</button></div></div>` : ''}
    ${remind ? `<div class="panel form-panel" id="bkBox"><b>Guarda uma cópia de segurança</b><p class="muted">${esc(remind)} Os dados só existem neste telemóvel.</p>
      <div class="head-actions"><button class="btn secondary" id="bkSave">Guardar cópia</button><button class="text-btn" id="bkLater">Agora não</button></div>
      <p class="field-error hidden" id="bkErr" role="alert"></p></div>` : ''}
    <p class="muted small-copy hidden" id="bkOk" role="status"></p>
    <div class="section-head"><div><p class="eyebrow">Recente</p><h2>As últimas análises</h2></div></div>
    ${strangeNote(strange)}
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
  if (remind) {
    const btn = q<HTMLButtonElement>(root, '#bkSave'), err = q(root, '#bkErr')
    btn.addEventListener('click', async () => {
      btn.disabled = true; err.classList.add('hidden')
      try {
        const done = await saveBackup()
        if (done) { q(root, '#bkBox').remove(); q(root, '#bkOk').textContent = done; q(root, '#bkOk').classList.remove('hidden') }
      } catch (e) {
        err.textContent = `Não consegui guardar a cópia: ${e instanceof Error ? e.message : e}`; err.classList.remove('hidden')
      } finally { btn.disabled = false }
    })
    q(root, '#bkLater').addEventListener('click', () => { snoozeBackup(); q(root, '#bkBox').remove() })
  }
  const open = (id: string) => {
    const s = series.find(x => x.id === id)
    if (!s) return
    if (s.semVideo) void openNoVideoForm({ series: s, onDone: () => { void navigate('home') } }) // apagar faz-se no Histórico
    else openSaved(s, name.get(s.atletaId) ?? '', date_.get(s.sessaoId) ?? '')
  }
  root.querySelectorAll<HTMLElement>('[data-open]').forEach(r => {
    r.addEventListener('click', () => open(r.dataset.open!))
    r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r.dataset.open!) } })
  })
  return { el: root }
}
