import { describe, expect, test } from 'vitest'
import { analyseDrop, nearestFactor, solve3 } from '../../src/analysis/dropTest'
import type { Sample } from '../../src/analysis/trajectory'

const MPP = 0.002
/** Queda de 1,2 m filmada a 240 fps e lida a 30 fps (tempos do ficheiro = tempo real × 8). */
function fall(h = 1.2, g = 9.81, pre = 0.15, post = 0.1): Sample[] {
  const out: Sample[] = []
  const Tf = Math.sqrt((2 * h) / g)
  const dt = 1 / 240
  for (let k = 0; k * dt < pre + Tf + post; k++) {
    const t = k * dt
    const tf = Math.min(Math.max(t - pre, 0), Tf)
    out.push({ t: t * 8, x: 300, y: 100 + (0.5 * g * tf * tf) / MPP })
  }
  return out
}

test('solve3 resolve um sistema conhecido', () => {
  const r = solve3([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], [8, -11, -3])
  expect(r[0]).toBeCloseTo(2, 9); expect(r[1]).toBeCloseTo(3, 9); expect(r[2]).toBeCloseTo(-1, 9)
})

describe('queda livre sintética (1,2 m, 240 fps lidos a 30 fps)', () => {
  test('com fator 8 dá g ≈ 9,81 (critério do plano: < 5%)', () => {
    const r = analyseDrop(fall(), MPP, 8)
    if ('err' in r) throw new Error(r.err)
    expect(Math.abs(r.drop.errPct)).toBeLessThan(5)
  })
  test('com fator 1 sugere o fator 8', () => {
    const r = analyseDrop(fall(), MPP, 1)
    if ('err' in r) throw new Error(r.err)
    expect(r.drop.suggest).toBeGreaterThan(7.6)
    expect(r.drop.suggest).toBeLessThan(8.4)
  })
  test('sem queda dá erro', () => {
    const still: Sample[] = Array.from({ length: 50 }, (_, i) => ({ t: i / 30, x: 0, y: 100 }))
    expect(analyseDrop(still, MPP, 1)).toHaveProperty('err')
  })
})

test('nearestFactor escolhe 1, 2, 4 ou 8', () => {
  expect(nearestFactor(8.01)).toBe(8)
  expect(nearestFactor(1.2)).toBe(1)
  expect(nearestFactor(3.1)).toBe(4)
  expect(nearestFactor(5.9)).toBe(4)
  expect(nearestFactor(6.1)).toBe(8)
})
