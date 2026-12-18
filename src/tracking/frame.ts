import type { Region } from './ncc'

/** Frame em tons de cinzento, com (opcionalmente) dois canais de cor (`toChroma`) para as arestas do disco. */
export interface GrayFrame { g: Float32Array; w: number; h: number; c?: [Float32Array, Float32Array] }

/** Recorte de um frame, com os canais de cor. null se vazio. */
export function cropFrame(f: GrayFrame, x0: number, y0: number, w: number, h: number): { frame: GrayFrame; x0: number; y0: number } | null {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0))
  w = Math.min(f.w - x0, Math.ceil(w)); h = Math.min(f.h - y0, Math.ceil(h))
  if (w <= 0 || h <= 0) return null
  const cut = (a: Float32Array) => {
    const o = new Float32Array(w * h)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[j * w + i] = a[(y0 + j) * f.w + x0 + i]!
    return o
  }
  return { frame: { g: cut(f.g), w, h, c: f.c && [cut(f.c[0]), cut(f.c[1])] }, x0, y0 }
}

/** Recorte com limites (como getImageData só da região de procura). null se vazio. */
export function regionOf(f: GrayFrame, x0: number, y0: number, w: number, h: number): Region | null {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0))
  w = Math.min(f.w - x0, Math.ceil(w)); h = Math.min(f.h - y0, Math.ceil(h))
  if (w <= 0 || h <= 0) return null
  const g = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[j * w + i] = f.g[(y0 + j) * f.w + x0 + i]!
  return { g, w, h, x0, y0 }
}
