import { edgeField } from './disc'
import type { GrayFrame } from './frame'
import type { StepResult, TrackSample } from './manager'

/**
 * Vista de frente (agachamento, meio agachamento, supino): os discos aparecem de perfil, como retângulos altos e estreitos nas
 * duas pontas da barra. A altura vertical é o diâmetro do disco (45 cm), por isso a escala de cada disco é diâmetro ÷ altura em px.
 * Só se mede o movimento vertical: cada disco é seguido em separado e a barra é a média dos dois.
 *
 * Limites (sem vídeo real de frente, só sintéticos): o modelo do disco é um retângulo (arestas de cima, de baixo e dos lados),
 * não uma elipse; um disco visto quase de lado (círculo) não se deteta sozinho, marca-se à mão com um toque.
 */
export interface Box { x: number; y: number; w: number; h: number; score: number }

interface Maps { w: number; h: number; ih: Int32Array; iv: Int32Array }

/** Imagens integrais das arestas horizontais (gradiente vertical) e verticais (gradiente horizontal). */
function edgeMaps(f: GrayFrame): Maps | null {
  const e = edgeField(f)
  if (!e) return null
  const { w, h } = e
  const W1 = w + 1
  const ih = new Int32Array(W1 * (h + 1)), iv = new Int32Array(W1 * (h + 1))
  const thr = 0.8 * e.thr
  for (let y = 0; y < h; y++) {
    let rh = 0, rv = 0
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (e.mag[i]! >= thr) { if (Math.abs(e.uy[i]!) >= 0.85) rh++; else if (Math.abs(e.ux[i]!) >= 0.85) rv++ }
      ih[(y + 1) * W1 + x + 1] = ih[y * W1 + x + 1]! + rh
      iv[(y + 1) * W1 + x + 1] = iv[y * W1 + x + 1]! + rv
    }
  }
  return { w, h, ih, iv }
}

const sum = (m: Int32Array, w: number, x0: number, y0: number, x1: number, y1: number) => { // [x0,x1) × [y0,y1)
  const W1 = w + 1
  return m[y1 * W1 + x1]! - m[y0 * W1 + x1]! - m[y1 * W1 + x0]! + m[y0 * W1 + x0]!
}

interface Cov { score: number; top: number; bot: number; left: number; right: number }

/** Cobertura das quatro arestas do retângulo (x0, y0, w, h) (canto superior esquerdo); null se sair do frame. */
function coverage(m: Maps, x0: number, y0: number, w: number, h: number, bw = 1): Cov | null {
  if (x0 < bw + 1 || y0 < bw + 1 || x0 + w > m.w - bw - 1 || y0 + h > m.h - bw - 1) return null
  // bw = meia largura da faixa à volta de cada aresta (3 na procura grosseira, que tolera erros de ±3 px; 1 na afinação)
  const top = Math.min(1, sum(m.ih, m.w, x0, y0 - bw, x0 + w, y0 + bw + 1) / (2 * w))
  const bot = Math.min(1, sum(m.ih, m.w, x0, y0 + h - bw, x0 + w, y0 + h + bw + 1) / (2 * w))
  const left = Math.min(1, sum(m.iv, m.w, x0 - bw, y0, x0 + bw + 1, y0 + h) / (2 * h))
  const right = Math.min(1, sum(m.iv, m.w, x0 + w - bw, y0, x0 + w + bw + 1, y0 + h) / (2 * h))
  return { top, bot, left, right, score: 0.4 * Math.min(top, bot) + 0.2 * Math.max(top, bot) + 0.2 * left + 0.2 * right }
}

const WIDTHS = [0.08, 0.12, 0.18, 0.28, 0.4]

