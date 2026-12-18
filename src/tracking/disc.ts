import { solve3 } from '../analysis/linalg'
import { cropFrame, type GrayFrame } from './frame'

export interface Disc {
  /** Centro (px) e raio (px) refinados por ajuste de círculo. */
  x: number; y: number; r: number
  /** Fração da circunferência (36 setores) com contorno visível, de 0 a 1. Baixa = disco muito tapado. */
  coverage: number
  /** Só em `trackDisc`: há outro círculo parecido, sobreposto ao disco (o disco do outro lado da barra). */
  other?: boolean
}

export const PLATE_DIAMETER_M = 0.45

/** Metros por píxel a partir do raio do disco (diâmetro por defeito 45 cm). */
export const scaleFromDisc = (rPx: number, diameterM = PLATE_DIAMETER_M) => diameterM / (2 * rPx)

/**
 * Múltiplo do limiar de arestas exigido à cobertura. 2 (o valor antigo) rejeitava o rebordo desfocado pelo movimento: num
 * agachamento real a descer a ~1 m/s o arco de cima e o de baixo do disco ficam abaixo disso e 99% dos frames ficavam com
 * confiança baixa. Com 0,8 o rebordo continua a ser o círculo com mais contorno, e os falsos círculos do fundo não ganham.
 */
export const EDGE_K = 0.8

/** Campo de arestas do frame: gradiente (Sobel), direção unitária e limiar. */
export interface EdgeField { w: number; h: number; mag: Float32Array; ux: Float32Array; uy: Float32Array; thr: number }

export function edgeField(f: GrayFrame): EdgeField | null {
  const { w, h } = f
  const chans = f.c ? [f.g, f.c[0], f.c[1]] : [f.g]
  const mag = new Float32Array(w * h), ux = new Float32Array(w * h), uy = new Float32Array(w * h)
  let mx = 0
  // por pixel fica o canal (cinzento ou cor) com o gradiente mais forte: um disco vermelho sobre fundo castanho quase
  // não se vê no cinzento, mas o rebordo é nítido na cor
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      let m = 0, bx = 0, by = 0
      for (const g of chans) {
        const gx = g[i - w + 1]! + 2 * g[i + 1]! + g[i + w + 1]! - g[i - w - 1]! - 2 * g[i - 1]! - g[i + w - 1]!
        const gy = g[i + w - 1]! + 2 * g[i + w]! + g[i + w + 1]! - g[i - w - 1]! - 2 * g[i - w]! - g[i - w + 1]!
        const mm = Math.hypot(gx, gy)
        if (mm > m) { m = mm; bx = gx; by = gy }
      }
      mag[i] = m
      if (m > mx) mx = m
      if (m > 0) { ux[i] = bx / m; uy[i] = by / m }
    }
  if (mx < 1e-6) return null
  // limiar por percentil (os 8% de gradientes mais fortes): um limiar relativo ao máximo deitava fora o rebordo
  // do disco quando há pormenores de muito contraste (logótipos, miolo).
  const sorted = mag.slice().sort()
  // piso relativo ao p99,5 (12%): rampas suaves e coerentes (faixas de luz a piscar, gradientes) passavam o percentil e afogavam
  // os votos do rebordo. Relativo ao p99,5 e não ao máximo, para um logótipo de muito contraste não deitar fora o rebordo.
  const thr = Math.max(sorted[Math.floor(sorted.length * 0.92)]!, 8, 0.12 * sorted[Math.floor(sorted.length * 0.995)]!)
  return { w, h, mag, ux, uy, thr }
}

/**
 * Setores (de 36) com contorno forte e radial a `r ± tol` px de (cx, cy), de 0 a 1. Um setor só conta com pixels de
 * contorno em pelo menos 40% do seu arco: com o limiar baixo, um pixel de ruído por setor bastava e a cobertura dava 1.
 */
