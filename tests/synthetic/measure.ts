import { analyseLift, type Rep } from '../../src/analysis/lift'
import type { LiftKey } from '../../src/analysis/exercises'
import { findDisc, scaleFromDisc } from '../../src/tracking/disc'
import { confirmPair, CONFIRM_DTS } from '../../src/tracking/pair'
import { DiscTracker } from '../../src/tracking/discTracker'
import type { GrayFrame, TrackSample } from '../../src/tracking/manager'
import { ScaledDiscTracker } from './scaledTracker'
import type { Clip } from './render'

export interface Measured {
  /** Repetições contadas. */
  reps: Rep[]
  /** Todas as subidas detetadas, com as não contadas marcadas. */
  ascents: Rep[]
  track: TrackSample[]
  /** true se a deteção automática apanhou o disco certo; false se foi preciso "tocar" (calibração manual). */
  autoCalibrated: boolean
  mPerPx: number
  helpAt: number | null
  /** Tempo só do seguimento (ms), sem desenhar os frames. */
  trackMs: number
  /** Disco de trás visto na calibração (vetor e razão), se houve. */
  pair: ReturnType<typeof confirmPair>
  /** Par no fim do seguimento: o da calibração, ou o aprendido durante o seguimento. */
  finalPair: ReturnType<typeof confirmPair>
}

/** Mesmo caminho da app (Calibração → seguimento pelo contorno → análise), sem interface nem vídeo. */
export function measure(clip: Clip, ex: LiftKey, load = 100, scale = 1): Measured {
  const f0 = clip.frame(0)
  const side = Math.max(clip.w, clip.h)
  let disc = findDisc(f0, Math.max(12, Math.round(side * 0.03)), Math.round(side * 0.3))
  const near = (d: { x: number; y: number }) => Math.hypot(d.x - clip.disc0.x, d.y - clip.disc0.y) < 0.3 * clip.disc0.r
  let autoCalibrated = true
  if (!disc || !near(disc) || Math.abs(disc.r - clip.disc0.r) > 0.1 * clip.disc0.r) {
    // o utilizador toca no centro e na borda do disco certo (aqui sem erro de toque: o teste mede o seguimento, não a mão)
    autoCalibrated = false
    disc = { ...clip.disc0, coverage: 1 }
  }
  // como na calibração: o par só se aceita se se confirmar em vários frames, com a barra já a mexer-se
  const calFrames: GrayFrame[] = []
  for (const dt of CONFIRM_DTS) { const k = clip.times.findIndex(t => t >= clip.times[0]! + dt); if (k > 0) calFrames.push(clip.frame(k)) }
  const pair = autoCalibrated ? confirmPair(disc, calFrames) : clip.twin
  const mPerPx = scaleFromDisc(disc.r, 0.45)
  const tr = scale < 1 ? ScaledDiscTracker.start(f0, disc.x, disc.y, clip.times[0]!, disc.r, scale) : DiscTracker.start(f0, disc.x, disc.y, clip.times[0]!, disc.r, {}, pair)
  if (!tr) throw new Error('DiscTracker.start falhou')
  const track: TrackSample[] = [tr.last]
  let helpAt: number | null = null
  let trackMs = 0
  for (let i = 1; i < clip.n; i++) {
    const f = clip.frame(i)
    const t0 = performance.now()
    const r = tr.step(f, clip.times[i]!)
    trackMs += performance.now() - t0
    if (r.status === 'help') { helpAt = clip.times[i]!; break }
    if (r.status !== 'miss') track.push(r.sample)
  }
  const res = analyseLift(track.map(p => ({ t: p.t, x: p.x, y: p.y })), mPerPx, 1, ex, load)
  if ('err' in res) throw new Error(res.err)
  return { reps: res.reps, ascents: res.ascents, track, autoCalibrated, mPerPx, helpAt, trackMs, pair, finalPair: tr instanceof DiscTracker ? tr.pair : null }
}