/** Gera as caixas candidatas (melhor primeiro, sem sobrepostas). `win` limita os centros. */
function candidates(f: GrayFrame, hMin: number, hMax: number, win?: { x0: number; x1: number; y0: number; y1: number }, keep = 40): Box[] {
  const m = edgeMaps(f)
  if (!m) return []
  const raw: Box[] = []
  const hs: number[] = []
  for (let h = hMin; h <= hMax * 1.001; h *= 1.08) hs.push(Math.round(h))
  for (const h of hs) for (const wf of WIDTHS) {
    const w = Math.max(6, Math.round(wf * h))
    const xa = win ? Math.max(2, Math.floor(win.x0 - w / 2)) : 2, xb = win ? Math.min(m.w - w - 2, Math.ceil(win.x1 - w / 2)) : m.w - w - 2
    const ya = win ? Math.max(2, Math.floor(win.y0 - h / 2)) : 2, yb = win ? Math.min(m.h - h - 2, Math.ceil(win.y1 - h / 2)) : m.h - h - 2
    for (let y = ya; y <= yb; y += 2) for (let x = xa; x <= xb; x += 2) {
      const c = coverage(m, x, y, w, h, 3)
      if (c && c.top >= 0.4 && c.bot >= 0.4 && c.left >= 0.3 && c.right >= 0.3 && c.score >= 0.5) raw.push({ x: x + w / 2, y: y + h / 2, w, h, score: c.score })
    }
  }
  raw.sort((a, b) => b.score - a.score)
  const out: Box[] = []
  for (const b of raw) {
    if (out.some(o => Math.abs(o.x - b.x) < 0.5 * Math.max(o.w, b.w) + 4 && Math.abs(o.y - b.y) < 0.4 * Math.max(o.h, b.h))) continue
    out.push(b)
    if (out.length >= keep) break
  }
  // afinação em resolução total à volta de cada uma (±2 px de posição, ±3 de altura e largura)
  return out.map(b => refine(m, b)).sort((a, b) => b.score - a.score)
}

function refine(m: Maps, b: Box): Box {
  let best = b
  for (let dh = -5; dh <= 5; dh++) for (let dw = -5; dw <= 5; dw++) {
    const w = Math.round(b.w) + dw, h = Math.round(b.h) + dh
    if (w < 4 || h < 8) continue
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x0 = Math.round(b.x - b.w / 2) + dx, y0 = Math.round(b.y - b.h / 2) + dy
      const c = coverage(m, x0, y0, w, h)
      if (c && c.score > best.score) best = { x: x0 + w / 2, y: y0 + h / 2, w, h, score: c.score }
    }
  }
  return best
}

/** Altura mínima de um disco de frente, em fração da altura do vídeo (abaixo disto é uma máquina ao fundo, não um disco). */
export const MIN_H_FRAC = 0.08
/** Distância entre os centros dos dois discos, em alturas de disco: a barra olímpica tem ~1,3 m entre os colares e ~1,9 m entre os discos mais afastados (o disco tem 0,45 m): 2,9 a 4,2, com folga para a perspetiva. */
export const SEP_RANGE = [2.0, 5.0] as const
/** Faixa de alturas a procurar em px (7% a 50% da altura do frame; a grelha de alturas depende do mínimo, por isso o corte de MIN_H_FRAC faz-se nos pares). */
export const frontRange = (f: { h: number }) => [Math.round(f.h * 0.07), Math.round(f.h * 0.5)] as const

/**
 * Os dois discos: dois objetos altos e estreitos, à mesma altura (centros a menos de 0,1 alturas), com alturas parecidas (até 15% de
 * diferença), afastados como os discos de uma barra (2 a 5 alturas entre centros), com alguma coisa entre eles e parecidos (correlação dos recortes ≥ 0,2). Fica o par com mais contorno e semelhança. null se não há par.
 */
