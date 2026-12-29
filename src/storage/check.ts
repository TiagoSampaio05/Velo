import { LIFTS } from '../analysis/exercises'
import { isDay } from './dates'

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const nums = (o: Record<string, unknown>, ks: string[]) => ks.every(k => typeof o[k] === 'number')
const objs = (v: unknown): v is Record<string, unknown>[] => Array.isArray(v) && v.every(isObj)
const optText = (v: unknown) => v === undefined || typeof v === 'string'
const optDay = (v: unknown) => v === undefined || isDay(v)

/**
 * O que impede a app de mostrar um registo guardado ("tem um exercício…", "está incompleta"), ou null se está bom. É a mesma verificação ao
 * restaurar uma cópia (recusa-se o ficheiro) e ao ler a base (o registo não se mostra): só exige o que os ecrãs usam sem confirmar.
 */
export function recordProblem(store: string, r: unknown): string | null {
  if (!isObj(r)) return 'não é um registo'
  if (store === 'series') {
    if (typeof r.exercicio === 'string' && !Object.hasOwn(LIFTS, r.exercicio)) return `tem um exercício que esta versão da Velo não conhece (“${r.exercicio}”)`
    const t = r.trajetoria
    const ok = typeof r.exercicio === 'string' && typeof r.atletaId === 'string' && typeof r.sessaoId === 'string' && nums(r, ['cargaKg', 'metrosPorPixel', 'fatorCamaraLenta'])
      && objs(r.reps) && r.reps.every(x => nums(x, ['s', 'pk', 'mv', 'mpv', 'pv', 'disp'])) && (r.naoContadas === undefined || objs(r.naoContadas))
      && isObj(t) && [t.t, t.x, t.y, t.confianca].every(a => Array.isArray(a) && a.length === (t.t as unknown[]).length)
      && optText(r.guardadaEm) && optDay(r.dataFilmagem) && (r.verificar === undefined || (Array.isArray(r.verificar) && r.verificar.every(x => typeof x === 'string')))
    return ok ? null : 'está incompleta'
  }
  if (store === 'athletes') return typeof r.nome === 'string' ? null : 'não tem nome'
  if (store === 'weeks') return typeof r.nome === 'string' && /^\d{4}-\d{2}$/.test(String(r.mes)) ? null : 'não tem nome ou mês'
  if (store === 'sessions') return typeof r.data === 'string' ? null : 'não tem data'
  if (store === 'drops') return typeof r.data === 'string' && nums(r, ['gMs2', 'erroPct', 'fatorCamaraLenta']) && isObj(r.trajetoria) && optDay(r.dataFilmagem) ? null : 'está incompleto'
  return null
}
