import type { Series, TestWeek } from '../storage/model'
import { LIFTS } from './exercises'
import { bestByLoad, bestVelocity, type LoadPoint } from './history'
import { loadVelocityProfile, oneRMMargin, type Fit } from './profiles'

/**
 * Semanas de testes (uso principal do histórico): por atleta e exercício, a repetição máxima de cada semana e como evolui.
 * - As semanas são de 1RM real: o 1RM real é a carga mais alta conseguida (a última tentativa conseguida da subida de cargas) e a
 *   velocidade dessa repetição. Não há data/hora por série, por isso "última conseguida" = a de carga mais alta válida.
 * - Repetição máxima da semana = a melhor repetição (VMP; pico nos olímpicos) da série com a carga mais alta conseguida.
 *   Tentativas falhadas (marcadas, ou sem nenhuma repetição contada) aparecem, mas nunca contam como máximo.
 * - 1RM estimado da semana = reta carga–velocidade das séries válidas *abaixo* da carga máxima (a subida de cargas), levada até à
 *   velocidade mínima. Precisa de 3 cargas diferentes. Só existe nos exercícios com velocidade mínima (agachamento, meio agachamento e supino).
 * - Velocidade mínima usada: a pessoal (média da velocidade da repetição máxima das semanas *anteriores* com máximo) se existir,
 *   senão a de referência do exercício. Usar só as anteriores evita que o 1RM do mês dependa da própria repetição que se quer comparar.
 */
export type Attempt = { seriesId: string; load: number; v: number | null; falhada: boolean; verificar: boolean; semVideo: boolean }
/** Repetição máxima da semana. Sem vídeo (a carga mais alta foi registada à mão), `v` e `repIndex` são null: só há a carga. */
export interface MaxRep { load: number; v: number | null; seriesId: string; repIndex: number | null }
export interface WeekResult {
  week: TestWeek
  attempts: Attempt[]
  max: MaxRep | null
  /** Pontos (carga, melhor velocidade) da subida de cargas usados no 1RM estimado. */
  warmups: LoadPoint[]
  oneRMEstimado: number | null
  /** Margem do 1RM estimado, em kg (ver `oneRMMargin`); null sem estimativa. Para mostrar, `oneRMText`. */
  margem: number | null
  /** Reta carga–velocidade das séries abaixo do 1RM (só se há 3 cargas). */
  perfil: Fit | null
  /** 1RM estimado − 1RM real: em kg e em % do real (positivo = a estimativa passa o real). Só com as duas coisas. */
  diff: { kg: number; pct: number } | null
  /** Velocidade mínima usada e de onde veio; `semanas` = quantas semanas anteriores deram a pessoal. */
  mvt: { valor: number; origem: 'pessoal' | 'referencia'; semanas: number } | null
  /** A repetição máxima desta semana, se pode servir de velocidade mínima pessoal (null se rápida demais: ver `MVT_MAX_V`). */
  mvtMax: MaxRep | null
}

/**
 * Velocidade acima da qual a repetição máxima não pode ser um 1RM real (VMP em m/s): não entra na velocidade mínima pessoal.
 * Limites de 2026-12-18 (agachamento e meio agachamento 0,45, supino 0,35), palpites da revisão da interface: a mínima de
 * referência é 0,31 / 0,33 / 0,17, por isso 0,52 m/s num agachamento é uma carga que ainda sobrava.
 */
export const MVT_MAX_V: Partial<Record<Series['exercicio'], number>> = { agach: 0.45, meioAgach: 0.45, supino: 0.35 }
export const tooFastForMvt = (ex: Series['exercicio'], v: number): boolean => v > (MVT_MAX_V[ex] ?? Infinity)

