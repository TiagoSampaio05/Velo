import { regionOf, type GrayFrame } from './frame'
import { nccSearch, norm, patchAt, type Match, type Region, type Template } from './ncc'

export { regionOf, type GrayFrame } from './frame'

/** Modelo de lado 2r+1 centrado em (x, y); null se não couber inteiro no frame (a demo v1 aceitava um modelo descentrado). */
function templateAt(f: GrayFrame, x: number, y: number, r: number): Template | null {
  const X = Math.round(x), Y = Math.round(y)
  if (X - r < 0 || Y - r < 0 || X + r >= f.w || Y + r >= f.h) return null
  const reg = regionOf(f, X - r, Y - r, 2 * r + 1, 2 * r + 1)
  return reg ? { r, t: norm(reg.g) } : null
}

export type SampleState = 'good' | 'doubtful' | 'recovered'

/** Uma posição seguida, com a confiança (NCC) e o estado, para diagnóstico. t em segundos do ficheiro. */
/** `back`: posição recuperada pelo disco de trás (o da frente estava tapado ou com confiança baixa). */
export interface TrackSample {
  t: number; x: number; y: number; conf: number; state: SampleState; back?: true
  /** Só na vista de frente: altura esquerda − direita da barra (mm, relativa ao início) e os centros dos dois discos em px (para desenhar). */
  tilt?: number
  px?: { lx: number; ly: number; rx: number; ry: number }
  /** Só na vista de frente: altura dos discos em px, medida pelas arestas só em frames nítidos (sem arrasto) e bem seguidos; serve para a escala (`perspective.ts`). */
  hl?: number; hr?: number
  /** Só no 1.º frame da vista de frente: o que a correção de perspetiva precisa da calibração (`perspective.ts`). */
  cal?: { yc: number; y0l: number; y0r: number; sl: number; sr: number; hl0: number; hr0: number }
}

export interface TrackerOptions {
  /** Raio do modelo, em px. */
  templateRadius: number
  /** NCC a partir da qual um frame é aceite sem reservas. */
  acceptScore: number
  /** NCC mínima de um frame duvidoso, aceite só se bater com a previsão. */
  doubtScore: number
  /** Distância máxima à previsão de um frame duvidoso, em fração do raio de procura. */
  doubtDist: number
  /** NCC exigida para recuperar na área maior. */
  recoverScore: number
  /** Frames falhados seguidos antes de procurar numa área maior. */
  missesBeforeRecover: number
  /** Frames falhados seguidos antes de pedir ajuda ao utilizador. */
  missesBeforeHelp: number
  /** Frames duvidosos seguidos tolerados (depois conta como falha). */
  maxDoubtful: number
  /** NCC a partir da qual o modelo atualizado aprende o frame. */
  updateScore: number
  /** Fração do frame que dá o raio de procura normal. */
  searchFrac: number
}

/**
 * Raio do modelo (px, vídeo ≤ 720 px) no teste de queda. A bola é pequena (~8 px de raio) e com o raio por defeito (12)
 * o modelo apanha a mão e o fundo: no vídeo real de queda o seguimento recuperava para a mão e dava g = 1,1 m/s².
 * Medido num só vídeo (iPhone 12, bola de ~6 cm): raios 5, 7 e 9 deram g = 10,00, 10,07 e 10,25 m/s²; 12 falhou.
 */
export const DROP_TEMPLATE_RADIUS = 6

export const DEFAULT_OPTIONS: TrackerOptions = {
  templateRadius: 12, acceptScore: 0.45, doubtScore: 0.25, doubtDist: 0.35, recoverScore: 0.6,
  missesBeforeRecover: 3, missesBeforeHelp: 12, maxDoubtful: 6, updateScore: 0.8, searchFrac: 0.06,
}

export type StepResult =
  | { status: 'ok' | 'doubtful' | 'recovered'; sample: TrackSample }
  | { status: 'miss' }
  | { status: 'help' }

/**
 * Seguidor por modelo. Em cada frame prevê a posição, compara o modelo original (nunca muda) e o
 * atualizado (aprende devagar) e fica com o melhor; aceita frames duvidosos que batem com a previsão;
 * depois de falhas seguidas procura numa área maior; só então pede ajuda.
 */
export class Tracker {
  readonly samples: TrackSample[] = []
  readonly opts: TrackerOptions
  private orig: Template
  private upd: Template
  private misses = 0
  private doubtful = 0

