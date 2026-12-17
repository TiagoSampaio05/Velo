import type { GrayFrame } from './frame'

/** Acima disto (1 − eixo menor ÷ eixo maior) a câmara está demasiado na diagonal e a escala pode estar errada. */
export const FLAT_WARN = 0.1

/**
 * Achatamento do disco: 1 − eixo menor ÷ eixo maior de uma elipse ajustada ao rebordo (0 = círculo perfeito).
 * Em 90 direções a partir do centro procura o rebordo (maior gradiente radial) entre 0,75 e 1,25 do raio; depois ajusta
 * 1/r(θ)² = α + β·cos2θ + γ·sin2θ por mínimos quadrados, que é uma elipse centrada. Devolve null se o contorno é pouco visível
 * (menos de 30 das 90 direções com rebordo claro). Um disco visto a 26° do eixo dá ~10%.
 */
export function discFlattening(f: GrayFrame, cx: number, cy: number, r: number): number | null {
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
  // mínimos quadrados de 1/rad² = α + β cos2θ + γ sin2θ (equações normais 3×3)
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], V = [0, 0, 0]
  for (const p of good) {
    const u = [1, Math.cos(2 * p.th), Math.sin(2 * p.th)], y = 1 / (p.rad * p.rad)
    for (let i = 0; i < 3; i++) { V[i]! += u[i]! * y; for (let j = 0; j < 3; j++) M[i]![j]! += u[i]! * u[j]! }
  }
  const sol = solve(M, V)
  if (!sol) return null
  const [al, be, ga] = sol as [number, number, number]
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
