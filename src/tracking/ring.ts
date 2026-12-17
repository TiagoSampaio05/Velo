import type { GrayFrame } from './frame'
import { norm } from './ncc'

/**
 * Modelo do anel: intensidades ao longo do rebordo do disco (vários ângulos × poucos desvios radiais), não do centro.
 * O rebordo parece-se consigo mesmo quando o disco roda, ao contrário do miolo (faixas, logótipos, autocolantes).
 */
export interface Ring { r: number; t: Float32Array }

const ANGLES = 48
/** Desvios radiais (px) em relação ao raio: um pouco para dentro e para fora do contorno. */
const OFFSETS = [-4, -2, 0, 2]

const sample = (f: GrayFrame, x: number, y: number): number => {
  const x0 = Math.floor(x), y0 = Math.floor(y)
  if (x0 < 0 || y0 < 0 || x0 + 1 >= f.w || y0 + 1 >= f.h) return NaN
  const fx = x - x0, fy = y - y0, i = y0 * f.w + x0
  return f.g[i]! * (1 - fx) * (1 - fy) + f.g[i + 1]! * fx * (1 - fy) + f.g[i + f.w]! * (1 - fx) * fy + f.g[i + f.w + 1]! * fx * fy
}

/** Vetor normalizado do anel de raio r centrado em (x, y); null se o anel sair do frame. */
function ringVector(f: GrayFrame, x: number, y: number, r: number): Float32Array | null {
  const v = new Float32Array(ANGLES * OFFSETS.length)
  let k = 0
  for (let a = 0; a < ANGLES; a++) {
    const c = Math.cos((2 * Math.PI * a) / ANGLES), s = Math.sin((2 * Math.PI * a) / ANGLES)
    for (const o of OFFSETS) {
      const p = sample(f, x + (r + o) * c, y + (r + o) * s)
      if (Number.isNaN(p)) return null
      v[k++] = p
    }
  }
  return norm(v)
}

export const ringAt = (f: GrayFrame, x: number, y: number, r: number): Ring | null => {
  const t = ringVector(f, x, y, r)
  return t && { r, t }
}

/** NCC (−1 a 1) do anel centrado em (x, y); −2 se sair do frame. */
export function ringScore(f: GrayFrame, ring: Ring, x: number, y: number): number {
  const v = ringVector(f, x, y, ring.r)
  if (!v) return -2
  let s = 0
  for (let i = 0; i < v.length; i++) s += v[i]! * ring.t[i]!
  return s
}

/** Procura grosseira (passo 2) até ±S em torno de (cx, cy) e refinamento ±1. */
export function ringSearch(f: GrayFrame, ring: Ring, cx: number, cy: number, S: number): { x: number; y: number; s: number } {
  const X = Math.round(cx), Y = Math.round(cy)
  let best = -2, bx = X, by = Y
  for (let dy = -S; dy <= S; dy += 2)
    for (let dx = -S; dx <= S; dx += 2) {
      const s = ringScore(f, ring, X + dx, Y + dy)
      if (s > best) { best = s; bx = X + dx; by = Y + dy }
    }
  const ax = bx, ay = by
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const s = ringScore(f, ring, ax + dx, ay + dy)
      if (s > best) { best = s; bx = ax + dx; by = ay + dy }
    }
  return { x: bx, y: by, s: best }
}