/** Tentativa conseguida: não falhada e com repetições, ou um resultado sem vídeo (só carga). */
const isValid = (s: Pick<Series, 'falhada' | 'reps' | 'semVideo'>) => !s.falhada && (s.reps.length > 0 || !!s.semVideo)
/** Com repetições medidas: só estas entram no perfil carga–velocidade e na velocidade da repetição máxima. */
const hasReps = (s: Pick<Series, 'reps' | 'semVideo'>) => !s.semVideo && s.reps.length > 0
const metric = (s: Pick<Series, 'exercicio'>) => (r: Series['reps'][number]) => (LIFTS[s.exercicio].kind === 'oly' ? r.pv : r.mpv)

/** Melhor repetição de uma série, com o índice. */
function bestRep(s: Series): { v: number; i: number } {
  const m = metric(s)
  let best = { v: -Infinity, i: 0 }
  s.reps.forEach((r, i) => { if (m(r) > best.v) best = { v: m(r), i } })
  return best
}

/** Velocidade mínima pessoal: média da velocidade das repetições máximas dadas; null sem nenhuma. */
export const personalMvt = (maxes: Array<MaxRep | null>): { valor: number; semanas: number } | null => {
  const v = maxes.flatMap(m => (m && m.v !== null ? [m.v] : []))
  return v.length ? { valor: v.reduce((a, b) => a + b, 0) / v.length, semanas: v.length } : null
}

/** Resultados por semana (por ordem de mês) de UM atleta e UM exercício. `series` pode trazer outras; filtra-se aqui. */
export function weekResults(series: Series[], weeks: TestWeek[], atletaId: string, exercicio: Series['exercicio']): WeekResult[] {
  const ref = LIFTS[exercicio].mvt
  const mine = series.filter(s => s.atletaId === atletaId && s.exercicio === exercicio && s.semanaId)
  const out: WeekResult[] = []
  const ordered = [...weeks].sort((a, b) => a.mes.localeCompare(b.mes) || a.nome.localeCompare(b.nome, 'pt'))
  for (const week of ordered) {
    const ss = mine.filter(s => s.semanaId === week.id)
    if (!ss.length) continue
    const attempts: Attempt[] = ss.map(s => ({ seriesId: s.id, load: s.cargaKg, v: hasReps(s) ? bestVelocity(s) : null, falhada: !isValid(s), verificar: !!s.verificar?.length, semVideo: !!s.semVideo }))
      .sort((a, b) => a.load - b.load)
    const valid = ss.filter(isValid)
    let max: MaxRep | null = null
    if (valid.length) {
      const top = Math.max(...valid.map(s => s.cargaKg))
      // à carga máxima, uma série com vídeo dá a velocidade da repetição máxima; só com resultados sem vídeo fica só a carga
      const atTop = valid.filter(s => s.cargaKg === top)
      const timed = atTop.filter(hasReps).map(s => ({ s, b: bestRep(s) })).sort((a, b) => b.b.v - a.b.v)[0]
      max = timed ? { load: top, v: timed.b.v, seriesId: timed.s.id, repIndex: timed.b.i } : { load: top, v: null, seriesId: atTop[0]!.id, repIndex: null }
    }
    const warmups = bestByLoad(valid.filter(s => hasReps(s) && (!max || s.cargaKg < max.load)))
    const mvtMax = max && max.v !== null && !tooFastForMvt(exercicio, max.v) ? max : null
    const pers = personalMvt(out.map(r => r.mvtMax))
    const mvt = ref === undefined ? null : pers ? { valor: pers.valor, origem: 'pessoal' as const, semanas: pers.semanas } : { valor: ref, origem: 'referencia' as const, semanas: 0 }
    const prof = mvt ? loadVelocityProfile(warmups.map(p => p.load), warmups.map(p => p.v), mvt.valor) : null
    const est = prof?.oneRM ?? null
    out.push({ week, attempts, max, warmups, oneRMEstimado: est, margem: prof && est !== null ? oneRMMargin(warmups.map(p => p.load), warmups.map(p => p.v), prof, est) : null, perfil: prof ? { a: prof.a, b: prof.b, r2: prof.r2 } : null,
      diff: est !== null && max ? { kg: est - max.load, pct: (100 * (est - max.load)) / max.load } : null, mvt, mvtMax })
  }
  return out
}

