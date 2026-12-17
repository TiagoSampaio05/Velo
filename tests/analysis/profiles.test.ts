import { expect, test } from 'vitest'
import { linfit, loadVelocityProfile } from '../../src/analysis/profiles'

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
