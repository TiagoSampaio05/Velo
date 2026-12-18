import type { Rep } from './lift'

/** Inclinação da barra na vista de frente: altura esquerda − direita. As amostras trazem-na em mm (`tilt`, relativa ao início). */
export function resampleTilt(samples: Array<{ t: number; tilt?: number }>, t: number[]): number[] {
  const pts = samples.filter(s => s.tilt !== undefined)
  if (!pts.length) return t.map(() => 0)
  let k = 0
  return t.map(tt => {
    while (k + 1 < pts.length && pts[k + 1]!.t <= tt) k++
    const a = pts[k]!, b = pts[Math.min(k + 1, pts.length - 1)]!
    const u = b.t > a.t ? Math.min(1, Math.max(0, (tt - a.t) / (b.t - a.t))) : 0
    return (a.tilt! + (b.tilt! - a.tilt!) * u) / 10 // cm
  })
}

/** Inclinação máxima, em módulo (cm), durante a subida `p`. */
export const maxTilt = (tiltCm: number[], p: Pick<Rep, 's' | 'e'>): number => {
  let m = 0
  for (let i = p.s; i <= p.e; i++) m = Math.max(m, Math.abs(tiltCm[i] ?? 0))
  return m
}
