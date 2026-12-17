import { describe, expect, test } from 'vitest'
import { nccScore, nccSearch, norm, patchAt, toGray } from '../../src/tracking/ncc'
import { regionOf } from '../../src/tracking/manager'
import { frame } from './synth'

const R = 12
function template(cx: number, cy: number) {
  const f = frame(cx, cy, { noise: 0 })
  const reg = regionOf(f, cx - R, cy - R, 2 * R + 1, 2 * R + 1)!
  return { r: R, t: norm(reg.g) }
}

test('norm: média 0 e norma 1', () => {
  const t = norm(Float32Array.from([1, 2, 3, 4]))
  expect(t.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 6)
  expect(Math.hypot(...t)).toBeCloseTo(1, 6)
})

test('toGray: branco = 255, vermelho puro = 0,299 × 255', () => {
  const g = toGray([255, 255, 255, 255, 255, 0, 0, 255], 2, 1)
  expect(g[0]).toBeCloseTo(255, 3)
  expect(g[1]).toBeCloseTo(0.299 * 255, 3)
})

describe('nccSearch', () => {
  const tm = template(160, 120)
  test('o próprio modelo no sítio certo pontua ~1', () => {
    const reg = regionOf(frame(160, 120, { noise: 0 }), 100, 60, 121, 121)!
    expect(nccScore(reg, tm, 160, 120)).toBeGreaterThan(0.999)
  })
  test('encontra o disco deslocado (+9, −7) com erro < 1 px', () => {
    const f = frame(169, 113, { noise: 3 })
    const reg = regionOf(f, 160 - 40, 120 - 40, 81, 81)!
    const m = nccSearch(reg, tm, 160, 120, 20)
    expect(Math.hypot(m.x - 169, m.y - 113)).toBeLessThan(1)
    expect(m.s).toBeGreaterThan(0.9)
  })
  test('fora do recorte devolve −2', () => {
    const reg = regionOf(frame(160, 120), 0, 0, 40, 40)!
    expect(nccScore(reg, tm, 5, 5)).toBe(-2)
  })
  test('patchAt devolve null na borda e um modelo normalizado dentro', () => {
    const reg = regionOf(frame(160, 120), 100, 60, 121, 121)!
    expect(patchAt(reg, 101, 61, R)).toBeNull()
    expect(Math.hypot(...patchAt(reg, 160, 120, R)!)).toBeCloseTo(1, 5)
  })
})
