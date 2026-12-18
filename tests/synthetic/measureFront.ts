import { analyseLift, type Rep } from '../../src/analysis/lift'
import type { LiftKey } from '../../src/analysis/exercises'
import { detectFrontDiscs, frontRange, FrontTracker, type Box } from '../../src/tracking/frontDisc'
import type { TrackSample } from '../../src/tracking/manager'
import type { Clip } from './render'

export interface MeasuredFront {
  reps: Rep[]
  ascents: Rep[]
  track: TrackSample[]
  helpAt: number | null
  detected: { left: Box; right: Box } | null
  /** Inclinação máxima (mm, em módulo) durante cada repetição contada. */
  tiltMax: number[]
  trackMs: number
}

/** Caminho da app na vista de frente (deteção dos dois discos, seguimento, análise) sem interface nem vídeo. */
export function measureFront(clip: Clip, ex: LiftKey, load = 100): MeasuredFront {
  const f0 = clip.frame(0)
  const [hMin, hMax] = frontRange(f0)
  const detected = detectFrontDiscs(f0, hMin, hMax)
  if (!detected) return { reps: [], ascents: [], track: [], helpAt: null, detected: null, tiltMax: [], trackMs: 0 }
  const tr = FrontTracker.start(f0, detected.left, detected.right, clip.times[0]!, 0.45)
  if (!tr) throw new Error('FrontTracker.start falhou')
  const track: TrackSample[] = [tr.last]
  let helpAt: number | null = null, trackMs = 0
  for (let i = 1; i < clip.n; i++) {
    const t0 = performance.now()
    const r = tr.step(clip.frame(i), clip.times[i]!)
    trackMs += performance.now() - t0
    if (r.status === 'help') { helpAt = clip.times[i]!; break }
    if (r.status !== 'miss') track.push(r.sample)
  }
  const res = analyseLift(track.map(p => ({ t: p.t, x: p.x, y: p.y })), 0.001, 1, ex, load)
  if ('err' in res) throw new Error(res.err)
  const tiltMax = res.reps.map(r => {
    let m = 0
    for (const p of track) if (p.t >= res.t[r.s]! && p.t <= res.t[r.e]!) m = Math.max(m, Math.abs(p.tilt ?? 0))
    return m
  })
  return { reps: res.reps, ascents: res.ascents, track, helpAt, detected, tiltMax, trackMs }
}
