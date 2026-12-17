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

describe('detectDisc', () => {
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
