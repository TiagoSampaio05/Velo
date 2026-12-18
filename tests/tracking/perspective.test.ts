import { expect, test } from 'vitest'
import type { TrackSample } from '../../src/tracking/manager'
import { perspectiveCorrect, scaleFactors } from '../../src/tracking/perspective'

/** Barra de 0 a 0,8 m em 1 s, discos de 0,45 m que passam de 90 px a 93,4 px (aproximação de ±3,75%), câmara nivelada com o eixo a meio (yc = 240 px). */
function series(withHeights: (i: number) => boolean) {
  const yc = 240, h0 = 90, s = 0.45 / h0, Y0 = -0.9 // a barra começa 0,9 m abaixo do eixo ótico
  const cal = { yc, y0l: 0, y0r: 0, sl: s, sr: s, hl0: h0, hr0: h0 }
  const out: TrackSample[] = []; const truth: number[] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, Z = 0.8 * (1 - Math.cos(Math.PI * t)) / 2 // altura acima do início (m)
    const h = h0 * (1 + 0.0375 * Math.sin(Math.PI * t)) // aproxima-se e volta
    const y = yc - (Y0 + Z) * h / 0.45
    if (i === 0) { cal.y0l = cal.y0r = y }
    truth.push(Z * 1000)
    out.push({ t, x: 0, y: 0, conf: 1, state: 'good', tilt: 0, px: { lx: 100, ly: y, rx: 200, ry: y }, ...(withHeights(i) ? { hl: h, hr: h } : {}), ...(i === 0 ? { cal } : {}) })
  }
  return { out, truth }
}

test('com a escala da calibração a altura sai errada; a correção recupera-a a menos de 5 mm', () => {
  const { out, truth } = series(() => true)
  const naive = out.map(p => (out[0]!.px!.ly - p.px!.ly) * (0.45 / 90) * 1000)
  expect(Math.max(...naive.map((z, i) => Math.abs(z - truth[i]!)))).toBeGreaterThan(20) // sem correção: > 2 cm de erro
  const fixed = perspectiveCorrect(out).map(p => -p.y)
  expect(Math.max(...fixed.map((z, i) => Math.abs(z - truth[i]!)))).toBeLessThan(5)
})

test('frames com arrasto (sem altura medida) interpolam entre os nítidos', () => {
  const { truth } = series(i => i < 15 || i > 45) // o meio é o puxão rápido
  const clean = series(i => i < 15 || i > 45).out
  const k = scaleFactors(clean)
  expect(k[0]).toBeCloseTo(1, 2)
  expect(k[30]!).toBeGreaterThan(1) // interpolado entre dois frames nítidos
  const fixed = perspectiveCorrect(clean).map(p => -p.y)
  expect(Math.max(...fixed.map((z, i) => Math.abs(z - truth[i]!)))).toBeLessThan(15)
})

test('sem calibração ou sem frames nítidos nada muda', () => {
  const { out } = series(() => false)
  expect(scaleFactors(out).every(k => k === 1)).toBe(true)
  const noCal = out.map(p => { const { cal: _c, ...q } = p; return q })
  expect(perspectiveCorrect(noCal)).toBe(noCal)
})
