import type { Series } from '../storage/model'
import { LIFTS, type LiftKey } from './exercises'

/**
 * Aviso quando o mesmo exercício tem séries de lado e de frente (HTML, ou vazio). De frente nos olímpicos é experimental (só validado
 * com sintéticos) e nunca se compara com séries de lado; nos outros exercícios a vista de frente também só foi validada com sintéticos.
 */
export const mixedViewsNote = (list: Array<Pick<Series, 'vista' | 'semVideo'>>, lift: LiftKey): string => {
  const views = new Set(list.filter(s => !s.semVideo).map(s => s.vista))
  if (views.size < 2) return ''
  return `<p class="field-error note view-warn" role="status"><b>Vistas misturadas.</b> ${LIFTS[lift].kind === 'oly'
    ? 'Nos olímpicos a vista de frente é experimental (só testada com vídeos sintéticos) e não se compara com séries de lado: não tires conclusões de uma evolução que passa de uma vista à outra.'
    : 'Há séries de lado e de frente neste exercício. A vista de frente só foi testada com vídeos sintéticos: compara com cuidado.'}</p>`
}