export function detectFrontDiscs(f: GrayFrame, hMin: number, hMax: number): { left: Box; right: Box } | null {
  const cs = candidates(f, hMin, hMax)
  // semelhança dos dois: os dois discos da mesma barra parecem-se (o par de arestas do corpo do atleta, que também é alto e estreito, é a imagem espelhada)
  const sim = (a: Box, b: Box) => {
    const w = Math.round(Math.min(a.w, b.w)) + 2 * M, h = Math.round(Math.min(a.h, b.h)) + 2 * M
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const xa = Math.round(a.x - w / 2) + i, ya = Math.round(a.y - h / 2) + j, xb = Math.round(b.x - w / 2) + i, yb = Math.round(b.y - h / 2) + j
      if (xa < 0 || xb < 0 || ya < 0 || yb < 0 || xa >= f.w || xb >= f.w || ya >= f.h || yb >= f.h) return 0
      const p = f.g[ya * f.w + xa]!, q = f.g[yb * f.w + xb]!
      sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q
    }
    const n = w * h, va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n
    return va > 1e-6 && vb > 1e-6 ? (sab - (sa * sb) / n) / Math.sqrt(va * vb) : 0
  }
  /** Entre os dois discos tem de haver alguma coisa (o atleta, a barra): uma zona lisa não é uma barra carregada. */
  const busyBetween = (a: Box, b: Box) => {
    const [l, r] = a.x < b.x ? [a, b] : [b, a]
    const x0 = Math.round(l.x + l.w / 2) + 2, x1 = Math.round(r.x - r.w / 2) - 2, y0 = Math.max(1, Math.round(l.y - l.h / 2)), y1 = Math.min(f.h - 1, Math.round(l.y + l.h / 2))
    let n = 0, e = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { n++; if (Math.abs(f.g[y * f.w + x + 1]! - f.g[y * f.w + x]!) > 12 || Math.abs(f.g[(y + 1) * f.w + x]! - f.g[y * f.w + x]!) > 12) e++ }
    return n > 0 && e / n >= 0.005
  }
  let best: { left: Box; right: Box; s: number } | null = null
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i]!, b = cs[j]!
    const hm = (a.h + b.h) / 2
    if (Math.min(a.h, b.h) < MIN_H_FRAC * f.h) continue
    const sep = Math.abs(a.x - b.x) / hm
    // os dois à mesma altura (±10% do disco), de alturas parecidas e afastados como os discos de uma barra
    if (Math.abs(a.y - b.y) > 0.1 * hm || Math.abs(a.h - b.h) > 0.15 * hm || sep < SEP_RANGE[0] || sep > SEP_RANGE[1] || Math.abs(a.x - b.x) < 2.5 * Math.max(a.w, b.w)) continue
    const c = sim(a, b)
    if (c < 0.2 || !busyBetween(a, b)) continue
    const s = a.score + b.score + c - Math.abs(a.h - b.h) / hm * 0.3
    if (!best || s > best.s) best = a.x < b.x ? { left: a, right: b, s } : { left: b, right: a, s }
  }
  return best && { left: best.left, right: best.right }
}

/** "Não é este": a caixa com mais contorno com o centro perto do toque (a menos de 0,6 alturas máximas). null se não houver. */
export function findFrontBox(f: GrayFrame, tap: { x: number; y: number }, hMin: number, hMax: number): Box | null {
  const r = 0.6 * hMax
  const cs = candidates(f, hMin, hMax, { x0: tap.x - r, x1: tap.x + r, y0: tap.y - r, y1: tap.y + r }, 10)
  return cs.find(b => Math.abs(b.x - tap.x) < 0.7 * Math.max(b.w, 14) + 0.2 * b.h && Math.abs(b.y - tap.y) < 0.6 * b.h) ?? null
}

// ---------------------------------------------------------------- seguimento

/**
 * Meia altura da janela de procura (px): o mínimo de sempre (0,3 alturas, 10 px), ou o que a barra anda num intervalo real entre
 * frames à velocidade máxima esperada `vMax` (com folga de 30% e 4 px), até 0,6 alturas. `dtFile` é o intervalo entre frames no
 * tempo do ficheiro, `slow` o fator de câmara lenta e `s` os metros por px (a calibração). Sem `vMax` fica o mínimo.
 */
export function searchReach(h: number, s: number, dtFile: number, slow: number, vMax: number): number {
  const base = Math.max(10, Math.round(0.3 * h))
  if (!(vMax > 0) || !(dtFile > 0)) return base
  const travel = (vMax * (dtFile / slow)) / s
  return Math.min(Math.round(0.6 * h), Math.max(base, Math.ceil(1.3 * travel + 4)))
}

const M = 3 // margem do modelo à volta da caixa, em px

interface Side {
  tpl: Float32Array; tw: number; th: number
  /** Centro atual e inicial (px) e altura do disco (px). */
  x: number; y: number; y0: number; h: number
  /** Metros por px (diâmetro ÷ altura). */
  s: number
  vy: number; t: number
}

/** NCC (−1 a 1) do modelo com o canto superior esquerdo em (ox, oy); −2 se sair do frame. */
function ncc(f: GrayFrame, s: Side, ox: number, oy: number): number {
  if (ox < 0 || oy < 0 || ox + s.tw > f.w || oy + s.th > f.h) return -2
  let sp = 0, sp2 = 0, spt = 0, k = 0
  for (let j = 0; j < s.th; j++) {
    let o = (oy + j) * f.w + ox
    for (let i = 0; i < s.tw; i++, o++, k++) { const p = f.g[o]!; sp += p; sp2 += p * p; spt += p * s.tpl[k]! }
  }
  const n = s.tw * s.th, v = sp2 - (sp * sp) / n
  return v > 1e-6 ? spt / Math.sqrt(v) : 0
}

