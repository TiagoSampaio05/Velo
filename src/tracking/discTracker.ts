import { edgeField, trackDisc, trackPair, type Disc, type PairHint } from './disc'
import { backNear, stablePair, type PairObs } from './pair'
import type { GrayFrame } from './frame'
import type { SampleState, StepResult, TrackSample } from './manager'
import { ringAt, ringSearch, type Ring } from './ring'

export interface DiscTrackerOptions {
  /** Cobertura mínima do contorno (0 a 1) para aceitar o círculo como medida. */
  minCoverage: number
  /** Cobertura mínima de um círculo que bate com a previsão (salto até `jumpOk`). */
  minCoverageOnPred: number
  /** Confiança a partir da qual um frame é aceite sem reservas ('good'). */
  acceptConf: number
  /** Salto à previsão (em raios do disco) que ainda é plausível: confiança total até aqui. */
  jumpOk: number
  /** Salto à previsão (em raios) a partir do qual a posição é fisicamente implausível: rejeitada. */
  jumpMax: number
  /** Salto máximo (em raios) que ainda se aceita como medida duvidosa: acima disto é falha, a posição vem da previsão. */
  jumpDoubt: number
  /** NCC mínima do anel para o usar quando o círculo falha (disco tapado). */
  ringMin: number
  /** Cobertura exigida para recuperar na área maior. */
  recoverCoverage: number
  missesBeforeRecover: number
  /** Frames seguidos sem confiança (falhas ou duvidosos) a partir dos quais para e pede ajuda, em vez de procurar em todos os frames. */
  maxLowRun: number
  missesBeforeHelp: number
  maxDoubtful: number
  /** Fração do frame que dá o raio de procura normal. */
  searchFrac: number
  /** Variação máxima do raio entre frames (o disco aproxima-se e afasta-se da câmara), em fração. */
  radiusTol: number
}

export const DISC_DEFAULTS: DiscTrackerOptions = {
  minCoverage: 0.45, minCoverageOnPred: 0.3, acceptConf: 0.45, jumpOk: 0.05, jumpMax: 0.25, jumpDoubt: 0.12, ringMin: 0.5, recoverCoverage: 0.6,
  missesBeforeRecover: 3, maxLowRun: 20, missesBeforeHelp: 12, maxDoubtful: 6, searchFrac: 0.06, radiusTol: 0.08,
}

/** Aprender o par: tenta em 1 de cada `LEARN_EVERY` frames bons, no máximo `LEARN_MAX` vezes (custa uma procura num recorte). */
const LEARN_EVERY = 6, LEARN_MAX = 20

/** 1 até `ok`, desce linearmente até 0 em `max` (distâncias em raios do disco). */
export const jumpFactor = (devInRadii: number, ok: number, max: number) =>
  devInRadii <= ok ? 1 : devInRadii >= max ? 0 : 1 - (devInRadii - ok) / (max - ok)

/**
 * Seguidor do disco pelo contorno circular. Em cada frame procura o círculo só perto da posição prevista
 * (movimento a velocidade constante): não depende do aspeto do miolo, por isso a rotação do disco, o logótipo
 * e as faixas não o enganam. Quando o círculo falha (disco tapado) apoia-se na NCC de um anel do rebordo.
 * A confiança é a cobertura do contorno, a baixar com saltos acima do plausível. Mesma interface do `Tracker`.
 */
export class DiscTracker {
  readonly samples: TrackSample[] = []
  readonly opts: DiscTrackerOptions
  private r: number
  private ring: Ring | null
  private misses = 0
  private doubtful = 0
  private lowRun = 0
  /** Disco do outro lado da barra, se se viu na calibração (ou se aprendeu durante o seguimento): vetor da frente para trás e razão dos raios. */
  pair: PairHint | null
  /** Observações do par durante o seguimento, enquanto ainda não há par (ver `learnPair`). */
  private seen: PairObs[] = []
  private goodFrames = 0
  private learnTries = 0
  /** Limiar de arestas do frame inteiro da calibração (ver `edgeField`). */
  private thrRef = 0

  private constructor(opts: DiscTrackerOptions, r: number, ring: Ring | null, first: TrackSample, pair: PairHint | null) {
    this.opts = opts; this.r = r; this.ring = ring; this.pair = pair
    this.samples.push(first)
  }

