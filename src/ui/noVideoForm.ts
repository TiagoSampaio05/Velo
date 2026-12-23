import { LIFTS, type LiftKey } from '../analysis/exercises'
import { findWeek, monthOf, weekNameFor } from '../analysis/testWeeks'
import { addAthlete } from '../storage/athletes'
import { newId } from '../storage/id'
import type { Series } from '../storage/model'
import { checkLoad, dayOfMonth, noVideoSeries } from '../storage/noVideo'
import { db } from './db'
import { el, esc, fieldError, q } from './dom'
import { monthOptions } from './months'
import { openModal } from './overlay'

export interface NoVideoFormOpts {
  /** Resultado a corrigir; ausente = acrescentar um novo. */
  series?: Series
  /** Valores iniciais de um resultado novo. */
  prefill?: { atletaId?: string; exercicio?: LiftKey; mes?: string; semana?: string }
  /** Depois de guardar, com o resultado guardado. */
  onDone: (s: Series) => void
  /** Se existe, aparece "Apagar" (que fecha o formulário e chama isto). */
  onDelete?: (id: string) => void
}

/** Formulário pequeno de um resultado sem vídeo (só carga, numa semana de testes): acrescentar, corrigir e apagar. */
export async function openNoVideoForm(o: NoVideoFormOpts): Promise<void> {
  const repo = await db()
  const [athletes, weeks, all] = await Promise.all([repo.all('athletes'), repo.all('weeks'), repo.all('series')])
  const cur = o.series
  const curWeek = cur?.semanaId ? weeks.find(w => w.id === cur.semanaId) : undefined
  const mes0 = curWeek?.mes ?? o.prefill?.mes ?? monthOf(new Date())
  const name0 = curWeek?.nome ?? o.prefill?.semana ?? weekNameFor(mes0)
  const athlete0 = cur?.atletaId ?? o.prefill?.atletaId ?? athletes[0]?.id ?? '__new__'
  const lift0 = cur?.exercicio ?? o.prefill?.exercicio ?? 'agach'
  const c = el(`<div class="modal-body nv-form"><h2>${cur ? 'Corrigir resultado sem vídeo' : 'Acrescentar resultado sem vídeo'}</h2>
    <p class="muted">Só a carga: conta para a carga máxima e o 1RM real da semana, mas não para o perfil carga–velocidade, o 1RM estimado nem a velocidade mínima.</p>
    <div class="field"><label for="nvAthlete">Atleta</label><div class="select-wrap"><select id="nvAthlete">${athletes.map(a => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('')}<option value="__new__">Novo atleta…</option></select><span>⌄</span></div>
      <input id="nvNewName" class="text-input hidden" type="text" maxlength="60" placeholder="Nome do novo atleta" aria-label="Nome do novo atleta" autocomplete="off"></div>
    <div class="field"><label for="nvLift">Exercício</label><div class="select-wrap"><select id="nvLift">${(Object.keys(LIFTS) as LiftKey[]).map(k => `<option value="${k}">${LIFTS[k].nome}</option>`).join('')}</select><span>⌄</span></div></div>
    <div class="field"><label for="nvMonth">Mês</label><div class="select-wrap"><select id="nvMonth">${monthOptions(mes0)}</select><span>⌄</span></div></div>
    <div class="field"><label for="nvWeek">Semana de testes</label><input id="nvWeek" class="text-input" type="text" list="nvWeekList" maxlength="60" autocomplete="off"><datalist id="nvWeekList">${weeks.map(w => `<option value="${esc(w.nome)}"></option>`).join('')}</datalist></div>
    <div class="field"><label for="nvLoad">Carga (kg)</label><input id="nvLoad" class="text-input" type="text" inputmode="decimal" autocomplete="off"></div>
    <label class="check"><input type="checkbox" id="nvFailed"><span><b>Tentativa falhada</b><small class="muted block">Aparece, mas não conta como carga máxima.</small></span></label>
    <p class="field-error hidden" id="nvErr" role="alert"></p>
    <div class="guide-actions">${cur && o.onDelete ? '<button class="btn danger" id="nvDel" aria-label="Apagar este resultado">Apagar</button>' : ''}<button class="btn secondary" id="nvCancel">Cancelar</button><button class="btn primary" id="nvSave">Guardar</button></div></div>`)
  const f = (id: string) => q<HTMLInputElement>(c, id)
  const sel = (id: string) => q<HTMLSelectElement>(c, id)
  sel('#nvAthlete').value = athlete0; if (sel('#nvAthlete').value !== athlete0) sel('#nvAthlete').value = athletes[0]?.id ?? '__new__'; sel('#nvLift').value = lift0; sel('#nvMonth').value = mes0
  f('#nvWeek').value = name0
  if (cur) f('#nvLoad').value = String(cur.cargaKg).replace('.', ',')
  f('#nvFailed').checked = !!cur?.falhada
  const syncNew = () => q(c, '#nvNewName').classList.toggle('hidden', sel('#nvAthlete').value !== '__new__')
  syncNew(); sel('#nvAthlete').addEventListener('change', syncNew)
  // o nome da semana acompanha o mês enquanto não foi escrito à mão; escolher uma semana que existe traz o mês dela
  let proposed = weekNameFor(mes0)
  sel('#nvMonth').addEventListener('change', () => { if (f('#nvWeek').value === proposed || !f('#nvWeek').value) f('#nvWeek').value = proposed = weekNameFor(sel('#nvMonth').value) })
  f('#nvWeek').addEventListener('input', () => { const w = findWeek(weeks, f('#nvWeek').value); if (w) { if (![...sel('#nvMonth').options].some(op => op.value === w.mes)) sel('#nvMonth').innerHTML = monthOptions(w.mes); sel('#nvMonth').value = w.mes } })
  const err = (m: string) => { const e = q(c, '#nvErr'); e.textContent = m; e.classList.remove('hidden') }
  const close = openModal(c, cur ? 'Corrigir resultado sem vídeo' : 'Acrescentar resultado sem vídeo')
  q(c, '#nvCancel').addEventListener('click', close)
  if (cur && o.onDelete) q(c, '#nvDel').addEventListener('click', () => { close(); o.onDelete!(cur.id) })
  q(c, '#nvSave').addEventListener('click', async () => {
    try {
      let carga: number
      try { carga = checkLoad(Number(f('#nvLoad').value.trim().replace(',', '.'))) } catch (e) { return fieldError(f('#nvLoad'), e instanceof Error ? e.message : String(e)) }
      const wname = f('#nvWeek').value.trim().replace(/\s+/g, ' ')
      if (!wname) return fieldError(f('#nvWeek'), 'Escreve o nome da semana de testes.')
      let atletaId = sel('#nvAthlete').value
      let week = findWeek(weeks, wname)
      // tudo validado antes de escrever, para não deixar um atleta ou uma semana a meio
      if (atletaId === '__new__') { const n = f('#nvNewName').value; if (!n.trim()) return fieldError(f('#nvNewName'), 'Escreve o nome do novo atleta.'); atletaId = (await addAthlete(repo, newId(), n)).id }
      if (!week) { week = { id: newId(), nome: wname, mes: sel('#nvMonth').value }; await repo.put('weeks', week) }
      const lift = sel('#nvLift').value as LiftKey
      const clash = all.some(s => s.id !== cur?.id && s.atletaId === atletaId && s.exercicio === lift && s.semanaId === week!.id && s.cargaKg === carga)
      if (clash) return fieldError(f('#nvLoad'), 'Já existe um resultado com esta carga nesta semana, neste exercício.')
      const next = noVideoSeries({ atletaId, exercicio: lift, semanaId: week.id, mes: week.mes, cargaKg: carga, falhada: f('#nvFailed').checked }, cur?.id)
      const day = dayOfMonth(week.mes)
      if (!(await repo.get('sessions', day))) await repo.put('sessions', { id: day, data: day })
      await repo.put('series', next)
      close(); o.onDone(next)
    } catch (e) { err(e instanceof Error ? e.message : String(e)) }
  })
}
