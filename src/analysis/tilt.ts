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

/**
 * Inclinação (cm) na escala de tempo da trajetória `rt` (tempo real, a partir de 0). As amostras vêm com o tempo do ficheiro: é preciso
 * tirar o início do corte e dividir pelo fator de câmara lenta, como faz `buildTrajectory`, senão a inclinação desalinha da trajetória
 * (com o vídeo cortado no início, ou em câmara lenta).
 */
export function tiltSeries(samples: Array<{ t: number; tilt?: number }>, rt: number[], slow: number): number[] {
  const s0 = samples[0]?.t ?? 0
  return resampleTilt(samples.map(p => ({ ...p, t: (p.t - s0) / slow })), rt)
}
