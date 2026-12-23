import type { Series } from '../storage/model'
import { LIFTS } from './exercises'
import { linfit, type Fit } from './profiles'

/** Melhor velocidade de uma série: VMP nos exercícios de força, pico nos olímpicos (a métrica principal de cada um). */
export const bestVelocity = (s: Pick<Series, 'exercicio' | 'reps'>): number =>
  s.reps.length ? Math.max(...s.reps.map(r => (LIFTS[s.exercicio].kind === 'oly' ? r.pv : r.mpv))) : NaN

export interface LoadPoint { load: number; v: number }

/** Melhor velocidade por carga (kg, arredondada a 0,1) entre as séries dadas. Ordenado por carga crescente. */
export function bestByLoad(series: Array<Pick<Series, 'cargaKg' | 'exercicio' | 'reps'>>): LoadPoint[] {
  const best = new Map<number, number>()
  for (const s of series) {
    if (!s.reps.length) continue
    const load = Math.round(s.cargaKg * 10) / 10
    best.set(load, Math.max(best.get(load) ?? -Infinity, bestVelocity(s)))
  }
  return [...best].map(([load, v]) => ({ load, v })).sort((a, b) => a.load - b.load)
}

/** Reta velocidade = a + b·carga com R². null com menos de 2 cargas diferentes (uma reta não diz nada). */
export function loadVelocityFit(points: LoadPoint[]): Fit | null {
  return points.length < 2 ? null : linfit(points.map(p => p.load), points.map(p => p.v))
}

/** Quantas vezes uma carga maior deu uma velocidade maior do que a carga imediatamente abaixo (0 = desce sempre, como esperado). */
export const inversions = (points: LoadPoint[]): number => points.reduce((n, p, i) => n + (i > 0 && p.v > points[i - 1]!.v ? 1 : 0), 0)

/** Resumo do Treino: melhor velocidade (só valores medidos) e carga máxima (sem as tentativas falhadas); null se não há nenhuma. */
export function trainingBests(series: Array<Pick<Series, 'cargaKg' | 'exercicio' | 'reps' | 'falhada'>>): { velocity: number | null; load: number | null } {
  const v = series.map(bestVelocity).filter(Number.isFinite), l = series.filter(s => !s.falhada).map(s => s.cargaKg)
  return { velocity: v.length ? Math.max(...v) : null, load: l.length ? Math.max(...l) : null }
}