export function sectorCoverage(e: EdgeField, cx: number, cy: number, r: number, tol = 2.5, k = EDGE_K): number {
  const { w, h, mag, ux, uy, thr } = e
  const hits = new Array<number>(36).fill(0)
  const x0 = Math.max(1, Math.floor(cx - r - tol)), x1 = Math.min(w - 2, Math.ceil(cx + r + tol))
  const y0 = Math.max(1, Math.floor(cy - r - tol)), y1 = Math.min(h - 2, Math.ceil(cy + r + tol))
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = y * w + x
      if (mag[i]! < k * thr) continue
      const d = Math.hypot(x - cx, y - cy)
      if (Math.abs(d - r) > tol || Math.abs(ux[i]! * (x - cx) + uy[i]! * (y - cy)) / (d || 1) < 0.9) continue
      hits[Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI)) * 36) % 36]!++
    }
  const need = Math.max(2, Math.round((0.4 * 2 * Math.PI * r) / 36))
  return hits.filter(n => n >= need).length / 36
}

export interface Candidate extends Disc { /** Pontuação de Hough relativa à melhor da imagem (1 = a melhor). */ score: number }

/**
 * Candidatos a disco (contorno circular) por transformada de Hough com votos ao longo do gradiente,
 * cada um refinado por um ajuste de círculo aos pontos de contorno. Sem DOM.
 * @param rMin raio mínimo e rMax máximo a procurar, em px
 * @param near se dado, só aceita centros a menos de `maxDist` px de (x, y) (seguimento: procura só perto da previsão)
 */
export function discCandidates(f: GrayFrame, rMin: number, rMax: number, near?: { x: number; y: number; maxDist: number }, maxCands = 12): Candidate[] {
  const e = edgeField(f)
  if (!e) return []
  const { w, h, mag, ux, uy, thr } = e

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
  // Candidatos por banda de raio (razão 1,3): os círculos pequenos do fundo têm mais votos do que o rebordo (mais difícil de ver)
  // e afogavam-no. 1.ª passagem: melhor pontuação de cada banda; 2.ª: picos acima de 50% dela, sem repetir o mesmo círculo.
  const scoreAt = (k: number, cx: number, cy: number) => (near && Math.hypot(cx * B - near.x, cy * B - near.y) > near.maxDist ? 0 : cell(k, cx, cy))
  const nb = Math.max(1, Math.ceil(Math.log(rMax / rMin) / Math.log(1.3)))
  const bandOf = (k: number) => Math.max(0, Math.min(nb - 1, Math.floor(Math.log(Math.max(1, (r0 + k) * B) / rMin) / Math.log(1.3))))
  const bandBest = new Array<number>(nb).fill(0)
  for (let k = 0; k < nr; k++) {
    const bd = bandOf(k)
    for (let cy = 1; cy < ah - 1; cy++)
      for (let cx = 1; cx < aw - 1; cx++) { const sc = scoreAt(k, cx, cy); if (sc > bandBest[bd]!) bandBest[bd] = sc }
  }
  const best = Math.max(...bandBest)
  if (best === 0) return []
  type Peak = { k: number; cx: number; cy: number; s: number }
  // no seguimento (região pequena, raio conhecido) entram também picos fracos: o disco da frente, desfocado, tem menos votos que o de trás
  const peakMin = near ? 0.2 : 0.5
  const raw: Peak[][] = Array.from({ length: nb }, () => [])
  for (let k = 0; k < nr; k++) {
    const bd = bandOf(k)
    if (bandBest[bd]! === 0) continue
    for (let cy = 1; cy < ah - 1; cy++)
      for (let cx = 1; cx < aw - 1; cx++) { const sc = scoreAt(k, cx, cy); if (sc >= peakMin * bandBest[bd]!) raw[bd]!.push({ k, cx, cy, s: sc }) }
  }
  const perBand = near ? maxCands : 3
  const ranked: Array<Peak & { rank: number }> = []
  for (const list of raw) {
    list.sort((p, q) => q.s - p.s)
    const kept: Peak[] = []
    for (const c of list) {
      if (kept.length >= perBand) break
      const r = (r0 + c.k) * B
      if (kept.some(o => Math.abs(o.k - c.k) * B < 0.25 * r && Math.hypot((o.cx - c.cx) * B, (o.cy - c.cy) * B) < 0.5 * r)) continue
      kept.push(c)
      ranked.push({ ...c, rank: kept.length - 1 })
    }
  }
  const kept = ranked.sort((p, q) => p.rank - q.rank || q.s - p.s).slice(0, maxCands)

  // refinamento geométrico (Gauss-Newton sobre cx, cy, r) só com contorno forte e de direção radial: o ruído
  // de fundo e os pormenores internos não puxam o raio (o ajuste algébrico anterior dava +1,4%)
  return kept.map(c => {
    let cx = c.cx * B, cy = c.cy * B, r = (r0 + c.k) * B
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
        const wgt = mag[i]!, er = d - r
        const J = [-px, -py, -1]
        for (let a2 = 0; a2 < 3; a2++) { R[a2]! -= wgt * J[a2]! * er; for (let b2 = 0; b2 < 3; b2++) A[a2]![b2]! += wgt * J[a2]! * J[b2]! }
        n++
      }
      if (n < 10) break
      const dlt = solve3(A, R)
      if (!dlt.every(Number.isFinite)) break
      cx += dlt[0]; cy += dlt[1]; r += dlt[2]
    }
    // cobertura angular: só conta contorno forte e com gradiente radial (o ruído de fundo tem direção aleatória)
    return { x: cx, y: cy, r, coverage: sectorCoverage(e, cx, cy, r), score: c.s / best }
  })
}

