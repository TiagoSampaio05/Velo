import { test } from 'vitest'
import { findAscents } from '../../src/analysis/lift'
import { buildTrajectory } from '../../src/analysis/trajectory'
import { LIFTS, MERGE_GAP_S } from '../../src/analysis/exercises'
import { makeClip, VARIANTS, type ExerciseName } from './render'
import { measure } from './measure'

const interp = (t: number[], y: number[], tt: number) => {
  let k = Math.floor(tt * 1) // placeholder, replaced below
  k = 0; while (k + 1 < t.length - 1 && t[k + 1]! < tt) k++
  const f = (tt - t[k]!) / (t[k + 1]! - t[k]!)
  return y[k]! + f * (y[k + 1]! - y[k]!)
}

/** Fronteiras pelo cruzamento por zero de v: devolve índices inteiros (A) e instantes interpolados (B). */
function crossings(t: number[], v: number[], s: number, e: number) {
  let s0 = s; while (s0 > 0 && v[s0 - 1]! > 0) s0--
  let e0 = e; while (e0 < v.length - 1 && v[e0 + 1]! > 0) e0++
  const ts = s0 > 0 ? t[s0 - 1]! + (t[s0]! - t[s0 - 1]!) * (-v[s0 - 1]!) / (v[s0]! - v[s0 - 1]!) : t[s0]!
  const te = e0 < v.length - 1 ? t[e0]! + (t[e0 + 1]! - t[e0]!) * (v[e0]!) / (v[e0]! - v[e0 + 1]!) : t[e0]!
  return { s0, e0, ts, te }
}

/** C: fronteiras onde v cruza uma fração do pico (interpolado), em vez de zero. */
function levelCross(t: number[], v: number[], s: number, e: number, frac: number) {
  let pk = s; for (let k = s; k <= e; k++) if (v[k]! > v[pk]!) pk = k
  const lvl = frac * v[pk]!
  let a = pk; while (a > 0 && v[a - 1]! > lvl) a--
  let b = pk; while (b < v.length - 1 && v[b + 1]! > lvl) b++
  const ts = a > 0 ? t[a - 1]! + (t[a]! - t[a - 1]!) * (lvl - v[a - 1]!) / (v[a]! - v[a - 1]!) : t[a]!
  const te = b < v.length - 1 ? t[b]! + (t[b + 1]! - t[b]!) * (v[b]! - lvl) / (v[b]! - v[b + 1]!) : t[b]!
  return { ts, te }
}

export function compare(track: Array<{ t: number; x: number; y: number }>, mpp: number, ex: ExerciseName) {
  const cfg = LIFTS[ex]
  const tr = buildTrajectory(track, mpp, 1, cfg.fc)
  const asc = findAscents(tr.y, tr.v, cfg.minD, { t: tr.t, minDur: cfg.minDur, mergeGap: MERGE_GAP_S })
  return asc.map(([s, e]) => {
    const cur = (tr.y[e]! - tr.y[s]!) / (tr.t[e]! - tr.t[s]!)
    const c = crossings(tr.t, tr.v, s, e)
    const A = (tr.y[c.e0]! - tr.y[c.s0]!) / (tr.t[c.e0]! - tr.t[c.s0]!)
    const B = (interp(tr.t, tr.y, c.te) - interp(tr.t, tr.y, c.ts)) / (c.te - c.ts)
    const C = [0.02, 0.05, 0.1].map(f => { const l = levelCross(tr.t, tr.v, s, e, f); return (interp(tr.t, tr.y, l.te) - interp(tr.t, tr.y, l.ts)) / (l.te - l.ts) })
    return { cur, A, B, C, durCur: tr.t[e]! - tr.t[s]!, durB: c.te - c.ts }
  })
}

test.skipIf(!process.env.VELO_EXPERIMENTS)('experimento: VM com fronteiras pelo cruzamento por zero (A, B) e por fração do pico (C)', () => {
  const rows: string[] = []
  for (const ex of ['agach', 'supino'] as ExerciseName[]) for (const v of VARIANTS) {
    const clip = makeClip(ex, v), m = measure(clip, ex)
    const r = compare(m.track, m.mPerPx, ex)
    const exp = clip.motion.expected
    rows.push(`${ex.padEnd(6)} ${v.name.padEnd(26)} ` + r.map((x, i) => `[atual ${(100 * (x.cur / exp[i]!.vm - 1)).toFixed(1).padStart(5)}% | A ${(100 * (x.A / exp[i]!.vm - 1)).toFixed(1).padStart(5)}% | B ${(100 * (x.B / exp[i]!.vm - 1)).toFixed(1).padStart(5)}% | C2/5/10 ${x.C.map(c => (100 * (c / exp[i]!.vm - 1)).toFixed(1)).join('/')}% dur ${x.durCur.toFixed(2)}→${x.durB.toFixed(2)} (real ${exp[i]!.dur})]`).join(' '))
  }
  console.log('EXP\n' + rows.join('\n'))
}, 600_000)

// o mesmo, no vídeo real da barra falsa (test-videos/, git-ignored; precisa de python3 com OpenCV)
import { findDisc, scaleFromDisc } from '../../src/tracking/disc'
import { DiscTracker } from '../../src/tracking/discTracker'
import { canDecode, decode } from '../integration/frames'

test.skipIf(!process.env.VELO_EXPERIMENTS || !canDecode('barra-falsa-sinal-60fps.mov'))('experimento: VM no vídeo real da barra falsa', () => {
  const v = decode('barra-falsa-sinal-60fps.mov', 0, 100)
  const f0 = v.frame(0), side = Math.max(v.w, v.h)
  const disc = findDisc(f0, Math.round(side * 0.03), Math.round(side * 0.3))!
  const mpp = scaleFromDisc(disc.r, 0.7)
  const tr = DiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r)!
  const track = [tr.last]
  for (let i = 1; i < v.times.length; i++) { const r = tr.step(v.frame(i), v.times[i]!); if (r.status !== 'miss' && r.status !== 'help') track.push(r.sample) }
  v.dispose()
  const r = compare(track, mpp, 'agach')
  console.log('EXPREAL\n' + r.map((x, i) => `rep ${i + 1}: atual ${x.cur.toFixed(3)} | A ${x.A.toFixed(3)} | B ${x.B.toFixed(3)} | C2/5/10 ${x.C.map(c => c.toFixed(3)).join('/')} m/s  dur ${x.durCur.toFixed(2)}→${x.durB.toFixed(2)} s`).join('\n'))
}, 600_000)
