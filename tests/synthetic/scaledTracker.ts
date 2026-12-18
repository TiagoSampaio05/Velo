import type { GrayFrame } from '../../src/tracking/frame'
import { DiscTracker, type DiscTrackerOptions } from '../../src/tracking/discTracker'
import type { StepResult, TrackSample } from '../../src/tracking/manager'

/**
 * EXPERIÊNCIA, fora da app (não passou o critério de menos de 1%; ver docs/PLANO.md): seguimento do disco num frame reduzido.
 */

/** Diâmetro (px) a que o disco é seguido: o contorno circular não precisa de mais, e o custo cresce com os píxeis. */
export const TRACK_DIAMETER_PX = 130

/** Fator de redução do frame para seguir o disco com ~TRACK_DIAMETER_PX de diâmetro (1 = sem redução; nunca amplia nem desce de 0,2). */
export const trackScale = (discR: number, target = TRACK_DIAMETER_PX): number => (discR > 0 ? Math.min(1, Math.max(0.2, target / (2 * discR))) : 1)

/** Reduz o frame para w2×h2 por média de área (separável). Sem DOM, por isso corre no worker e nos testes. */
export function downscale(f: GrayFrame, w2: number, h2: number): GrayFrame {
  if (w2 === f.w && h2 === f.h) return f
  const rx = f.w / w2, ry = f.h / h2
  const tmp = new Float32Array(w2 * f.h)
  for (let i = 0; i < w2; i++) {
    const a = i * rx, b = (i + 1) * rx, x0 = Math.floor(a), x1 = Math.min(f.w, Math.ceil(b))
    for (let y = 0; y < f.h; y++) {
      let s = 0
      for (let x = x0; x < x1; x++) s += f.g[y * f.w + x]! * (Math.min(b, x + 1) - Math.max(a, x))
      tmp[y * w2 + i] = s / rx
    }
  }
  const g = new Float32Array(w2 * h2)
  for (let j = 0; j < h2; j++) {
    const a = j * ry, b = (j + 1) * ry, y0 = Math.floor(a), y1 = Math.min(f.h, Math.ceil(b))
    for (let x = 0; x < w2; x++) {
      let s = 0
      for (let y = y0; y < y1; y++) s += tmp[y * w2 + x]! * (Math.min(b, y + 1) - Math.max(a, y))
      g[j * w2 + x] = s / ry
    }
  }
  return { g, w: w2, h: h2 }
}

/**
 * `DiscTracker` num frame reduzido: o seguimento corre pequeno e as coordenadas voltam ao tamanho real, por isso a escala
 * dos resultados (m/px) não muda. Mesma interface do `DiscTracker`. Com `scale` ≥ 1 não reduz nada.
 */
export class ScaledDiscTracker {
  private inner: DiscTracker
  private w2: number
  private h2: number
  private rx = 1
  private ry = 1
  private last_: TrackSample

  private constructor(inner: DiscTracker, w2: number, h2: number) {
    this.inner = inner; this.w2 = w2; this.h2 = h2; this.last_ = inner.last
  }

  /** Coordenadas do frame reduzido para o real (centro do píxel como referência) e ao contrário. */
  private up(x: number, y: number) { return { x: (x + 0.5) * this.rx - 0.5, y: (y + 0.5) * this.ry - 0.5 } }
  private down(x: number, y: number) { return { x: (x + 0.5) / this.rx - 0.5, y: (y + 0.5) / this.ry - 0.5 } }
  private conv(s: TrackSample): TrackSample { return { ...s, ...this.up(s.x, s.y) } }
  private small(f: GrayFrame) { return downscale(f, this.w2, this.h2) }

  static start(frame: GrayFrame, x: number, y: number, t: number, r: number, scale: number, opts: Partial<DiscTrackerOptions> = {}): ScaledDiscTracker | null {
    const w2 = Math.max(16, Math.round(frame.w * Math.min(1, scale))), h2 = Math.max(16, Math.round(frame.h * Math.min(1, scale)))
    const rx = frame.w / w2, ry = frame.h / h2
    const p = { x: (x + 0.5) / rx - 0.5, y: (y + 0.5) / ry - 0.5 }
    const inner = DiscTracker.start(downscale(frame, w2, h2), p.x, p.y, t, r / rx, opts)
    if (!inner) return null
    const me = new ScaledDiscTracker(inner, w2, h2)
    me.rx = rx; me.ry = ry
    me.last_ = me.conv(inner.last)
    return me
  }

  get last(): TrackSample { return this.last_ }

  step(f: GrayFrame, t: number): StepResult {
    const r = this.inner.step(this.small(f), t)
    if ('sample' in r) { const s = this.conv(r.sample); this.last_ = s; return { status: r.status, sample: s } }
    return r
  }

  resume(f: GrayFrame, x: number, y: number, t: number): boolean {
    const p = this.down(x, y)
    const ok = this.inner.resume(this.small(f), p.x, p.y, t)
    if (ok) this.last_ = this.conv(this.inner.last)
    return ok
  }
}