const makeSide = (f: GrayFrame, b: Box, diameterM: number): Side | null => {
  const tw = Math.round(b.w) + 2 * M, th = Math.round(b.h) + 2 * M
  const ox = Math.round(b.x - tw / 2), oy = Math.round(b.y - th / 2)
  if (ox < 0 || oy < 0 || ox + tw > f.w || oy + th > f.h) return null
  const tpl = new Float32Array(tw * th)
  let m = 0
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const v = f.g[(oy + j) * f.w + ox + i]!; tpl[j * tw + i] = v; m += v }
  m /= tpl.length
  let n2 = 0
  for (let i = 0; i < tpl.length; i++) { tpl[i]! -= m; n2 += tpl[i]! * tpl[i]! }
  n2 = Math.sqrt(n2) || 1
  for (let i = 0; i < tpl.length; i++) tpl[i]! /= n2
  return { tpl, tw, th, x: b.x, y: b.y, y0: b.y, h: b.h, s: diameterM / b.h, vy: 0, t: 0 }
}

/** Procura o modelo perto de (px, py): vertical ±Sy em passos de 2 e depois ±1, horizontal ±Sx; refina com parábola no vertical. */
function search(f: GrayFrame, s: Side, px: number, py: number, Sy: number, Sx: number, blur = 0): { x: number; y: number; ncc: number; hm?: number } | null {
  const cx = Math.round(px - s.tw / 2), cy = Math.round(py - s.th / 2)
  let best = -2, bx = cx, by = cy
  for (let dy = -Sy; dy <= Sy; dy += 2) for (let dx = -Sx; dx <= Sx; dx++) {
    const v = ncc(f, s, cx + dx, cy + dy)
    if (v > best) { best = v; bx = cx + dx; by = cy + dy }
  }
  if (best < -1) return null
  const cy0 = by, cx0 = bx
  for (let dy = -1; dy <= 1; dy++) { const v = ncc(f, s, cx0, cy0 + dy); if (v > best) { best = v; by = cy0 + dy } }
  const a = ncc(f, s, bx, by - 1), c = ncc(f, s, bx, by + 1)
  const den = a - 2 * best + c
  const off = a > -1 && c > -1 && den < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den)) : 0
  const yc = by + s.th / 2 + off
  const ec = edgeCentre(f, bx + s.tw / 2, yc, s, blur)
  // altura medida pelas arestas só sem arrasto: com arrasto a altura do frame inclui o esticão do obturador e nunca serve
  return { x: bx + s.tw / 2, y: ec ? ec.c : yc, ncc: best, ...(ec && blur === 0 ? { hm: ec.h } : {}) }
}

/**
 * Centro vertical pelas arestas horizontais de cima e de baixo do disco. O NCC de um retângulo alto e estreito quase não distingue
 * posições verticais vizinhas (a janela é uniforme ao longo de 150 px), por isso o vertical vem das arestas: perfil do gradiente
 * vertical (|diferença| média nas colunas do meio), procura de ±8 px à volta do NCC da posição que maximiza aresta de cima + aresta
 * de baixo (a meia altura uma da outra) e, em cada aresta, o centroide do gradiente (sem o ruído de fundo), que é sub-pixel e
 * não tem o enviesamento para posições inteiras da parábola do NCC. null se as arestas forem fracas ou a altura não bater.
 *
 * `blur` = quanto o disco andou neste frame (px): com a barra rápida o obturador deixa o disco esticado na vertical (arrasto). As
 * arestas ficam espalhadas por esse tanto, simétricas à volta da posição do frame: o centro do borrão é o centro do disco. Por isso
 * a janela de cada aresta e a tolerância da altura crescem com `blur`, e a altura do disco NESTE frame nunca serve para a escala (a
 * escala vem só da calibração, com o disco parado: `s.s`).
 */
