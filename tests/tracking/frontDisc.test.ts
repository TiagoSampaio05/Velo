import { expect, test } from 'vitest'
import { detectFrontDiscs, findFrontBox, frontRange, MIN_H_FRAC } from '../../src/tracking/frontDisc'
import { FRONT_VARIANTS, makeClip } from '../synthetic/render'

test('sem discos (frame liso com ruído): não há par', () => {
  const g = new Float32Array(640 * 480)
  for (let i = 0; i < g.length; i++) g[i] = 100 + ((i * 7919) % 13)
  const [a, b] = frontRange({ h: 480 })
  expect(detectFrontDiscs({ g, w: 640, h: 480 }, a, b)).toBeNull()
})

test('"Não é este": um toque no disco devolve a caixa certa; um toque no vazio, nada', () => {
  const clip = makeClip('agach', FRONT_VARIANTS[0]!), f = clip.frame(0), [a, b] = frontRange(f)
  const r = findFrontBox(f, { x: 492, y: 155 }, a, b)!
  expect(Math.hypot(r.x - clip.front!.r.x, r.y - clip.front!.r.y)).toBeLessThan(6)
  expect(Math.abs(r.h / clip.front!.r.h - 1)).toBeLessThan(0.05)
  expect(findFrontBox(f, { x: 60, y: 420 }, a, b)).toBeNull()
})

test('o corpo do atleta (alto, estreito e espelhado) não é tomado por um par de discos', () => {
  const clip = makeClip('supino', { name: 'corpo', view: 'frente', compress: true }), f = clip.frame(0), [a, b] = frontRange(f)
  const d = detectFrontDiscs(f, a, b)!
  expect(Math.abs(d.left.x - clip.front!.l.x)).toBeLessThan(6)
  expect(Math.abs(d.right.x - clip.front!.r.x)).toBeLessThan(6)
})

test('plausibilidade: um vídeo de lado não dá par de frente (sintético)', () => {
  const clip = makeClip('agach', { name: 'lado' }), f = clip.frame(0), [a, b] = frontRange(f)
  expect(detectFrontDiscs(f, a, b)).toBeNull()
})

test('discos pequenos demais ou afastados de mais não são um par', () => {
  const clip = makeClip('agach', FRONT_VARIANTS[0]!), f = clip.frame(0)
  expect(detectFrontDiscs(f, Math.round(f.h * 0.5), Math.round(f.h * 0.6))).toBeNull() // só procura discos enormes
  expect(MIN_H_FRAC).toBe(0.08)
})

test('janela de procura: cresce com a velocidade esperada e com o intervalo real entre frames, e encolhe com a câmara lenta', async () => {
  const { searchReach } = await import('../../src/tracking/frontDisc')
  const h = 90, s = 0.005 // disco de 90 px, 0,45 m
  const base = searchReach(h, s, 1 / 30, 1, 0)
  expect(base).toBe(27) // sem velocidade esperada: o mínimo de sempre (0,3 alturas)
  expect(searchReach(h, s, 1 / 30, 4, 3.5)).toBe(27) // 120 fps reais, lido a 30: 3,5 m/s andam ~6 px entre frames, cabe no mínimo
  const slowFile = searchReach(h, s, 1 / 30, 1, 3.5) // 30 fps reais: 3,5 m/s andam 23 px entre frames
  expect(slowFile).toBeGreaterThan(base)
  expect(searchReach(h, s, 2 / 30, 1, 3.5)).toBeGreaterThan(slowFile) // um frame saltado: o dobro do intervalo
  expect(searchReach(h, s, 1, 1, 3.5)).toBe(54) // nunca mais de 0,6 alturas
})
