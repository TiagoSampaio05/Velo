/** Correlação cruzada normalizada (NCC) sobre imagens em tons de cinzento. Sem DOM. */

/** Recorte de uma imagem: g tem w×h valores, e (x0, y0) é a posição do recorte no frame. */
export interface Region { g: Float32Array; w: number; h: number; x0: number; y0: number }
/** Modelo quadrado de lado 2r+1, com média zero e norma 1. */
export interface Template { r: number; t: Float32Array }
export interface Match { x: number; y: number; ix: number; iy: number; s: number }

/** Subtrai a média e divide pela norma (em lugar). */
export function norm(t: Float32Array): Float32Array {
  let m = 0
  for (let i = 0; i < t.length; i++) m += t[i]!
  m /= t.length
  let s = 0
  for (let i = 0; i < t.length; i++) { t[i]! -= m; s += t[i]! * t[i]! }
  s = Math.sqrt(s) || 1
  for (let i = 0; i < t.length; i++) t[i]! /= s
  return t
}

/** RGBA (ImageData.data) para tons de cinzento. */
export function toGray(rgba: ArrayLike<number>, w: number, h: number): Float32Array {
  const g = new Float32Array(w * h)
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * rgba[j]! + 0.587 * rgba[j + 1]! + 0.114 * rgba[j + 2]!
  return g
}

/** RGBA para dois canais de cor, R−G e B−(R+G)/2: o rebordo de um disco colorido destaca-se aqui mesmo quando o cinzento o esconde. */
export function toChroma(rgba: ArrayLike<number>, w: number, h: number): [Float32Array, Float32Array] {
  const u = new Float32Array(w * h), v = new Float32Array(w * h)
  for (let i = 0, j = 0; i < u.length; i++, j += 4) {
    const r = rgba[j]!, g = rgba[j + 1]!, b = rgba[j + 2]!
    u[i] = r - g; v[i] = b - (r + g) / 2
  }
  return [u, v]
}

/** Pontuação NCC (−1 a 1) do modelo centrado em (x, y); −2 se sair do recorte. */
export function nccScore(reg: Region, tm: Template, x: number, y: number): number {
  const r = tm.r, T = 2 * r + 1, t = tm.t
  const ox = Math.round(x) - r - reg.x0
  const oy = Math.round(y) - r - reg.y0
  if (ox < 0 || oy < 0 || ox + T > reg.w || oy + T > reg.h) return -2
  let sp = 0, sp2 = 0, spt = 0, k = 0
  for (let j = 0; j < T; j++) {
    let o = (oy + j) * reg.w + ox
    for (let i = 0; i < T; i++, o++, k++) {
      const p = reg.g[o]!
      sp += p; sp2 += p * p; spt += p * t[k]!
    }
  }
  const n = T * T
  const v = sp2 - (sp * sp) / n
  return v > 1e-6 ? spt / Math.sqrt(v) : 0
}

/** Procura grosseira (passo 2) até ±S em torno de (cx, cy), refinamento ±2 e interpolação parabólica. */
export function nccSearch(reg: Region, tm: Template, cx: number, cy: number, S: number): Match {
  const X = Math.round(cx), Y = Math.round(cy)
  let best = -2, bx = X, by = Y
  for (let dy = -S; dy <= S; dy += 2)
    for (let dx = -S; dx <= S; dx += 2) {
      const s = nccScore(reg, tm, X + dx, Y + dy)
      if (s > best) { best = s; bx = X + dx; by = Y + dy }
    }
  const ax = bx, ay = by
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const s = nccScore(reg, tm, ax + dx, ay + dy)
      if (s > best) { best = s; bx = ax + dx; by = ay + dy }
    }
  const sub = (l: number, c: number, r: number) => {
    if (l < -1 || r < -1) return 0
    const d = l - 2 * c + r
    return d < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / d)) : 0
  }
  const fx = sub(nccScore(reg, tm, bx - 1, by), best, nccScore(reg, tm, bx + 1, by))
  const fy = sub(nccScore(reg, tm, bx, by - 1), best, nccScore(reg, tm, bx, by + 1))
  return { x: bx + fx, y: by + fy, ix: bx, iy: by, s: best }
}

/** Recorte normalizado de lado 2r+1 centrado em (x, y) inteiros; null se sair do recorte. */
export function patchAt(reg: Region, x: number, y: number, r: number): Float32Array | null {
  const T = 2 * r + 1, ox = x - r - reg.x0, oy = y - r - reg.y0
  if (ox < 0 || oy < 0 || ox + T > reg.w || oy + T > reg.h) return null
  const p = new Float32Array(T * T)
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) p[j * T + i] = reg.g[(oy + j) * reg.w + ox + i]!
  return norm(p)
}