export function edgeCentre(f: GrayFrame, cx: number, cy: number, s: { tw: number; h: number }, blur = 0): { c: number; h: number } | null {
  const hw = Math.max(2, Math.floor((s.tw - 2 * M) * 0.3))
  const x0 = Math.round(cx) - hw, x1 = Math.round(cx) + hw
  const half = s.h / 2, R = 8
  const lo = Math.floor(cy - half) - R - 6 - Math.ceil(blur), hi = Math.ceil(cy + half) + R + 6 + Math.ceil(blur)
  if (x0 < 0 || x1 >= f.w || lo < 2 || hi + 2 >= f.h) return null
  const G = new Float32Array(hi - lo + 1)
  for (let y = lo; y <= hi; y++) {
    let a = 0, b = 0
    for (let x = x0; x <= x1; x++) { a += f.g[(y + 1) * f.w + x]!; b += f.g[(y - 1) * f.w + x]! }
    G[y - lo] = Math.abs(a - b) / (2 * (x1 - x0 + 1))
  }
  const g = (y: number) => G[Math.round(y) - lo]!
  let bd = 0, bs = -1
  for (let d = -R; d <= R; d++) { const v = g(cy + d - half) + g(cy + d + half); if (v > bs) { bs = v; bd = d } }
  if (bs < 12 / (1 + blur / 6)) return null // o arrasto espalha a aresta: o gradiente é mais fraco
  const hwin = 4 + Math.ceil(blur / 2)
  const edge = (yE: number): number | null => {
    let sw = 0, sy = 0, mx = 0
    for (let y = Math.round(yE) - hwin; y <= Math.round(yE) + hwin; y++) mx = Math.max(mx, g(y))
    for (let y = Math.round(yE) - hwin; y <= Math.round(yE) + hwin; y++) { const w = Math.max(0, g(y) - 0.3 * mx); if (Math.abs(y - yE) <= hwin - 0.5) { sw += w; sy += w * y } }
    return sw > 0 ? sy / sw : null
  }
  const top = edge(cy + bd - half), bot = edge(cy + bd + half)
  if (top === null || bot === null || Math.abs(bot - top - s.h) > 0.08 * s.h + 1.2 * blur) return null
  return { c: (top + bot) / 2, h: bot - top }
}

export interface FrontOptions {
  acceptNcc: number; doubtNcc: number; jumpMax: number; missesBeforeHelp: number
  /** Fator de câmara lenta (tempo real = tempo do ficheiro ÷ slow). Com `vMax`, dá o deslocamento esperado entre frames. */
  slow: number
  /** Velocidade máxima esperada da barra (m/s): a janela de procura cresce com ela e com o intervalo real entre frames (0 = o mínimo de sempre). */
  vMax: number
}
const DEFAULTS: FrontOptions = { acceptNcc: 0.6, doubtNcc: 0.4, jumpMax: 0.35, missesBeforeHelp: 12, slow: 1, vMax: 0 }
/** Velocidade máxima esperada (m/s) da barra de frente nos olímpicos: o puxão passa de 2 m/s e pode chegar perto de 3,5. */
export const FRONT_VMAX_OLY = 3.5

/**
 * Seguidor dos dois discos de frente: modelo (NCC) de cada disco, em torno da previsão no tempo, com o vertical refinado por
 * parábola. A posição da barra é a média das alturas (cada uma na sua escala, em mm; y positivo para baixo, como o resto do
 * seguimento, com x = 0). Se um disco se perde, usa-se o outro mais o desnível medido antes (estado "recuperada", `back`).
 * `tilt` = altura esquerda − direita em mm, relativa ao início.
 */
export class FrontTracker {
  private samples: TrackSample[] = []
  private misses = 0
  private gapZ = 0 // última diferença de altura (mm) esquerda − direita com os dois bem seguidos
  private L: Side
  private R: Side
  private o: FrontOptions
  private constructor(L: Side, R: Side, o: FrontOptions, t: number, cal: NonNullable<TrackSample['cal']>) {
    this.L = L; this.R = R; this.o = o
    L.t = R.t = t
    this.samples.push({ t, x: 0, y: 0, conf: 1, state: 'good', tilt: 0, px: { lx: L.x, ly: L.y, rx: R.x, ry: R.y }, cal })
  }

  static start(f: GrayFrame, l: Box, r: Box, t: number, diameterM: number, opts: Partial<FrontOptions> = {}): FrontTracker | null {
    const a = makeSide(f, l, diameterM), b = makeSide(f, r, diameterM)
    if (!a || !b) return null
    // os dois discos têm 45 cm: alturas medidas que diferem pouco (±2 px de ruído da deteção, 4% a 90 px de altura) são o mesmo
    // disco, e uma escala diferente em cada lado dava inclinação que não existe (1,10 m × 4% = 4 cm). Até 6% usa-se a média nos dois;
    // a partir daí a diferença é real (o atleta não está de frente para a câmara) e cada disco mantém a sua escala.
    if (Math.abs(l.h - r.h) <= 0.06 * ((l.h + r.h) / 2)) a.s = b.s = diameterM / ((l.h + r.h) / 2)
    // alturas de referência medidas como nos frames seguintes (pelas arestas), não pela caixa da deteção: o que conta é a razão
    const hm = (s: Side) => edgeCentre(f, s.x, s.y, s, 0)?.h ?? s.h
    const cal = { yc: f.h / 2, y0l: a.y, y0r: b.y, sl: a.s, sr: b.s, hl0: hm(a), hr0: hm(b) }
    return new FrontTracker(a, b, { ...DEFAULTS, ...opts }, t, cal)
  }

