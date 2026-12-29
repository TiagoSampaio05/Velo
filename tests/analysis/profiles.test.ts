import { describe, expect, test } from 'vitest'
import { linfit, oneRMMargin, loadVelocityProfile } from '../../src/analysis/profiles'

test('linfit numa reta exata', () => {
  const f = linfit([0, 1, 2, 3], [1, 3, 5, 7])
  expect(f.a).toBeCloseTo(1, 9); expect(f.b).toBeCloseTo(2, 9); expect(f.r2).toBeCloseTo(1, 9)
})
test('1RM: reta v = 1,5 − 0,01·carga chega a 0,31 m/s aos 119 kg', () => {
  const loads = [60, 80, 100]
  const p = loadVelocityProfile(loads, loads.map(l => 1.5 - 0.01 * l), 0.31)!
  expect(p.oneRM).toBeCloseTo(119, 6)
})
test('menos de 3 cargas, ou reta que não desce, não estima', () => {
  expect(loadVelocityProfile([60, 80], [0.8, 0.6], 0.31)).toBeNull()
  expect(loadVelocityProfile([60, 80, 100], [0.5, 0.6, 0.7], 0.31)!.oneRM).toBeNull()
})

describe('margem do 1RM estimado, por simulação (1RM real 100 kg, ruído de 0,04 m/s)', () => {
  const MVT = 0.31, SLOPE = -0.015
  /** Gerador com semente (mulberry32) e ruído normal (Box–Muller): a simulação dá sempre o mesmo. */
  const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32 }
  const simulate = (loads: number[], runs = 20_000) => {
    const u = rng(1), noise = () => 0.04 * Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
    const margins: number[] = []
    let hit = 0, weak = 0
    for (let i = 0; i < runs; i++) {
      const v = loads.map(l => MVT + SLOPE * (l - 100) + noise()), p = loadVelocityProfile(loads, v, MVT)!
      const m = p.oneRM === null ? Infinity : oneRMMargin(loads, v, p, p.oneRM)
      if (p.oneRM !== null && Math.abs(p.oneRM - 100) <= m) hit++
      if (!(p.oneRM !== null && p.oneRM > 0 && m / p.oneRM <= 0.1)) weak++
      margins.push(m)
    }
    return { hit: hit / runs, weak: weak / runs, median: margins.sort((a, b) => a - b)[runs >> 1]! }
  }
  test('40/55/70/80: cerca de ± 6 kg, com o valor real lá dentro em cerca de 90% dos casos', () => {
    const r = simulate([40, 55, 70, 80])
    console.log('[1RM 40/55/70/80]', r)
    expect(r.median).toBeGreaterThan(5); expect(r.median).toBeLessThan(7.5)
    expect(r.hit).toBeGreaterThan(0.87); expect(r.hit).toBeLessThan(0.97)
  })
  test('70/75/80: quase sempre pouco fiável', () => {
    const r = simulate([70, 75, 80])
    console.log('[1RM 70/75/80]', r)
    expect(r.weak).toBeGreaterThan(0.8) // medido: 83%; nos outros o ruído inclinou a reta e a margem saiu curta demais
    expect(r.hit).toBeGreaterThan(0.85)
  })
  test('cargas iguais ou reta sem declive: não dá um número finito', () => {
    expect(Number.isFinite(oneRMMargin([80, 80, 80], [0.5, 0.52, 0.48], { a: 0.5, b: 0, r2: 0 }, 100))).toBe(false)
    expect(Number.isFinite(oneRMMargin([60, 70, 80], [0.5, 0.5, 0.5], { a: 0.5, b: 0, r2: 0 }, 100))).toBe(false)
  })
})
