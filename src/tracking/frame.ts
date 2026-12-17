import type { Region } from './ncc'

/** Frame em tons de cinzento. */
export interface GrayFrame { g: Float32Array; w: number; h: number }

/** Recorte com limites (como getImageData só da região de procura). null se vazio. */
export function regionOf(f: GrayFrame, x0: number, y0: number, w: number, h: number): Region | null {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0))
  w = Math.min(f.w - x0, Math.ceil(w)); h = Math.min(f.h - y0, Math.ceil(h))
  if (w <= 0 || h <= 0) return null
  const g = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[j * w + i] = f.g[(y0 + j) * f.w + x0 + i]!
  return { g, w, h, x0, y0 }
}