/** Margem acima da qual a estimativa é pouco fiável, e a partir da qual o número já não diz nada e não se mostra (fração do estimado). */
const WEAK = 0.1, USELESS = 0.5

/** 1RM estimado como se mostra: "88 kg ± 6", se é pouco fiável e o que fazer. `text` null = não há número que valha a pena mostrar. null sem estimativa. */
export function oneRMText(r: Pick<WeekResult, 'oneRMEstimado' | 'margem' | 'warmups' | 'max'>): { text: string | null; weak: boolean; advice: string } | null {
  const est = r.oneRMEstimado, m = r.margem
  if (est === null || m === null) return null
  const rel = est > 0 ? m / est : Infinity // NaN também não passa nas comparações de baixo
  if (rel <= WEAK) return { text: `${Math.round(est)} kg ± ${Math.round(m)}`, weak: false, advice: '' }
  const light = r.max !== null && r.warmups[0]!.load <= 0.55 * r.max.load
  return { text: rel < USELESS ? `${Math.round(est)} kg ± ${Math.round(m)}` : null, weak: true,
    advice: light ? 'Junta mais cargas entre a mais leve e a máxima, sempre com a máxima intenção.' : 'Junta uma série mais leve, por volta de 50% do máximo.' }
}

export interface ReferenceRow {
  load: number
  /** Melhor velocidade a esta carga em cada semana (null = não houve), na ordem das semanas. */
  v: Array<number | null>
  /** Diferença entre a última e a primeira semana em que houve esta carga: m/s e % da primeira. */
  diff: number
  diffPct: number
}

/** Cargas de referência: as que aparecem (em séries válidas) em 2 ou mais semanas, com a velocidade em cada uma e a diferença. `series` são só as do atleta e exercício dos `results`. */
export function referenceLoads(series: Series[], results: WeekResult[]): ReferenceRow[] {
  const byWeek = results.map(r => new Map(bestByLoad(series.filter(s => s.semanaId === r.week.id && isValid(s) && hasReps(s))).map(p => [p.load, p.v])))
  const loads = [...new Set(byWeek.flatMap(m => [...m.keys()]))].sort((a, b) => a - b)
  const rows: ReferenceRow[] = []
  for (const load of loads) {
    const v = byWeek.map(m => m.get(load) ?? null)
    const have = v.filter((x): x is number => x !== null)
    if (have.length < 2) continue
    const first = have[0]!, last = have[have.length - 1]!
    rows.push({ load, v, diff: last - first, diffPct: (100 * (last - first)) / first })
  }
  return rows
}

/** Mês (AAAA-MM) de uma data ISO ou de um Date, em hora local. */
export const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/** Nome proposto para a semana de testes de um mês, por exemplo "Testes · dezembro 2026". */
export function weekNameFor(mes: string): string {
  const [y, m] = mes.split('-').map(Number) as [number, number]
  return `Testes · ${new Date(y, m - 1, 1).toLocaleString('pt-PT', { month: 'long' })} ${y}`
}

/** A semana com este nome (sem distinguir maiúsculas nem espaços a mais), se já existe. */
export const findWeek = (weeks: TestWeek[], nome: string): TestWeek | undefined => {
  const norm = (x: string) => x.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt')
  return weeks.find(w => norm(w.nome) === norm(nome))
}

/** Evolução da diferença estimado − real: para cada semana com diferença, a variação (em pontos percentuais) face à semana anterior com diferença. */
export function diffTrend(results: WeekResult[]): Array<number | null> {
  let prev: number | null = null
  return results.map(r => {
    if (!r.diff) return null
    const d = prev === null ? null : r.diff.pct - prev
    prev = r.diff.pct
    return d
  })
}