  /**
   * @param r raio do disco em px (da calibração). O ponto (x, y) é ajustado ao centro do círculo se este estiver perto.
   * @param pair o disco do outro lado da barra (`pairOf` da calibração), ou null se só se viu um.
   */
  static start(frame: GrayFrame, x: number, y: number, t: number, r: number, opts: Partial<DiscTrackerOptions> = {}, pair: PairHint | null = null): DiscTracker | null {
    const o = { ...DISC_DEFAULTS, ...opts }
    if (!(r >= 4)) return null
    const thrRef = edgeField(frame)?.thr ?? 0
    const snap = trackDisc(frame, x, y, r, r * 0.25, thrRef)
    const ok = snap && snap.coverage >= 0.6 && Math.hypot(snap.x - x, snap.y - y) <= 0.2 * r
    const cx = ok ? snap.x : x, cy = ok ? snap.y : y, cr = ok ? snap.r : r
    const ring = ringAt(frame, cx, cy, cr)
    if (!ring) return null
    const tr = new DiscTracker(o, cr, ring, { t, x: cx, y: cy, conf: 1, state: 'good' }, pair)
    tr.thrRef = thrRef
    return tr
  }

  get last(): TrackSample { return this.samples[this.samples.length - 1]! }
  get consecutiveMisses() { return this.misses }
  get radius() { return this.r }

  private searchRadius(f: GrayFrame) { return Math.max(20, Math.round(Math.max(f.w, f.h) * this.opts.searchFrac)) }

  step(f: GrayFrame, t: number): StepResult {
    const last = this.last, o = this.opts
    if (t <= last.t) return { status: 'ok', sample: last }
    const S = this.searchRadius(f)
    const n = this.samples.length
    const prev = n > 1 ? this.samples[n - 2]! : null
    // velocidade em px/s dos dois últimos pontos aceites (podem estar vários frames para trás depois de falhas) e previsão no tempo deste frame
    let vx = 0, vy = 0
    if (prev && last.t > prev.t) { vx = (last.x - prev.x) / (last.t - prev.t); vy = (last.y - prev.y) / (last.t - prev.t) }
    // um salto grande entre os dois pontos (ou um intervalo longo) não é movimento do disco: sem previsão de velocidade
    if (Math.hypot(vx, vy) * (t - last.t) > 1.5 * S) vx = vy = 0
    const pred = { x: last.x + vx * (t - last.t), y: last.y + vy * (t - last.t) }

    if (this.misses >= o.missesBeforeRecover) {
      const { front: d, back } = trackPair(f, last.x, last.y, this.r, S * 3, this.pair, this.thrRef)
      if (d && d.coverage >= o.recoverCoverage && Math.abs(d.r - this.r) <= o.radiusTol * this.r) {
        return this.accept(t, d.x, d.y, d.r, d.coverage, 'recovered', d.coverage, f)
      }
      const b = this.fromBack(back, { x: last.x, y: last.y })
      if (b) return this.accept(t, b.x, b.y, this.r, b.conf, 'recovered', 0, f, true)
      return this.fail()
    }

    const { front: d, back } = trackPair(f, pred.x, pred.y, this.r, S, this.pair, this.thrRef)
    let dev = Infinity, conf = 0
    if (d && Math.abs(d.r - this.r) <= o.radiusTol * this.r) {
      dev = Math.hypot(d.x - pred.x, d.y - pred.y) / this.r
      // um círculo que bate com a previsão aceita-se com menos contorno (rebordo desfocado pelo movimento); longe dela, só com contorno bom
      if (d.coverage >= (dev <= o.jumpOk ? o.minCoverageOnPred : o.minCoverage) && dev < o.jumpMax) conf = d.coverage * jumpFactor(dev, o.jumpOk, o.jumpMax)
    }
    if (d && conf >= o.acceptConf) return this.accept(t, d.x, d.y, d.r, conf, 'good', d.coverage, f)
    // disco da frente tapado ou com confiança baixa e o de trás visível: a posição dele menos o vetor é a medida
    const b = this.fromBack(back, pred)
    if (b) return this.accept(t, b.x, b.y, this.r, b.conf, 'recovered', 0, f, true)
    if (d && conf > 0 && this.doubtful < o.maxDoubtful && dev < o.jumpDoubt) return this.accept(t, d.x, d.y, d.r, conf, 'doubtful', d.coverage, f)
    // círculo falhou ou a posição saltou: último recurso, o anel do rebordo
    if (this.ring) {
      const q = ringSearch(f, this.ring, pred.x, pred.y, S)
      const dev = Math.hypot(q.x - pred.x, q.y - pred.y) / this.r
      if (q.s >= o.ringMin && dev < o.jumpMax && this.doubtful < o.maxDoubtful) {
        return this.accept(t, q.x, q.y, this.r, Math.min(q.s, o.acceptConf - 0.01) * jumpFactor(dev, o.jumpOk, o.jumpMax), 'doubtful', 0, f)
      }
    }
    return this.fail()
  }