/**
 * Deteta o disco. Sem `near`: o círculo com mais rebordo visível (cobertura² × raio), sem um círculo concêntrico maior e
 * forte à volta (o miolo escuro e o rebordo são concêntricos: o disco é o maior). Com `near` (seguimento): entre os círculos
 * com contorno quase tão bom, o mais perto da previsão, que é o disco da frente; o do outro lado da barra aparece deslocado.
 */
export function detectDisc(f: GrayFrame, rMin: number, rMax: number, near?: { x: number; y: number; maxDist: number }): Disc | null {
  return pickDisc(discCandidates(f, rMin, rMax, near, near ? 6 : 20), near)
}

export function pickDisc(cs: Candidate[], near?: { x: number; y: number }): Candidate | null {
  if (!cs.length) return null
  const enclosed = (a: Candidate) => cs.some(b => b !== a && b.r >= 1.25 * a.r && Math.hypot(b.x - a.x, b.y - a.y) < 0.3 * b.r && b.coverage >= 0.6)
  const free = cs.filter(a => !enclosed(a))
  // sem pista de posição, círculos com pouco contorno (ruído de bandas sem disco) não concorrem se houver melhores
  const solid = near ? free : free.filter(a => a.coverage >= 0.6)
  const pool = solid.length ? solid : free.length ? free : cs
  // rebordo visível, com a cobertura ao quadrado: círculos grandes e fracos do fundo (cobertura 0,3) não ganham a um disco nítido
  const arc = (c: Candidate) => c.coverage * c.coverage * c.r
  const best = Math.max(...pool.map(arc))
  if (!near) return pool.find(c => arc(c) === best)!
  // seguimento: custo = afastamento à previsão (em raios) + falta de contorno. O disco da frente, mesmo desfocado, fica mais
  // perto da previsão do que o do outro lado (deslocado), que tem o rebordo mais nítido.
  const cost = (c: Candidate) => Math.hypot(c.x - near.x, c.y - near.y) / c.r + 0.3 * (1 - c.coverage)
  const ok = pool.filter(c => c.coverage >= 0.3)
  return (ok.length ? ok : pool).reduce((m, c) => (cost(c) < cost(m) ? c : m))
}

