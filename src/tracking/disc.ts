import { solve3 } from '../analysis/linalg'
import { regionOf, type GrayFrame } from './frame'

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
 * @param near se dado, só aceita centros a menos de `maxDist` px de (x, y) (seguimento: procura só perto da previsão)
 */
export function detectDisc(f: GrayFrame, rMin: number, rMax: number, near?: { x: number; y: number; maxDist: number }): Disc | null {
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
  // piso relativo ao p99,5 (12%): rampas suaves e coerentes (faixas de luz a piscar, gradientes) passavam o percentil e afogavam
  // os votos do rebordo. Relativo ao p99,5 e não ao máximo, para um logótipo de muito contraste não deitar fora o rebordo.
  const thr = Math.max(sorted[Math.floor(sorted.length * 0.92)]!, 8, 0.12 * sorted[Math.floor(sorted.length * 0.995)]!)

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
        if (near && Math.hypot(cx * B - near.x, cy * B - near.y) > near.maxDist) continue
        const s = cell(k, cx, cy)
        if (s > best) { best = s; bk = k; bx = cx; by = cy }
      }
  // entre círculos concêntricos bem suportados fica o maior: é o rebordo do disco, não o miolo
  for (let k = nr - 1; k > bk; k--) if (cell(k, bx, by) >= 0.35 * best) { bk = k; break }
  if (best === 0) return null

  // refinamento geométrico (Gauss-Newton sobre cx, cy, r) só com contorno forte e de direção radial: o ruído
  // de fundo e os pormenores internos não puxam o raio (o ajuste algébrico anterior dava +1,4%)
  let cx = bx * B, cy = by * B, r = (r0 + bk) * B
  for (let it = 0; it < 6; it++) {
    const band = it < 2 ? 5 : 2.5
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [0, 0, 0]
    let n = 0
    for (const i of edges) {
      const x = i % w, y = (i / w) | 0
      const d = Math.hypot(x - cx, y - cy)
      if (d < 1 || Math.abs(d - r) > band) continue
      const px = (x - cx) / d, py = (y - cy) / d
      if (Math.abs(ux[i]! * px + uy[i]! * py) < 0.85) continue
      const wgt = mag[i]!, e = d - r
      const J = [-px, -py, -1]
      for (let a2 = 0; a2 < 3; a2++) { R[a2]! -= wgt * J[a2]! * e; for (let b2 = 0; b2 < 3; b2++) A[a2]![b2]! += wgt * J[a2]! * J[b2]! }
      n++
    }
    if (n < 10) break
    const dlt = solve3(A, R)
    if (!dlt.every(Number.isFinite)) break
    cx += dlt[0]; cy += dlt[1]; r += dlt[2]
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

/**
 * Disco de raio conhecido `r` (±8%) com o centro a menos de `S` px de (px, py): para seguir o disco frame a frame.
 * Só olha para o recorte à volta da previsão, por isso é barato, e o contorno circular não depende da rotação do disco.
 */
export function trackDisc(f: GrayFrame, px: number, py: number, r: number, S: number): Disc | null {
  const half = Math.ceil(r * 1.1 + S + 6)
  const reg = regionOf(f, px - half, py - half, 2 * half + 1, 2 * half + 1)
  if (!reg || reg.w < 2 * r || reg.h < 2 * r) return null
  const d = detectDisc({ g: reg.g, w: reg.w, h: reg.h }, r * 0.92, r * 1.08, { x: px - reg.x0, y: py - reg.y0, maxDist: S })
  return d && { ...d, x: d.x + reg.x0, y: d.y + reg.y0 }
}