  /**
   * Sem par da calibração (o disco de trás só aparece mais tarde, ou na calibração não se confirmou): procura-o de vez em quando,
   * perto do da frente, e aceita-o só quando ≥3 observações concordam no vetor e na razão (<10%) com a frente a ter-se movido
   * pelo menos 0,3 raios entre elas (um círculo parado do fundo concordaria sempre). Só depois disso serve para recuperar.
   */
  private learnPair(f: GrayFrame, x: number, y: number): void {
    if (++this.goodFrames % LEARN_EVERY !== 0 || this.learnTries >= LEARN_MAX) return
    this.learnTries++
    const b = backNear(f, { x, y, r: this.r }, this.thrRef, true)
    if (b) this.seen.push({ dx: b.x - x, dy: b.y - y, ratio: b.r / this.r, fx: x, fy: y })
    this.pair = stablePair(this.seen, { minSpread: 0.3 * this.r })
    if (this.pair) this.seen = []
  }

  /** Posição do disco da frente a partir do de trás (visto com bom contorno fora do da frente), perto da previsão `near`. */
  private fromBack(back: Disc | null, near: { x: number; y: number }): { x: number; y: number; conf: number } | null {
    if (!this.pair || !back || back.coverage < 0.6) return null
    const x = back.x - this.pair.dx, y = back.y - this.pair.dy
    const dev = Math.hypot(x - near.x, y - near.y) / this.r
    if (dev >= this.opts.jumpMax) return null
    const conf = Math.min(0.9, back.coverage) * jumpFactor(dev, this.opts.jumpOk, this.opts.jumpMax)
    return conf >= 0.3 ? { x, y, conf } : null
  }

  private fail(): StepResult {
    this.misses++
    this.doubtful = 0
    return this.misses >= this.opts.missesBeforeHelp || ++this.lowRun >= this.opts.maxLowRun ? { status: 'help' } : { status: 'miss' }
  }

  private accept(t: number, x: number, y: number, r: number, conf: number, state: SampleState, coverage: number, f: GrayFrame, viaBack = false): StepResult {
    // com contorno bem visto o raio acompanha a aproximação à câmara e o anel renova-se
    if (state === 'good' && coverage >= 0.8) {
      this.r = 0.8 * this.r + 0.2 * r
      this.ring = ringAt(f, x, y, this.r) ?? this.ring
    }
    if (!this.pair && state === 'good' && coverage >= 0.8) this.learnPair(f, x, y)
    this.misses = 0
    this.doubtful = state === 'doubtful' ? this.doubtful + 1 : 0
    this.lowRun = conf >= this.opts.acceptConf ? 0 : this.lowRun + 1
    if (this.lowRun >= this.opts.maxLowRun) return { status: 'help' }
    const sample: TrackSample = { t, x, y, conf, state, ...(viaBack ? { back: true as const } : {}) }
    this.samples.push(sample)
    return { status: state === 'good' ? 'ok' : state, sample }
  }

  /** Depois de pedir ajuda: o utilizador tocou outra vez no centro do disco. */
  resume(f: GrayFrame, x: number, y: number, t: number): boolean {
    const snap = trackDisc(f, x, y, this.r, this.r * 0.25, this.thrRef)
    const ok = snap && snap.coverage >= 0.6 && Math.hypot(snap.x - x, snap.y - y) <= 0.2 * this.r
    const cx = ok ? snap.x : x, cy = ok ? snap.y : y
    const ring = ringAt(f, cx, cy, this.r)
    if (!ring) return false
    this.ring = ring
    this.misses = 0
    this.doubtful = 0
    this.lowRun = 0
    this.samples.push({ t, x: cx, y: cy, conf: 1, state: 'recovered' })
    return true
  }
}
