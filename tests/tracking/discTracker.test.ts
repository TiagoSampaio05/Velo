import { describe, expect, test } from 'vitest'
import { DiscTracker, jumpFactor } from '../../src/tracking/discTracker'
import type { GrayFrame } from '../../src/tracking/frame'
import { rng } from './synth'

const W = 320, H = 240, R = 40

/** Sinal sintético: fundo texturizado, rebordo escuro, miolo claro com uma faixa branca que roda (engana a NCC do miolo). */
function sign(cx: number, cy: number, angle: number, o: { hand?: boolean; seed?: number } = {}): GrayFrame {
  const g = new Float32Array(W * H)
  const bg = rng(99), nz = rng((o.seed ?? 1) + 500)
  for (let i = 0; i < g.length; i++) g[i] = 140 + bg() * 30 + nz() * 4
  const ca = Math.cos(angle), sa = Math.sin(angle)
  for (let y = Math.floor(cy - R - 3); y <= cy + R + 3; y++)
    for (let x = Math.floor(cx - R - 3); x <= cx + R + 3; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      const d = Math.hypot(x - cx, y - cy)
      if (d > R) continue
      let v = d > R - 4 ? 25 : 175
      if (d <= R - 4) {
        const across = Math.abs(-(x - cx) * sa + (y - cy) * ca), along = (x - cx) * ca + (y - cy) * sa
        if (across < 6) v = 240
        if (Math.hypot(along - 18, across - 12) < 4) v = 60 // "autocolante"
      }
      g[y * W + x] = v
    }
  if (o.hand) for (let y = Math.floor(cy - 6); y < cy + R + 6 && y < H; y++) for (let x = Math.floor(cx - R - 8); x < cx - 4; x++) if (x >= 0 && y >= 0) g[y * W + x] = 110 // mão a tapar o lado esquerdo
  return { g, w: W, h: H }
}

const path = (i: number) => ({ x: 120 + 2.5 * i, y: 120 + 35 * Math.sin(i / 12) })

describe('DiscTracker', () => {
  test('segue o disco a rodar 8°/frame e a mover-se, a menos de 1,5 px e sem pedir ajuda', () => {
    const p0 = path(0)
    const tr = DiscTracker.start(sign(p0.x, p0.y, 0), p0.x, p0.y, 0, R)!
    expect(tr).not.toBeNull()
    let worst = 0
    for (let i = 1; i < 60; i++) {
      const p = path(i)
      const r = tr.step(sign(p.x, p.y, (i * 8 * Math.PI) / 180), i / 60)
      expect(r.status).toBe('ok')
      if (r.status === 'ok') worst = Math.max(worst, Math.hypot(r.sample.x - p.x, r.sample.y - p.y))
    }
    expect(worst).toBeLessThan(1.5)
  })

  test('um salto implausível baixa a confiança (ou é rejeitado); um movimento normal não', () => {
    const run = (jump: number) => {
      const p0 = path(0)
      const tr = DiscTracker.start(sign(p0.x, p0.y, 0), p0.x, p0.y, 0, R)!
      let last: ReturnType<typeof tr.step> | null = null
      for (let i = 1; i < 30; i++) {
        const p = path(i), dx = i === 25 ? jump : 0
        last = tr.step(sign(p.x + dx, p.y, i * 0.1), i / 60)
      }
      return last!
    }
    const normal = run(0)
    expect(normal.status).toBe('ok')
    // o salto aparece no frame 25 e o disco volta à trajetória a seguir; olhamos para o próprio frame do salto
    const at25 = (jump: number) => {
      const p0 = path(0)
      const tr = DiscTracker.start(sign(p0.x, p0.y, 0), p0.x, p0.y, 0, R)!
      let r: ReturnType<typeof tr.step> = { status: 'miss' }
      for (let i = 1; i <= 25; i++) { const p = path(i); r = tr.step(sign(p.x + (i === 25 ? jump : 0), p.y, i * 0.1), i / 60) }
      return r
    }
    const small = at25(0), moderate = at25(0.18 * R), huge = at25(0.6 * R)
    expect(small.status === 'ok' && small.sample.conf).toBeGreaterThan(0.9)
    expect(moderate.status).toBe('doubtful') // salto de 0,18 raios: aceite mas com confiança baixa (≈ 0,35)
    if (moderate.status === 'doubtful') expect(moderate.sample.conf).toBeLessThan(0.45)
    expect(huge.status).toBe('miss') // 0,6 raios: fisicamente implausível, não é aceite
  })

  test('jumpFactor: 1 até ao limite plausível, 0 no impossível, linear no meio', () => {
    expect(jumpFactor(0.03, 0.05, 0.25)).toBe(1)
    expect(jumpFactor(0.3, 0.05, 0.25)).toBe(0)
    expect(jumpFactor(0.15, 0.05, 0.25)).toBeCloseTo(0.5)
  })

  test('com a mão a tapar um lado do disco continua a seguir (contorno parcial ou anel)', () => {
    const p0 = path(0)
    const tr = DiscTracker.start(sign(p0.x, p0.y, 0), p0.x, p0.y, 0, R)!
    for (let i = 1; i < 20; i++) { const p = path(i); tr.step(sign(p.x, p.y, i * 0.1), i / 60) }
    let worst = 0
    for (let i = 20; i < 40; i++) {
      const p = path(i)
      const r = tr.step(sign(p.x, p.y, i * 0.1, { hand: true }), i / 60)
      expect(r.status).not.toBe('help')
      if (r.status === 'ok' || r.status === 'doubtful' || r.status === 'recovered') worst = Math.max(worst, Math.hypot(r.sample.x - p.x, r.sample.y - p.y))
    }
    expect(worst).toBeLessThan(4)
  })

  test('start ajusta o ponto ao centro do círculo se estiver perto, e usa o ponto dado se não houver círculo', () => {
    const snapped = DiscTracker.start(sign(150, 120, 0), 155, 123, 0, R)!
    expect(Math.hypot(snapped.last.x - 150, snapped.last.y - 120)).toBeLessThan(1.5)
    const blank: GrayFrame = { g: new Float32Array(W * H).fill(100), w: W, h: H }
    const plain = DiscTracker.start(blank, 150, 120, 0, R)!
    expect(plain.last.x).toBe(150)
    expect(DiscTracker.start(blank, 150, 120, 0, 0)).toBeNull()
  })
})