  private constructor(opts: TrackerOptions, tm: Template, first: TrackSample) {
    this.opts = opts
    this.orig = { r: tm.r, t: Float32Array.from(tm.t) }
    this.upd = tm
    this.samples.push(first)
  }

  /** Cria o seguidor a partir do alvo escolhido (x, y) no frame inicial; null se o alvo estiver na borda. */
  static start(frame: GrayFrame, x: number, y: number, t: number, opts: Partial<TrackerOptions> = {}): Tracker | null {
    const o = { ...DEFAULT_OPTIONS, ...opts }
    const tm = templateAt(frame, x, y, o.templateRadius)
    return tm && new Tracker(o, tm, { t, x, y, conf: 1, state: 'good' })
  }

  get last(): TrackSample { return this.samples[this.samples.length - 1]! }
  get consecutiveMisses() { return this.misses }

  /** Raio de procura normal, em px. */
  private radius(f: GrayFrame) { return Math.max(20, Math.round(Math.max(f.w, f.h) * this.opts.searchFrac)) }

  private match(f: GrayFrame, cx: number, cy: number, S: number): { m: Match; reg: Region; which: 'orig' | 'upd' } | null {
    const r = this.opts.templateRadius
    const reg = regionOf(f, cx - S - r - 3, cy - S - r - 3, 2 * (S + r + 3) + 1, 2 * (S + r + 3) + 1)
    if (!reg) return null
    const a = nccSearch(reg, this.upd, cx, cy, S)
    const b = nccSearch(reg, this.orig, cx, cy, S)
    return b.s > a.s ? { m: b, reg, which: 'orig' } : { m: a, reg, which: 'upd' }
  }

  step(f: GrayFrame, t: number): StepResult {
    const last = this.last
    if (t <= last.t) return { status: 'ok', sample: last }
    const o = this.opts
    const S = this.radius(f)
    const n = this.samples.length
    const prev = n > 1 ? this.samples[n - 2]! : null
    let vx = prev ? last.x - prev.x : 0, vy = prev ? last.y - prev.y : 0
    if (Math.hypot(vx, vy) > S * 0.6) vx = vy = 0
    const gap = this.misses + 1
    const pred = { x: last.x + vx * gap, y: last.y + vy * gap }

    if (this.misses >= o.missesBeforeRecover) {
      const hit = this.match(f, last.x, last.y, S * 3)
      if (hit && hit.m.s >= o.recoverScore) return this.accept(hit, t, 'recovered')
      return this.fail()
    }
    const hit = this.match(f, pred.x, pred.y, S)
    if (!hit) return this.fail()
    const { s } = hit.m
    if (s >= o.acceptScore) return this.accept(hit, t, 'good')
    const d = Math.hypot(hit.m.x - pred.x, hit.m.y - pred.y)
    if (s >= o.doubtScore && d <= o.doubtDist * S && this.doubtful < o.maxDoubtful) return this.accept(hit, t, 'doubtful')
    return this.fail()
  }

  private fail(): StepResult {
    this.misses++
    this.doubtful = 0
    return this.misses >= this.opts.missesBeforeHelp ? { status: 'help' } : { status: 'miss' }
  }

  private accept(hit: { m: Match; reg: Region }, t: number, state: SampleState): StepResult {
    const { m, reg } = hit
    if (state === 'good' && m.s > this.opts.updateScore) {
      const p = patchAt(reg, m.ix, m.iy, this.opts.templateRadius)
      if (p) {
        for (let i = 0; i < p.length; i++) this.upd.t[i] = 0.9 * this.upd.t[i]! + 0.1 * p[i]!
        norm(this.upd.t)
      }
    }
    this.misses = 0
    this.doubtful = state === 'doubtful' ? this.doubtful + 1 : 0
    const sample = { t, x: m.x, y: m.y, conf: m.s, state }
    this.samples.push(sample)
    return { status: state === 'good' ? 'ok' : state, sample }
  }

  /** Depois de pedir ajuda: o utilizador voltou a tocar no alvo. Refaz os modelos neste frame. */
  resume(f: GrayFrame, x: number, y: number, t: number): boolean {
    const tm = templateAt(f, x, y, this.opts.templateRadius)
    if (!tm) return false
    this.upd = tm
    this.orig = { r: tm.r, t: Float32Array.from(tm.t) }
    this.misses = 0
    this.doubtful = 0
    this.samples.push({ t, x, y, conf: 1, state: 'recovered' })
    return true
  }
}
