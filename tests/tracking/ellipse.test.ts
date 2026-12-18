import { describe, expect, test } from 'vitest'
import { discFlattening } from '../../src/tracking/ellipse'
import { makeClip } from '../synthetic/render'

/** Disco desenhado como elipse (eixos A e B, rodada de phi) com rebordo escuro, sobre fundo claro. */
function ellipseImage(A: number, B: number, phi: number, w = 400, h = 400, back?: { dx: number; dy: number; r: number }) {
  const g = new Float32Array(w * h)
  const c = Math.cos(phi), s = Math.sin(phi)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - 200, dy = y - 200
    const u = (dx * c + dy * s) / A, v = (-dx * s + dy * c) / B
    const d = Math.hypot(u, v) // 1 = rebordo
    g[y * w + x] = d < 1 ? (d > 0.93 ? 40 : 120) : 200
    if (back && d >= 1) { // o disco de trás, redondo, por trás do da frente
      const e = Math.hypot(dx - back.dx, dy - back.dy) / back.r
      if (e < 1) g[y * w + x] = e > 0.93 ? 0 : 120
    }
  }
  return { g, w, h }
}

describe('achatamento do disco (ajuste de elipse)', () => {
  for (const [flat, phi] of [[0, 0], [0.05, 0.3], [0.1, 1.0], [0.15, 2.0], [0.25, 0.7]] as const)
    test(`achatamento ${flat * 100}% (rodado ${phi} rad) medido com erro < 2 pontos`, () => {
      const A = 100, B = A * (1 - flat)
      const m = discFlattening(ellipseImage(A, B, phi), 200, 200, 0.5 * (A + B))
      expect(m).not.toBeNull()
      expect(Math.abs(m! - flat)).toBeLessThan(0.02)
    })
  test('o disco do banco sintético (círculo) dá menos de 3%', () => {
    const clip = makeClip('agach', { name: 'base' })
    const f = clip.frame(0)
    const m = discFlattening({ g: f.g, w: f.w, h: f.h }, clip.disc0.x, clip.disc0.y, clip.disc0.r)
    expect(m).not.toBeNull()
    expect(m!).toBeLessThan(0.03)
  })
  test('sem contorno (imagem lisa): null', () => {
    expect(discFlattening({ g: new Float32Array(200 * 200).fill(100), w: 200, h: 200 }, 100, 100, 40)).toBeNull()
  })
  test('dois discos redondos sobrepostos: com o de trás dá menos de 5%', () => {
    const back = { dx: 55, dy: 40, r: 93 }, img = ellipseImage(100, 100, 0, 400, 400, back)
    const m = discFlattening(img, 200, 200, 100, { x: 200 + back.dx, y: 200 + back.dy, r: back.r })
    expect(m).not.toBeNull()
    expect(m!).toBeLessThan(0.05)
  })
  test('disco elíptico (26°, ~10%) com o de trás ao lado: continua a dar ~10%', () => {
    const A = 100, B = 90, back = { dx: 70, dy: 45, r: 88 }
    const m = discFlattening(ellipseImage(A, B, 0.6, 400, 400, back), 200, 200, 0.5 * (A + B), { x: 200 + back.dx, y: 200 + back.dy, r: back.r })
    expect(m).not.toBeNull()
    expect(Math.abs(m! - 0.1)).toBeLessThan(0.03)
  })
})
