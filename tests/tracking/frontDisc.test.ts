import { expect, test } from 'vitest'
import { detectFrontDiscs, findFrontBox, frontRange } from '../../src/tracking/frontDisc'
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
