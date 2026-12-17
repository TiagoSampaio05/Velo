import type { GrayFrame } from '../../src/tracking/manager'

/** Gerador pseudoaleatório determinístico (LCG), valores em [0, 1). */
export function rng(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export interface Opts { w?: number; h?: number; noise?: number; seed?: number; blur?: number; occluded?: boolean; flicker?: number }

/** Fundo texturizado fixo + disco com estrutura assimétrica (para a NCC ter um máximo único). */
export function frame(cx: number, cy: number, o: Opts = {}): GrayFrame {
  const { w = 320, h = 240, noise = 4, seed = 1, blur = 0, occluded = false, flicker = 0 } = o
  const g = new Float32Array(w * h)
  const bg = rng(99), nz = rng(seed + 1000)
  for (let i = 0; i < g.length; i++) g[i] = 50 + bg() * 20
  const draw = (px: number, py: number, wgt: number) => {
    const R = 30
    for (let y = Math.floor(py - R); y <= py + R; y++)
      for (let x = Math.floor(px - R); x <= px + R; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const dx = x - px, dy = y - py, d = Math.hypot(dx, dy)
        if (d > R) continue
        let v = 200
        if (d > 22) v = 120
        if (Math.hypot(dx - 8, dy + 6) < 5) v = 255
        if (Math.hypot(dx + 7, dy - 9) < 3) v = 20
        if (dx > 0 && dy > 10 && d < 20) v = 90
        const i = y * w + x
        g[i] = g[i]! * (1 - wgt) + v * wgt
      }
  }
  if (!occluded) {
    if (blur > 0) {
      const base = new Float32Array(g)
      const acc = new Float32Array(g.length)
      const K = 5
      for (let k = 0; k < K; k++) {
        g.set(base)
        draw(cx, cy + (k / (K - 1) - 0.5) * blur, 1)
        for (let i = 0; i < g.length; i++) acc[i]! += g[i]! / K
      }
      g.set(acc)
    } else draw(cx, cy, 1)
  }
  for (let i = 0; i < g.length; i++) g[i] = g[i]! + (nz() - 0.5) * 2 * noise + flicker * ((i / w) % 40 < 20 ? 1 : -1)
  return { g, w, h }
}
