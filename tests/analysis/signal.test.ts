import { describe, expect, test } from 'vitest'
import { deriv, filtfilt, resample } from '../../src/analysis/signal'

const sine = (f: number, fs: number, n: number) => Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * f * i) / fs))
const amp = (x: number[], a: number, b: number) => Math.max(...x.slice(a, b).map(Math.abs))

describe('deriv', () => {
  test('rampa y = 2t dá v = 2 em todo o lado, extremos incluídos', () => {
    const fs = 100
    const y = Array.from({ length: 50 }, (_, i) => (2 * i) / fs)
    deriv(y, fs).forEach(v => expect(v).toBeCloseTo(2, 9))
  })
  test('parábola y = t² dá v = 2t no interior', () => {
    const fs = 200
    const y = Array.from({ length: 100 }, (_, i) => (i / fs) ** 2)
    const v = deriv(y, fs)
    for (let i = 1; i < 99; i++) expect(v[i]!).toBeCloseTo((2 * i) / fs, 9)
  })
})

describe('filtfilt', () => {
  const fs = 200, n = 1000
  test('sinal constante fica constante', () => {
    filtfilt(new Array(n).fill(3), 6, fs).forEach(v => expect(v).toBeCloseTo(3, 9))
  })
  test('1 Hz passa quase intacto com corte de 6 Hz', () => {
    expect(amp(filtfilt(sine(1, fs, n), 6, fs), 200, 800)).toBeCloseTo(1, 2)
  })
  test('40 Hz é praticamente eliminado', () => {
    expect(amp(filtfilt(sine(40, fs, n), 6, fs), 200, 800)).toBeLessThan(0.005)
  })
  test('no corte o ganho ida e volta é 0,5 (−6 dB)', () => {
    expect(amp(filtfilt(sine(6, fs, n), 6, fs), 200, 800)).toBeCloseTo(0.5, 2)
  })
  test('fase zero: o pico não se desloca', () => {
    const x = sine(1, fs, n)
    const y = filtfilt(x, 6, fs)
    const peak = (a: number[]) => a.indexOf(Math.max(...a.slice(0, 150)))
    expect(peak(y)).toBe(peak(x))
  })
  test('série curta (< 4) é devolvida tal e qual', () => {
    expect(filtfilt([1, 2, 3], 6, fs)).toEqual([1, 2, 3])
  })
})

describe('resample', () => {
  test('tempos irregulares de uma reta dão a reta numa grelha uniforme', () => {
    const T = [0, 0.011, 0.02, 0.041, 0.05, 0.08, 0.1]
    const Y = T.map(t => 5 * t + 1)
    const out = resample(T, Y, 100)
    expect(out.length).toBe(11)
    out.forEach((v, i) => expect(v).toBeCloseTo(5 * (i / 100) + 1, 9))
  })
})
