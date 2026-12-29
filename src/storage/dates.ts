import { monthOf } from '../analysis/testWeeks'

/** Dia (AAAA-MM-DD) em hora local. Não usar toISOString(): é UTC, e no horário de verão a primeira hora do dia dava o dia anterior. */
export const localDay = (d = new Date()): string => `${monthOf(d)}-${String(d.getDate()).padStart(2, '0')}`

/** Um dia que existe mesmo, no formato AAAA-MM-DD. */
export const isDay = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number) as [number, number, number]
  return y >= 1900 && localDay(new Date(y, m - 1, d)) === v
}

/** O que está mal numa data de filmagem escrita pelo utilizador, ou null. */
export const filmDateProblem = (v: string, now = new Date()): string | null =>
  !isDay(v) ? 'Escolhe a data da filmagem.' : v > localDay(now) ? 'A data da filmagem não pode ser no futuro.' : null
