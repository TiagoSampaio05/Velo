import { expect, test } from 'vitest'

test('g = 9,81', () => {
  expect(9.81).toBeCloseTo(9.81, 2)
})
