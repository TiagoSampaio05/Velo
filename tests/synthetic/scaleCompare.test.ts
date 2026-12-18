import { test } from 'vitest'
import { analyseLift } from '../../src/analysis/lift'
import { findDisc, scaleFromDisc } from '../../src/tracking/disc'
import { DiscTracker } from '../../src/tracking/discTracker'
import { ScaledDiscTracker, trackScale } from './scaledTracker'
import { canDecode, decode } from '../integration/frames'
import { measure } from './measure'
import { makeClip, VARIANTS, type ExerciseName } from './render'

/** Experiência: seguimento em frame reduzido contra o completo (só com VELO_EXPERIMENTS=1). Resultados no docs/PLANO.md. */
const pct = (a: number, b: number) => (100 * (a / b - 1)).toFixed(2)

test.skipIf(!process.env.VELO_EXPERIMENTS)('experimento: seguimento reduzido no banco sintético', () => {
  const rows: string[] = []
  let worst = 0, tFull = 0, tSmall = 0, tHalf = 0, secs = 0
  for (const ex of ['agach', 'supino'] as ExerciseName[]) for (const v of VARIANTS) {
    const clip = makeClip(ex, v)
    const a = measure(clip, ex), b = measure(clip, ex, 100, trackScale(clip.disc0.r)), c = measure(clip, ex, 100, 0.5)
    tFull += a.trackMs; tSmall += b.trackMs; tHalf += c.trackMs; secs += clip.n / clip.fps
    const d = (x: typeof a) => x.reps.map((r, i) => [pct(r.mv, a.reps[i]!.mv), pct(r.pv, a.reps[i]!.pv), pct(r.disp, a.reps[i]!.disp)].map(Number))
    for (const row of [...d(b), ...d(c)]) for (const x of row) worst = Math.max(worst, Math.abs(x))
    rows.push(`${ex.padEnd(6)} ${v.name.padEnd(26)} 0,87×: ${d(b).map(r => r.join('/')).join(' | ')}   0,5×: ${d(c).map(r => r.join('/')).join(' | ')}`)
  }
  console.log(`EXPSC\n${rows.join('\n')}\nMaior mudança (VM/pico/desloc., %): ${worst.toFixed(2)}\nseguimento ms por s de vídeo: completo ${(tFull / secs).toFixed(0)}, 0,87× ${(tSmall / secs).toFixed(0)}, 0,5× ${(tHalf / secs).toFixed(0)}`)
}, 900_000)

test.skipIf(!process.env.VELO_EXPERIMENTS || !canDecode('barra-falsa-sinal-60fps.mov'))('experimento: seguimento reduzido no vídeo real da barra falsa', () => {
  const v = decode('barra-falsa-sinal-60fps.mov', 0, 100)
  const f0 = v.frame(0), side = Math.max(v.w, v.h)
  const disc = findDisc(f0, Math.round(side * 0.03), Math.round(side * 0.3))!
  const mpp = scaleFromDisc(disc.r, 0.7)
  const run = (scale: number) => {
    const tr = scale < 1 ? ScaledDiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r, scale)! : DiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r)!
    const track = [tr.last]
    const t0 = performance.now()
    for (let i = 1; i < v.times.length; i++) { const r = tr.step(v.frame(i), v.times[i]!); if (r.status !== 'miss' && r.status !== 'help') track.push(r.sample) }
    const ms = performance.now() - t0
    const res = analyseLift(track.map(p => ({ t: p.t, x: p.x, y: p.y })), mpp, 1, 'agach', 20)
    if ('err' in res) throw new Error(res.err)
    return { reps: res.reps, ms, frames: track.length }
  }
  const secs = (v.times[v.times.length - 1]! - v.times[0]!)
  const s = trackScale(disc.r), a = run(1), b = run(s)
  v.dispose()
  console.log(`EXPREAL2 disco ${(disc.r * 2).toFixed(0)} px, fator ${s.toFixed(2)} (${(disc.r * 2 * s).toFixed(0)} px)\n` + a.reps.map((r, i) => {
    const q = b.reps[i]!
    return `rep ${i + 1}: VM ${r.mv.toFixed(3)}→${q.mv.toFixed(3)} (${pct(q.mv, r.mv)}%) pico ${r.pv.toFixed(3)}→${q.pv.toFixed(3)} (${pct(q.pv, r.pv)}%) desloc ${(r.disp * 100).toFixed(1)}→${(q.disp * 100).toFixed(1)} cm (${pct(q.disp, r.disp)}%)`
  }).join('\n') + `\nseguimento ms por s de vídeo: completo ${(a.ms / secs).toFixed(0)}, reduzido ${(b.ms / secs).toFixed(0)}`)
}, 900_000)

test.skipIf(!process.env.VELO_EXPERIMENTS || !canDecode('barra-falsa-sinal-60fps.mov'))('experimento: varrimento de fatores no vídeo real da barra falsa', () => {
  const v = decode('barra-falsa-sinal-60fps.mov', 0, 100)
  const f0 = v.frame(0), side = Math.max(v.w, v.h)
  const disc = findDisc(f0, Math.round(side * 0.03), Math.round(side * 0.3))!
  const mpp = scaleFromDisc(disc.r, 0.7)
  const frames = Array.from({ length: v.times.length }, (_, i) => v.frame(i))
  const secs = v.times[v.times.length - 1]! - v.times[0]!
  const out: string[] = []
  let base: Array<{ mv: number; pv: number; disp: number }> = []
  for (const s of [1, 0.9, 0.857, 0.8, 0.74, 0.6]) {
    const tr = s < 1 ? ScaledDiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r, s)! : DiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r)!
    const track = [tr.last]
    const t0 = performance.now()
    for (let i = 1; i < frames.length; i++) { const r = tr.step(frames[i]!, v.times[i]!); if (r.status !== 'miss' && r.status !== 'help') track.push(r.sample) }
    const ms = performance.now() - t0
    const res = analyseLift(track.map(p => ({ t: p.t, x: p.x, y: p.y })), mpp, 1, 'agach', 20)
    if ('err' in res) throw new Error(res.err)
    if (s === 1) base = res.reps
    out.push(`fator ${s} (${(disc.r * 2 * s).toFixed(0)} px): ${(ms / secs).toFixed(0)} ms/s | ` + res.reps.map((r, i) => `rep${i + 1} VM ${pct(r.mv, base[i]!.mv)}% pico ${pct(r.pv, base[i]!.pv)}% desloc ${pct(r.disp, base[i]!.disp)}%`).join(' | '))
  }
  v.dispose()
  console.log('EXPSWEEP\n' + out.join('\n'))
}, 900_000)
