import { solve3 } from '../analysis/linalg'
import { cropFrame, type GrayFrame } from './frame'

export interface Disc {
  /** Centro (px) e raio (px) refinados por ajuste de círculo. */
  x: number; y: number; r: number
  /** Fração da circunferência (36 setores) com contorno visível, de 0 a 1. Baixa = disco muito tapado. */
  coverage: number
  /** O disco do outro lado da barra, se também se vê (centro, raio e a fração do seu arco visível que tem contorno). */
  back?: Disc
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

export function edgeField(f: GrayFrame, thrRef = 0): EdgeField | null {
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
  // `thrRef`: limiar do frame inteiro (seguimento). Num recorte pequeno dominado pelo disco o percentil 92 sobe (~280 contra ~190 no frame
  // todo) e deitava fora o rebordo mole de um vídeo comprimido; o do frame inteiro acompanha o desfoque e a compressão do próprio vídeo.
  const thr = Math.max(thrRef > 0 ? thrRef : sorted[Math.floor(sorted.length * 0.92)]!, 8, 0.12 * sorted[Math.floor(sorted.length * 0.995)]!)
  return { w, h, mag, ux, uy, thr }
}

/** Pixels de contorno forte e radial, por setor (de 36), a `r ± tol` px de (cx, cy). */
function sectorHits(e: EdgeField, cx: number, cy: number, r: number, tol: number, k: number): number[] {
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
  return hits
}
/** Um setor só conta com pixels de contorno em pelo menos 40% do seu arco: com o limiar baixo, um pixel de ruído por setor bastava e a cobertura dava 1. */
const sectorNeed = (r: number) => Math.max(2, Math.round((0.4 * 2 * Math.PI * r) / 36))

/** Setores (de 36) com contorno forte e radial a `r ± tol` px de (cx, cy), de 0 a 1. */
export function sectorCoverage(e: EdgeField, cx: number, cy: number, r: number, tol = 2.5, k = EDGE_K): number {
  const need = sectorNeed(r)
  return sectorHits(e, cx, cy, r, tol, k).filter(n => n >= need).length / 36
}

/**
 * Contorno do círculo `c` só nos setores que ficam fora do disco da frente: onde os dois se sobrepõem o da frente tapa o de
 * trás, por isso só o arco de fora pode ter rebordo. `visible` = setores fora do disco da frente (e dentro da imagem), `hit` = com contorno.
 */
export function outsideCoverage(e: EdgeField, c: { x: number; y: number; r: number }, front: { x: number; y: number; r: number }): { visible: number; hit: number } {
  const hits = sectorHits(e, c.x, c.y, c.r, 2.5, EDGE_K), need = sectorNeed(c.r)
  let visible = 0, hit = 0
  for (let s = 0; s < 36; s++) {
    const a = -Math.PI + ((s + 0.5) * 2 * Math.PI) / 36
    const px = c.x + c.r * Math.cos(a), py = c.y + c.r * Math.sin(a)
    if (px < 2 || py < 2 || px > e.w - 3 || py > e.h - 3 || Math.hypot(px - front.x, py - front.y) <= front.r + 3) continue
    visible++
    if (hits[s]! >= need) hit++
  }
  return { visible, hit }
}

export interface Candidate extends Disc { /** Pontuação de Hough relativa à melhor da imagem (1 = a melhor). */ score: number }

/**
 * Candidatos a disco (contorno circular) por transformada de Hough com votos ao longo do gradiente,
 * cada um refinado por um ajuste de círculo aos pontos de contorno. Sem DOM.
 * @param rMin raio mínimo e rMax máximo a procurar, em px
 * @param near se dado, só aceita centros a menos de `maxDist` px de (x, y) (seguimento: procura só perto da previsão)
 */
export function discCandidates(f: GrayFrame, rMin: number, rMax: number, near?: { x: number; y: number; maxDist: number }, maxCands = 12, opts: { peakMin?: number; perBand?: number; e?: EdgeField } = {}): Candidate[] {
  const e = opts.e ?? edgeField(f)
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
  const peakMin = opts.peakMin ?? (near ? 0.2 : 0.5)
  const raw: Peak[][] = Array.from({ length: nb }, () => [])
  for (let k = 0; k < nr; k++) {
    const bd = bandOf(k)
    if (bandBest[bd]! === 0) continue
    for (let cy = 1; cy < ah - 1; cy++)
      for (let cx = 1; cx < aw - 1; cx++) { const sc = scoreAt(k, cx, cy); if (sc >= peakMin * bandBest[bd]!) raw[bd]!.push({ k, cx, cy, s: sc }) }
  }
  const perBand = opts.perBand ?? (near ? maxCands : 3)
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
 * total só em torno do raio encontrado. Cerca de 4× mais rápida que `detectDisc` direto. Se também se vê o
 * disco do outro lado da barra, vai em `back`.
 */
export function findDisc(f: GrayFrame, rMin: number, rMax: number): Disc | null {
  const cs = discCandidates(downscale2(f), Math.max(6, Math.floor(rMin / 2)), Math.ceil(rMax / 2), undefined, 20)
  const c = pickDisc(cs)
  if (!c) return null
  const front = detectDisc(f, c.r * 2 * 0.9, c.r * 2 * 1.1) ?? { x: c.x * 2 + 0.5, y: c.y * 2 + 0.5, r: c.r * 2, coverage: c.coverage }
  return withBack(f, front)
}

const withBack = (f: GrayFrame, front: Disc): Disc => {
  const back = findBackDisc(f, front)
  return back ? { x: front.x, y: front.y, r: front.r, coverage: front.coverage, back } : { x: front.x, y: front.y, r: front.r, coverage: front.coverage }
}

/**
 * O disco do outro lado da barra, quando também se vê. Com a câmara fora do eixo aparece deslocado e mais pequeno (nos vídeos
 * reais, 55% e 50% do raio da frente; nos sintéticos 90–97%); o da frente tapa-o onde se sobrepõem, por isso só conta o
 * contorno fora do disco da frente. Critérios: raio 40–105% do da frente, centro a menos de 1,8 raios, pelo menos 18 dos
 * 36 setores fora do da frente, 45% deles (e pelo menos 8) com contorno. Mais perto do que 0,12 raios é o mesmo disco.
 * Escolhe-se a maior fração com contorno. `coverage` do resultado é essa fração.
 * Limite: só um frame; o fundo também tem círculos, por isso os critérios são estritos e na dúvida não há par.
 */
export function findBackDisc(f: GrayFrame, front: Disc, e: EdgeField | null = edgeField(f), light = false): Disc | null {
  if (!e) return null
  // `light` (aprender o par durante o seguimento, vezes sem conta): menos candidatos e só centros a menos de 1,8 raios da frente (o critério de baixo); a calibração usa a procura completa
  const cs = discCandidates(f, 0.4 * front.r, 1.05 * front.r, light ? { x: front.x, y: front.y, maxDist: 1.8 * front.r } : undefined, light ? 20 : 60, { peakMin: 0.05, perBand: light ? 4 : 10, e })
  const ok: Disc[] = []
  for (const c of cs) {
    const off = Math.hypot(c.x - front.x, c.y - front.y)
    if (off < 0.12 * front.r || off > 1.8 * front.r) continue
    const { visible, hit } = outsideCoverage(e, c, front)
    if (visible < 18 || hit < 8 || hit < 0.45 * visible) continue
    ok.push({ x: c.x, y: c.y, r: c.r, coverage: hit / visible })
  }
  // um anel interior do mesmo disco (ou o miolo) também passa: fica o círculo maior concêntrico
  const rim = ok.filter(a => !ok.some(b => b.r >= 1.25 * a.r && Math.hypot(a.x - b.x, a.y - b.y) < 0.3 * b.r))
  return rim.reduce<Disc | null>((best, c) => (!best || c.coverage > best.coverage ? c : best), null)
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
  const d = pickDisc(cs)
  return d && withBack(f, d)
}

/**
 * Deslocamento do disco de trás ao da frente (vetor em px, do centro da frente ao centro de trás) e a razão dos raios.
 * Com a barra rígida e a câmara parada é quase constante durante a série.
 */
export interface PairHint { dx: number; dy: number; ratio: number }
export const pairOf = (d: Disc | null): PairHint | null => (d?.back ? { dx: d.back.x - d.x, dy: d.back.y - d.y, ratio: d.back.r / d.r } : null)

export interface Found { front: Disc | null; back: Disc | null }

/**
 * Discos de raio conhecido `r` (±8%) com o centro a menos de `S` px de (px, py): para seguir o disco frame a frame.
 * Só olha para o recorte à volta da previsão, por isso é barato, e o contorno circular não depende da rotação do disco.
 * Com `pair`, procura também o disco de trás (previsão + vetor): um candidato que coincida com a posição dele nunca é o
 * disco da frente, e o de trás só conta pelo arco que fica fora do da frente.
 */
export function trackPair(f: GrayFrame, px: number, py: number, r: number, S: number, pair: PairHint | null = null, thrRef = 0): Found {
  const bx = pair ? pair.dx : 0, by = pair ? pair.dy : 0
  const half = Math.ceil(r * 1.1 + S + 6)
  const reg = cropFrame(f, Math.min(px, px + bx) - half, Math.min(py, py + by) - half, Math.abs(bx) + 2 * half + 1, Math.abs(by) + 2 * half + 1)
  const none: Found = { front: null, back: null }
  if (!reg || reg.frame.w < 2 * r || reg.frame.h < 2 * r) return none
  const e = edgeField(reg.frame, thrRef)
  if (!e) return none
  const near = { x: px - reg.x0, y: py - reg.y0, maxDist: S }
  const bpred = pair ? { x: near.x + bx, y: near.y + by } : null
  const cs = discCandidates(reg.frame, r * 0.92, r * 1.08, near, 6, { e })
  // um candidato em cima da posição do disco de trás (e mais perto dela do que da previsão da frente) não é o da frente
  const isBack = (c: Candidate) => !!bpred && Math.hypot(c.x - bpred.x, c.y - bpred.y) < 0.3 * r && Math.hypot(c.x - bpred.x, c.y - bpred.y) < Math.hypot(c.x - near.x, c.y - near.y)
  const front = pickDisc(cs.filter(c => !isBack(c)), near)
  let back: Disc | null = null
  if (pair && bpred) {
    const rb = pair.ratio * r
    const fe = front ?? { x: near.x, y: near.y, r }
    const bcs = discCandidates(reg.frame, rb * 0.92, rb * 1.08, { x: bpred.x, y: bpred.y, maxDist: 0.4 * r }, 6, { e, peakMin: 0.1 })
    let bestHit = 0
    for (const c of bcs) {
      const { visible, hit } = outsideCoverage(e, c, fe)
      if (visible >= 4 && hit >= 4 && hit >= 0.5 * visible && hit > bestHit) { bestHit = hit; back = { x: c.x, y: c.y, r: c.r, coverage: hit / visible } }
    }
  }
  const full = (d: Disc): Disc => ({ x: d.x + reg.x0, y: d.y + reg.y0, r: d.r, coverage: d.coverage })
  return { front: front && full(front), back: back && full(back) }
}

/** O disco da frente (ver `trackPair`), sem a pista do disco de trás. */
export const trackDisc = (f: GrayFrame, px: number, py: number, r: number, S: number, thrRef = 0): Disc | null => trackPair(f, px, py, r, S, null, thrRef).front
