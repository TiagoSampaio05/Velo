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
  test('o corte real das duas passagens é o nominal: ganho 0,707 (−3 dB), a 6, 8 e 10 Hz e também a 30 fps', () => {
    for (const [fc, hz] of [[6, 200], [8, 200], [10, 200], [6, 60], [8, 60], [6, 30], [8, 30], [9, 30]] as const) {
      // amplitude por projeção em seno e cosseno: a 30 fps o máximo das amostras não apanha o pico do seno
      const m = hz * 20, y = filtfilt(sine(fc, hz, m), fc, hz)
      let a = 0, b = 0
      for (let i = hz * 5; i < hz * 15; i++) { const w = (2 * Math.PI * fc * i) / hz; a += y[i]! * Math.sin(w); b += y[i]! * Math.cos(w) }
      expect(Math.hypot(a, b) / (hz * 5), `${fc} Hz a ${hz} fps`).toBeCloseTo(Math.SQRT1_2, 2)
    }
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
