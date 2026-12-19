import type { openRepo } from '../storage/repo'
import { applyImport, parseResultsCsv, planImport, weeksNeedingMonth } from '../storage/noVideo'
import { el, esc, q } from './dom'
import { monthOptions } from './months'
import { confirmDialog, openModal } from './overlay'

type Repo = Awaited<ReturnType<typeof openRepo>>
export interface ImportOutcome { ok: boolean; html: string }

/** Pergunta o mês de cada semana que vem sem mês no ficheiro. null = cancelou. */
const askMonths = (names: string[]): Promise<Record<string, string> | null> => new Promise(res => {
  const c = el(`<div class="modal-body"><h2>Em que mês foi cada semana?</h2><p class="muted">O ficheiro não diz o mês destas semanas.</p>
    ${names.map((n, i) => `<div class="field"><label for="m${i}">${esc(n)}</label><div class="select-wrap"><select id="m${i}">${monthOptions()}</select><span>⌄</span></div></div>`).join('')}
    <div class="guide-actions"><button class="btn secondary" data-no>Cancelar</button><button class="btn primary" data-yes>Continuar</button></div></div>`)
  let out: Record<string, string> | null = null
  const close = openModal(c, 'Mês das semanas', () => res(out))
  q(c, '[data-no]').addEventListener('click', close)
  q(c, '[data-yes]').addEventListener('click', () => { out = Object.fromEntries(names.map((n, i) => [n, q<HTMLSelectElement>(c, `#m${i}`).value])); close() })
})

/**
 * Importa resultados sem vídeo de um CSV (atleta;exercicio;semana;mes;carga_kg;falhada). Mostra o resumo e pede confirmação;
 * com erros em alguma linha não importa nada. Importar o mesmo ficheiro outra vez não duplica.
 */
export async function importResultsCsv(text: string, repo: Repo): Promise<ImportOutcome> {
  const parsed = parseResultsCsv(text)
  if (parsed.errors.length) {
    const shown = parsed.errors.slice(0, 20)
    return { ok: false, html: `<b>Não importei nada: ${parsed.errors.length} ${parsed.errors.length === 1 ? 'erro' : 'erros'} no ficheiro.</b><ul class="del-list">${shown.map(e => `<li>Linha ${e.line}: ${esc(e.msg)}</li>`).join('')}${parsed.errors.length > shown.length ? `<li>… e mais ${parsed.errors.length - shown.length}.</li>` : ''}</ul>Corrige o ficheiro e tenta outra vez.` }
  }
  if (!parsed.rows.length) return { ok: false, html: `Não há resultados para importar${parsed.ignored.length ? ` (${parsed.ignored.length} ignorados: exercícios que a Velo não tem)` : ''}.` }
  const have = { athletes: await repo.all('athletes'), weeks: await repo.all('weeks'), series: await repo.all('series') }
  const need = weeksNeedingMonth(parsed.rows, have.weeks)
  let meses: Record<string, string> = {}
  if (need.length) { const m = await askMonths(need); if (!m) return { ok: false, html: 'Importação cancelada: não importei nada.' }; meses = m }
  const plan = planImport(parsed, have, meses)
  const r = plan.resumo
  const ign = [...new Set(parsed.ignored.map(i => i.exercicio))]
  const body = `<ul class="del-list"><li><b>${r.atletas}</b> ${r.atletas === 1 ? 'atleta' : 'atletas'}${r.atletasNovos ? ` (${r.atletasNovos} ${r.atletasNovos === 1 ? 'novo' : 'novos'})` : ''}</li>
    <li><b>${r.semanas}</b> ${r.semanas === 1 ? 'semana de testes' : 'semanas de testes'}${r.semanasNovas ? ` (${r.semanasNovas} ${r.semanasNovas === 1 ? 'nova' : 'novas'})` : ''}</li>
    <li><b>${r.resultados}</b> ${r.resultados === 1 ? 'resultado' : 'resultados'} sem vídeo${plan.duplicados ? `; ${plan.duplicados} já ${plan.duplicados === 1 ? 'existia' : 'existiam'} e não se repete${plan.duplicados === 1 ? '' : 'm'}` : ''}</li>
    <li><b>${r.ignorados}</b> ${r.ignorados === 1 ? 'ignorado' : 'ignorados'}${ign.length ? ` (${esc(ign.join(', '))}: a Velo ainda não tem)` : ''}</li></ul>
    <p class="muted">Entram na carga máxima, no 1RM real e na evolução. Não entram no perfil carga–velocidade nem no 1RM estimado.</p>`
  if (!r.resultados) return { ok: true, html: `Nada de novo: os ${plan.duplicados} resultados já estavam guardados.` }
  if (!(await confirmDialog('Importar estes resultados?', body, 'Importar'))) return { ok: false, html: 'Importação cancelada: não importei nada.' }
  await applyImport(repo, plan)
  return { ok: true, html: `Importei ${r.resultados} ${r.resultados === 1 ? 'resultado' : 'resultados'} sem vídeo${plan.duplicados ? ` (${plan.duplicados} já existiam)` : ''}${r.atletasNovos ? `, ${r.atletasNovos} ${r.atletasNovos === 1 ? 'atleta novo' : 'atletas novos'}` : ''}. Vê-os no Histórico › Semanas de testes.` }
}
