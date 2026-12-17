import type { GrayFrame } from './manager'

export interface Disc {
  /** Centro (px) e raio (px) refinados por ajuste de círculo. */
  x: number; y: number; r: number
  /** Fração da circunferência (36 setores) com contorno visível, de 0 a 1. Baixa = disco muito tapado. */
  coverage: number
}

export const PLATE_DIAMETER_M = 0.45

/** Metros por píxel a partir do raio do disco (diâmetro por defeito 45 cm). */
export const scaleFromDisc = (rPx: number, diameterM = PLATE_DIAMETER_M) => diameterM / (2 * rPx)

/**
 * Deteta o disco (contorno circular) por transformada de Hough com votos ao longo do gradiente,
 * e refina centro e raio com um ajuste de círculo aos pontos de contorno. Sem DOM.
 * @param rMin raio mínimo e rMax máximo a procurar, em px
 */
export function detectDisc(f: GrayFrame, rMin: number, rMax: number): Disc | null {
  const { g, w, h } = f
  const mag = new Float32Array(w * h), ux = new Float32Array(w * h), uy = new Float32Array(w * h)
  let mx = 0
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const gx = g[i - w + 1]! + 2 * g[i + 1]! + g[i + w + 1]! - g[i - w - 1]! - 2 * g[i - 1]! - g[i + w - 1]!
      const gy = g[i + w - 1]! + 2 * g[i + w]! + g[i + w + 1]! - g[i - w - 1]! - 2 * g[i - w]! - g[i - w + 1]!
      const m = Math.hypot(gx, gy)
      mag[i] = m
      if (m > mx) mx = m
      if (m > 0) { ux[i] = gx / m; uy[i] = gy / m }
    }
  if (mx < 1e-6) return null
  // limiar por percentil (os 8% de gradientes mais fortes): um limiar relativo ao máximo deitava fora o rebordo
  // do disco quando há pormenores de muito contraste (logótipos, miolo).
  const sorted = mag.slice().sort()
  const thr = Math.max(sorted[Math.floor(sorted.length * 0.92)]!, 8)

  // acumulador: posição em células de B px, raio em passos de B px
  const B = 2
  const aw = Math.ceil(w / B), ah = Math.ceil(h / B)
  const r0 = Math.floor(rMin / B), nr = Math.ceil(rMax / B) - r0 + 1
  const acc = new Float32Array(nr * aw * ah)
  const edges: number[] = []
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (mag[i]! < thr) continue
      edges.push(i)
      for (let k = 0; k < nr; k++) {
        const r = (r0 + k) * B
        for (const sgn of [-1, 1]) {
          const cx = Math.round((x + sgn * ux[i]! * r) / B), cy = Math.round((y + sgn * uy[i]! * r) / B)
          if (cx >= 0 && cy >= 0 && cx < aw && cy < ah) acc[(k * ah + cy) * aw + cx]! += 1
        }
      }
    }
  // soma 3×3×3 em torno de cada célula (tolera a quantização), normalizada pelo perímetro (∝ r)
  const cell = (k: number, cx: number, cy: number) => {
    let s = 0
    for (let dk = -1; dk <= 1; dk++) {
      const kk = k + dk
      if (kk < 0 || kk >= nr) continue
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += acc[(kk * ah + cy + dy) * aw + cx + dx]!
    }
    return s / ((r0 + k) * B)
  }
  let best = 0, bk = 0, bx = 0, by = 0
  for (let k = 0; k < nr; k++)
    for (let cy = 1; cy < ah - 1; cy++)
      for (let cx = 1; cx < aw - 1; cx++) {
        const s = cell(k, cx, cy)
        if (s > best) { best = s; bk = k; bx = cx; by = cy }
      }
  // entre círculos concêntricos bem suportados fica o maior: é o rebordo do disco, não o miolo
  for (let k = nr - 1; k > bk; k--) if (cell(k, bx, by) >= 0.35 * best) { bk = k; break }
  if (best === 0) return null

  // refinamento: ajuste algébrico (Kåsa) aos pontos de contorno a ±4 px do círculo candidato
  let cx = bx * B, cy = by * B, r = (r0 + bk) * B
  for (let it = 0; it < 3; it++) {
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0
    for (const i of edges) {
      const x = i % w, y = (i / w) | 0
      const d = Math.hypot(x - cx, y - cy)
      if (Math.abs(d - r) > 4) continue
      const z = x * x + y * y
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sz += z; sxz += x * z; syz += y * z
    }
    if (n < 10) break
    // resolve [sxx sxy sx; sxy syy sy; sx sy n]·[A B C] = [sxz syz sz], com x²+y² = A·x + B·y + C
    const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]]
    const R = [sxz, syz, sz]
    const det = (m: number[][]) =>
      m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) - m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) + m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!)
    const D = det(M)
    if (Math.abs(D) < 1e-9) break
    const col = (c: number) => M.map((row, i) => row.map((v, j) => (j === c ? R[i]! : v)))
    const A = det(col(0)) / D, Bc = det(col(1)) / D, C = det(col(2)) / D
    cx = A / 2; cy = Bc / 2; r = Math.sqrt(Math.max(0, C + cx * cx + cy * cy))
  }
  // cobertura angular: só conta contorno forte e com gradiente radial (o ruído de fundo tem direção aleatória)
  const seen = new Set<number>()
  for (const i of edges) {
    if (mag[i]! < 2 * thr) continue
    const x = i % w, y = (i / w) | 0
    const d = Math.hypot(x - cx, y - cy)
    if (Math.abs(d - r) > 2.5 || Math.abs(ux[i]! * (x - cx) + uy[i]! * (y - cy)) / (d || 1) < 0.9) continue
    seen.add(Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI)) * 36) % 36)
  }
  return { x: cx, y: cy, r, coverage: seen.size / 36 }
}

/** Reduz a imagem a metade (média 2×2). */
function downscale2(f: GrayFrame): GrayFrame {
  const w = f.w >> 1, h = f.h >> 1, g = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 2 * y * f.w + 2 * x
      g[y * w + x] = (f.g[i]! + f.g[i + 1]! + f.g[i + f.w]! + f.g[i + f.w + 1]!) / 4
    }
  return { g, w, h }
}

/**
 * Deteção em duas passagens: grosseira em meia resolução (gama de raios completa) e fina em resolução
 * total só em torno do raio encontrado. Cerca de 4× mais rápida que `detectDisc` direto.
 */
export function findDisc(f: GrayFrame, rMin: number, rMax: number): Disc | null {
  const c = detectDisc(downscale2(f), Math.max(6, Math.floor(rMin / 2)), Math.ceil(rMax / 2))
  if (!c) return null
  const fine = detectDisc(f, c.r * 2 * 0.9, c.r * 2 * 1.1)
  return fine ?? { x: c.x * 2 + 0.5, y: c.y * 2 + 0.5, r: c.r * 2, coverage: c.coverage }
}
