import { expect, test } from 'vitest'
import { downscale, ScaledDiscTracker, trackScale } from './scaledTracker'
import { DiscTracker } from '../../src/tracking/discTracker'
import { makeClip, MPP } from './render'

test('redução: média de área com resposta conhecida', () => {
  // 4×2 → 2×1: cada saída é a média de um bloco 2×2
  const f = { w: 4, h: 2, g: Float32Array.from([0, 4, 10, 10, 8, 4, 20, 30]) }
  const r = downscale(f, 2, 1)
  expect(Array.from(r.g)).toEqual([4, 17.5])
  // sem redução devolve o mesmo frame; imagem constante continua constante com razões fracionárias
  expect(downscale(f, 4, 2)).toBe(f)
  const flat = downscale({ w: 10, h: 7, g: new Float32Array(70).fill(50) }, 4, 3)
  expect(Array.from(flat.g).every(v => Math.abs(v - 50) < 1e-4)).toBe(true)
})

test('fator: ~130 px de diâmetro, nunca amplia nem desce de 0,2', () => {
  expect(trackScale(150)).toBeCloseTo(130 / 300, 6)
  expect(trackScale(40)).toBe(1) // disco já pequeno
  expect(trackScale(1000)).toBe(0.2)
  expect(trackScale(0)).toBe(1)
})

test('seguimento reduzido devolve coordenadas do tamanho real, a menos de 0,5 px do seguimento completo', () => {
  const clip = makeClip('agach', { name: 'b' })
  const f0 = clip.frame(0), d = clip.disc0
  const full = DiscTracker.start(f0, d.x, d.y, 0, d.r)!
  const small = ScaledDiscTracker.start(f0, d.x, d.y, 0, d.r, 0.5)!
  expect(Math.hypot(small.last.x - full.last.x, small.last.y - full.last.y)).toBeLessThan(0.5)
  let worst = 0
  for (let i = 1; i < clip.n; i += 3) {
    const f = clip.frame(i)
    const a = full.step(f, clip.times[i]!), b = small.step(f, clip.times[i]!)
    if (!('sample' in a) || !('sample' in b)) throw new Error(`falhou no frame ${i}`)
    worst = Math.max(worst, Math.hypot(a.sample.x - b.sample.x, a.sample.y - b.sample.y))
  }
  expect(worst).toBeLessThan(0.5)
})

test('seguimento reduzido: resume() aceita um toque no tamanho real e devolve o centro do disco', () => {
  const clip = makeClip('agach', { name: 'b' })
  const i = 40, t = clip.times[i]!
  const trueY = clip.motion.start.y - clip.motion.posAt(t) / MPP
  const tr = ScaledDiscTracker.start(clip.frame(0), clip.disc0.x, clip.disc0.y, 0, clip.disc0.r, 0.5)!
  expect(tr.resume(clip.frame(i), clip.disc0.x + 4, trueY - 5, t)).toBe(true) // toque a 4–5 px do centro
  expect(Math.hypot(tr.last.x - clip.disc0.x, tr.last.y - trueY)).toBeLessThan(1)
})
