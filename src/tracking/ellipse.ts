import type { GrayFrame } from './frame'

/** Acima disto (1 − eixo menor ÷ eixo maior) a câmara está demasiado na diagonal e a escala pode estar errada. */
export const FLAT_WARN = 0.1

/**
 * Achatamento do disco: 1 − eixo menor ÷ eixo maior de uma elipse ajustada ao rebordo (0 = círculo perfeito).
 * Em 90 direções a partir do centro procura o rebordo (maior gradiente radial) entre 0,75 e 1,25 do raio; depois ajusta
 * 1/r(θ)² = α + β·cos2θ + γ·sin2θ por mínimos quadrados, que é uma elipse centrada. Devolve null se o contorno é pouco visível
 * (menos de 30 das 90 direções com rebordo claro). Um disco visto a 26° do eixo dá ~10%.
 * Com `back` (o disco do outro lado da barra), ignora as direções em que o rebordo dele cai na faixa de procura: senão apanha-o
 * em vez do rebordo do disco da frente.
 */
export function discFlattening(f: GrayFrame, cx: number, cy: number, r: number, back?: { x: number; y: number; r: number } | null): number | null {
  const { g, w, h } = f
  const at = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y)
    if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) return NaN
    const fx = x - x0, fy = y - y0, i = y0 * w + x0
    return (g[i]! * (1 - fx) + g[i + 1]! * fx) * (1 - fy) + (g[i + w]! * (1 - fx) + g[i + w + 1]! * fx) * fy
  }
  const step = 0.5, n = Math.round((0.5 * r) / step)
  const pts: Array<{ th: number; rad: number; s: number }> = []
  for (let k = 0; k < 90; k++) {
    const th = (k / 90) * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th)
    if (back) {
      // o raio (cx,cy)+t·(c,s) cruza o rebordo do disco de trás em t = p ± √(p² − q), com p = d·(b−c0) e q = |b−c0|² − rb²
      const bx = back.x - cx, by = back.y - cy, pp = c * bx + s * by, disc = pp * pp - (bx * bx + by * by - back.r * back.r)
      if (disc >= 0) { const q = Math.sqrt(disc); if ([pp - q, pp + q].some(t => t > 0.7 * r && t < 1.3 * r)) continue }
    }
    let bs = 0, bi = -1
    const prof: number[] = []
    for (let j = 0; j <= n; j++) prof.push(at(cx + c * (0.75 * r + j * step), cy + s * (0.75 * r + j * step)))
    if (prof.some(Number.isNaN)) continue
    // derivada radial com passo de 2 amostras (1 px) e máximo do módulo
    for (let j = 1; j < n; j++) { const d = Math.abs(prof[j + 1]! - prof[j - 1]!); if (d > bs) { bs = d; bi = j } }
    if (bi < 1 || bi >= n - 1) continue
    // interpolação parabólica do pico
    const a = Math.abs(prof[bi]! - prof[bi - 2 < 0 ? 0 : bi - 2]!), b = bs, c2 = Math.abs(prof[Math.min(n, bi + 2)]! - prof[bi]!)
    const den = a - 2 * b + c2
    const off = den !== 0 ? Math.max(-1, Math.min(1, (0.5 * (a - c2)) / den)) : 0
    pts.push({ th, rad: 0.75 * r + (bi + off) * step, s: bs })
  }
  if (!pts.length) return null
  const sorted = pts.map(p => p.s).sort((x, y) => x - y)
  const med = sorted[sorted.length >> 1]!
  const good = pts.filter(p => p.s >= 0.4 * med && p.s > 2)
  if (good.length < 30) return null
  // mínimos quadrados de 1/rad² = α + β cos2θ + γ sin2θ (equações normais 3×3), com ajuste robusto: o rebordo tem
  // um bordo exterior e relevo que dão, em algumas direções, um raio 10% fora, e esses pontos têm de ficar de fora
  const fit = (ps: typeof good) => {
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], V = [0, 0, 0]
    for (const p of ps) {
      const u = [1, Math.cos(2 * p.th), Math.sin(2 * p.th)], y = 1 / (p.rad * p.rad)
      for (let i = 0; i < 3; i++) { V[i]! += u[i]! * y; for (let j = 0; j < 3; j++) M[i]![j]! += u[i]! * u[j]! }
    }
    return solve(M, V) as [number, number, number] | null
  }
  // semente: os pontos a menos de 5% da mediana dos raios; depois, em duas passagens, todos os pontos a menos de 4% do raio da elipse ajustada
  const rads = good.map(p => p.rad).sort((x, y) => x - y), medR = rads[rads.length >> 1]!
  const seed = good.filter(p => Math.abs(p.rad - medR) < 0.05 * medR)
  let sol = fit(seed.length >= 30 ? seed : good)
  for (let pass = 0; pass < 2 && sol; pass++) {
    const [a0, b0, g0] = sol
    const keep = good.filter(p => { const q = a0 + b0 * Math.cos(2 * p.th) + g0 * Math.sin(2 * p.th); return q > 0 && Math.abs(p.rad - 1 / Math.sqrt(q)) < 0.04 * r })
    if (keep.length < 30) break
    sol = fit(keep)
  }
  if (!sol) return null
  const [al, be, ga] = sol
  const dl = Math.hypot(be, ga)
  const inv_a2 = al - dl, inv_b2 = al + dl // eixo maior A: 1/A² menor
  if (inv_a2 <= 0) return null
  return Math.max(0, 1 - Math.sqrt(inv_a2 / inv_b2))
}

function solve(M: number[][], V: number[]): number[] | null {
  const A = M.map((row, i) => [...row, V[i]!])
  for (let c = 0; c < 3; c++) {
    let p = c
    for (let r = c + 1; r < 3; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r
    if (Math.abs(A[p]![c]!) < 1e-30) return null
    ;[A[c], A[p]] = [A[p]!, A[c]!]
    for (let r = 0; r < 3; r++) if (r !== c) { const k = A[r]![c]! / A[c]![c]!; for (let j = c; j < 4; j++) A[r]![j]! -= k * A[c]![j]! }
  }
  return [0, 1, 2].map(i => A[i]![3]! / A[i]![i]!)
}
