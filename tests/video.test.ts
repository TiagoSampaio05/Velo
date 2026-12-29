import { expect, test } from 'vitest'
import { fpsFromTimestamps, realTime, resolveFrameTime } from '../src/video/timebase'

test('fps a partir de timestamps, ignorando uma pausa', () => {
  const ts = [0, 1 / 60, 2 / 60, 3 / 60, 1.5, 1.5 + 1 / 60, 1.5 + 2 / 60, 1.5 + 3 / 60]
  expect(fpsFromTimestamps(ts)).toBe(60)
})
test('sem intervalos válidos não assume nenhum valor', () => {
  expect(fpsFromTimestamps([0])).toBeNull()
})
test('tempo real = tempo do ficheiro / fator', () => {
  expect(realTime(8, 8)).toBe(1)
})

test('instante do frame: usa o mediaTime; sem ele, ou absurdo, usa o pedido', () => {
  expect(resolveFrameTime(1.0167, 1.0)).toBe(1.0167)
  expect(resolveFrameTime(null, 1.0)).toBe(1.0)
  expect(resolveFrameTime(Number.NaN, 1.0)).toBe(1.0)
  expect(resolveFrameTime(5, 1.0)).toBe(1.0)
})
