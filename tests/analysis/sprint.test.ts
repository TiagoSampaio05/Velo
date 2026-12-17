import { expect, test } from 'vitest'
import { sprintSplits } from '../../src/analysis/sprint'

test('parciais e velocidades por segmento', () => {
  const r = sprintSplits([2, 3.9, 5.5, 8.6], [0, 10, 20, 30], 1)
  expect(r.map(x => x.t)).toEqual([0, 1.9, 3.5, 6.6].map(x => expect.closeTo(x, 9)))
  expect(r[1]!.v).toBeCloseTo(10 / 1.9, 9)
  expect(r[3]!.split).toBeCloseTo(3.1, 9)
  expect(r[0]!.split).toBeUndefined()
})
test('câmara lenta divide os tempos pelo fator', () => {
  const r = sprintSplits([0, 8, 16], [0, 10, 20], 8)
  expect(r[2]!.t).toBeCloseTo(2, 9)
  expect(r[2]!.v).toBeCloseTo(10, 9)
})
