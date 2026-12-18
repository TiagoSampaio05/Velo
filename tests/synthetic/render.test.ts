import { expect, test } from 'vitest'
import { ascentWindows, makeClip } from './render'

test('a oclusão tapa até 1/4 do disco e só nos frames previstos', () => {
  const clip = makeClip('agach', { name: 'occ', occlude: true })
  const [a] = ascentWindows(clip.motion)[0]!.map(t => Math.round(t * 60))
  expect(clip.occludedFraction(0)).toBe(0)
  const f = clip.occludedFraction(a! + 18 + 1)
  expect(f).toBeGreaterThan(0.2)
  expect(f).toBeLessThanOrEqual(0.26)
})
