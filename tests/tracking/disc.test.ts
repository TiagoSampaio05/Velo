import { describe, expect, test } from 'vitest'
import { detectDisc, findDisc, scaleFromDisc } from '../../src/tracking/disc'
import type { GrayFrame } from '../../src/tracking/manager'
import { rng } from './synth'

/** Disco de raio R (cinzento escuro com anel claro) sobre fundo texturizado; ocl = retângulo a tapar. */
function plate(cx: number, cy: number, R: number, ocl?: [number, number, number, number]): GrayFrame {
  const w = 480, h = 360, g = new Float32Array(w * h), n = rng(5)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - cx, y - cy)
    let v = 110 + n() * 12 + 10 * Math.sin(x / 9)
    if (d <= R) v = d > R * 0.7 ? 40 : 25
    if (ocl && x >= ocl[0] && x < ocl[1] && y >= ocl[2] && y < ocl[3]) v = 110 + n() * 12
    g[y * w + x] = v
  }
  return { g, w, h }
}

/** Disco de raio exato R com bordo suavizado (supersampling 4×4), baixo contraste, miolo e anel interior que concorrem com o rebordo. */
function softPlate(cx: number, cy: number, R: number): GrayFrame {
  const w = 640, h = 480, g = new Float32Array(w * h), n = rng(11), S = 4
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let inside = 0, core = 0
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const d = Math.hypot(x + (i + 0.5) / S - 0.5 - cx, y + (j + 0.5) / S - 0.5 - cy)
      if (d <= R) inside++
      if (d <= 10) core++
    }
    const d0 = Math.hypot(x - cx, y - cy)
    const ring = d0 > 54 && d0 < 56 ? -25 : 0
    g[y * w + x] = 55 + n() * 12 + (inside / (S * S)) * (34 + ring) + (core / (S * S)) * 110
  }
  return { g, w, h }
}

describe('detectDisc', () => {
  test('rebordo suave e pouco contrastado, com miolo e anel: raio a menos de 0,5% (~0,4 px)', () => {
    const d = findDisc(softPlate(320, 260, 75), 19, 144)!
    expect(Math.hypot(d.x - 320, d.y - 260)).toBeLessThan(0.5)
    expect(Math.abs(d.r / 75 - 1)).toBeLessThan(0.005)
  })
  test('encontra um disco de 150 px de diâmetro com erro < 1 px no centro e < 1% no raio', () => {
    const d = detectDisc(plate(230.3, 170.6, 75), 40, 110)!
    expect(Math.hypot(d.x - 230.3, d.y - 170.6)).toBeLessThan(1)
    expect(Math.abs(d.r / 75 - 1)).toBeLessThan(0.01)
    expect(d.coverage).toBeGreaterThan(0.9)
  })
  test('com ~1/4 do disco tapado ainda o encontra, com cobertura menor', () => {
    const d = detectDisc(plate(230, 170, 75, [230, 320, 80, 175]), 40, 110)!
    expect(Math.hypot(d.x - 230, d.y - 170)).toBeLessThan(1.5)
    expect(Math.abs(d.r / 75 - 1)).toBeLessThan(0.02)
    expect(d.coverage).toBeLessThan(0.85)
  })
  test('findDisc (duas passagens) dá o mesmo resultado, também com o disco tapado', () => {
    const d = findDisc(plate(230.3, 170.6, 75), 40, 110)!
    expect(Math.hypot(d.x - 230.3, d.y - 170.6)).toBeLessThan(1)
    expect(Math.abs(d.r / 75 - 1)).toBeLessThan(0.01)
    const o = findDisc(plate(230, 170, 75, [230, 320, 80, 175]), 40, 110)!
    expect(Math.hypot(o.x - 230, o.y - 170)).toBeLessThan(2)
  })
  test('autocalibração: 150 px de diâmetro = 45 cm → 0,003 m/px', () => {
    expect(scaleFromDisc(75)).toBeCloseTo(0.003, 9)
  })
  test('imagem sem contornos devolve null', () => {
    expect(detectDisc({ g: new Float32Array(100 * 100).fill(80), w: 100, h: 100 }, 10, 30)).toBeNull()
  })
})