  get last(): TrackSample { return this.samples[this.samples.length - 1]! }
  /** Alturas dos dois discos em px, para a diferença de escala. */
  get heights() { return { l: this.L.h, r: this.R.h } }

  private zOf = (s: Side) => (s.y0 - s.y) * s.s * 1000


  private one(f: GrayFrame, s: Side, predY: number, dtFile: number): { x: number; y: number; ncc: number; hm?: number; state: 'good' | 'doubtful' } | null {
    const Sy = searchReach(s.h, s.s, dtFile, this.o.slow, this.o.vMax), Sx = Math.max(4, Math.round(0.25 * s.tw))
    const py = predY
    const step = Math.abs(s.vy) * dtFile
    const blur = step < 2 ? 0 : step // px que o disco andou neste intervalo: é o arrasto do obturador (abaixo de 2 px não se nota)
    const m = search(f, s, s.x, py, Sy, Sx, blur)
    if (!m) return null
    const dev = Math.abs(m.y - py) / s.h
    if (m.ncc >= this.o.acceptNcc && dev < this.o.jumpMax) return { ...m, state: 'good' }
    if (m.ncc >= this.o.doubtNcc && dev < 0.15) return { ...m, state: 'doubtful' }
    return null
  }

  step(f: GrayFrame, t: number): StepResult {
    const last = this.last
    if (t <= last.t) return { status: 'ok', sample: last }
    const { L, R } = this
    // previsão no tempo: velocidade vertical dos dois últimos pontos aceites (média dos dois discos), sem saltos grandes
    const dtt = t - L.t
    const pL = L.y + L.vy * dtt, pR = R.y + R.vy * dtt
    const a = this.one(f, L, Math.abs(L.vy * dtt) < 1.5 * L.h * 0.3 ? pL : L.y, dtt)
    const b = this.one(f, R, Math.abs(R.vy * dtt) < 1.5 * R.h * 0.3 ? pR : R.y, t - R.t)
    if (!a && !b) {
      this.misses++
      return this.misses >= this.o.missesBeforeHelp ? { status: 'help' } : { status: 'miss' }
    }
    this.misses = 0
    const upd = (s: Side, m: { x: number; y: number }) => { const d = t - s.t; if (d > 0) s.vy = (m.y - s.y) / d; s.x = m.x; s.y = m.y; s.t = t }
    // um disco perdido segue-se pelo outro: posição = a do outro + o desnível medido antes
    if (a) upd(L, a)
    if (b) upd(R, b)
    let zl: number, zr: number
    if (a && b) { zl = this.zOf(L); zr = this.zOf(R); this.gapZ = zl - zr }
    else if (a) { zl = this.zOf(L); zr = zl - this.gapZ; R.y = R.y0 - zr / (R.s * 1000); R.t = t }
    else { zr = this.zOf(R); zl = zr + this.gapZ; L.y = L.y0 - zl / (L.s * 1000); L.t = t }
    const via = !(a && b)
    const state = via ? 'recovered' : a!.state === 'good' && b!.state === 'good' ? 'good' : 'doubtful'
    const conf = via ? Math.min(0.5, (a ?? b)!.ncc) : Math.min(a!.ncc, b!.ncc)
    const hl = a && a.state === 'good' ? a.hm : undefined, hr = b && b.state === 'good' ? b.hm : undefined
    const sample: TrackSample = { t, x: 0, y: -(zl + zr) / 2, conf, state, tilt: zl - zr, px: { lx: L.x, ly: L.y, rx: R.x, ry: R.y }, ...(hl ? { hl } : {}), ...(hr ? { hr } : {}), ...(via ? { back: true as const } : {}) }
    this.samples.push(sample)
    return { status: state === 'good' ? 'ok' : state, sample }
  }

  /** Não há ajuda manual na vista de frente (a análise pára e usa o que já foi medido). */
  resume(_f?: GrayFrame, _x?: number, _y?: number, _t?: number): boolean { return false }
}