/** Reduz a imagem a metade (média 2×2), com os canais de cor. */
function downscale2(f: GrayFrame): GrayFrame {
  const w = f.w >> 1, h = f.h >> 1
  const half = (a: Float32Array) => {
    const o = new Float32Array(w * h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 2 * y * f.w + 2 * x
        o[y * w + x] = (a[i]! + a[i + 1]! + a[i + f.w]! + a[i + f.w + 1]!) / 4
      }
    return o
  }
  return { g: half(f.g), w, h, c: f.c && [half(f.c[0]), half(f.c[1])] }
}

/**
 * Deteção em duas passagens: grosseira em meia resolução (gama de raios completa) e fina em resolução
 * total só em torno do raio encontrado. Cerca de 4× mais rápida que `detectDisc` direto.
 */
export function findDisc(f: GrayFrame, rMin: number, rMax: number): Disc | null {
  const cs = discCandidates(downscale2(f), Math.max(6, Math.floor(rMin / 2)), Math.ceil(rMax / 2), undefined, 20)
  const c = pickDisc(cs)
  if (!c) return null
  const fine = detectDisc(f, c.r * 2 * 0.9, c.r * 2 * 1.1)
  return fine ?? { x: c.x * 2 + 0.5, y: c.y * 2 + 0.5, r: c.r * 2, coverage: c.coverage }
}

/**
 * O disco de outro lado da barra: um círculo com 60–115% do raio do da frente, sobreposto a ele (com a câmara
 * perpendicular fica escondido atrás), deslocado pelo menos 0,3 raios (menos é o mesmo disco, ajustado duas vezes) e com contorno visível.
 */
export function otherDisc(cs: Candidate[], front: Disc): Candidate | null {
  return cs.find(c => {
    const d = Math.hypot(c.x - front.x, c.y - front.y)
    return c.r >= 0.6 * front.r && c.r <= 1.15 * front.r && d >= 0.3 * front.r && d < Math.min(1.8 * front.r, front.r + c.r) && c.coverage >= 0.4
  }) ?? null
}

/**
 * Disco indicado pelo utilizador no frame: com `through`, o círculo mais forte cujo rebordo passa por esse ponto; com `center`,
 * o mais forte com o centro perto desse ponto (se tocou no miolo e o disco é o círculo maior à volta, é esse que fica).
 */
export function findDiscHinted(f: GrayFrame, rMin: number, rMax: number, hint: { through?: { x: number; y: number }; center?: { x: number; y: number; maxDist: number } }): Disc | null {
  const cs = discCandidates(f, rMin, rMax, hint.center, 30).filter(c => {
    if (c.coverage < 0.4) return false
    const t = hint.through
    return !t || Math.abs(Math.hypot(t.x - c.x, t.y - c.y) - c.r) <= Math.max(6, 0.12 * c.r)
  })
  return pickDisc(cs)
}

/**
 * Disco de raio conhecido `r` (±8%) com o centro a menos de `S` px de (px, py): para seguir o disco frame a frame.
 * Só olha para o recorte à volta da previsão, por isso é barato, e o contorno circular não depende da rotação do disco.
 */
export function trackDisc(f: GrayFrame, px: number, py: number, r: number, S: number): Disc | null {
  const half = Math.ceil(r * 1.1 + S + 6)
  const reg = cropFrame(f, px - half, py - half, 2 * half + 1, 2 * half + 1)
  if (!reg || reg.frame.w < 2 * r || reg.frame.h < 2 * r) return null
  const near = { x: px - reg.x0, y: py - reg.y0, maxDist: S }
  const cs = discCandidates(reg.frame, r * 0.92, r * 1.08, near, 6)
  const d = pickDisc(cs, near)
  return d && { x: d.x + reg.x0, y: d.y + reg.y0, r: d.r, coverage: d.coverage, other: !!otherDisc(cs, d) }
}
