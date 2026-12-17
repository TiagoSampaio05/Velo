import { describe, expect, test } from 'vitest'
import { Tracker } from '../../src/tracking/manager'
import { frame, type Opts } from './synth'

/** Trajetória conhecida: 100 frames, o disco desce 2 px/frame (e oscila 1 px em x). */
const pos = (i: number) => ({ x: 120 + 0.6 * Math.sin(i / 7) * 3, y: 60 + 2 * i })
const FPS = 60

function run(opts: (i: number) => Opts, n = 60) {
  const p0 = pos(0)
  const tr = Tracker.start(frame(p0.x, p0.y, opts(0)), p0.x, p0.y, 0)!
  const statuses: string[] = []
  for (let i = 1; i < n; i++) {
    const p = pos(i)
    statuses.push(tr.step(frame(p.x, p.y, opts(i)), i / FPS).status)
  }
  return { tr, statuses }
}
const maxErr = (tr: Tracker) => Math.max(...tr.samples.map(s => { const p = pos(Math.round(s.t * FPS)); return Math.hypot(s.x - p.x, s.y - p.y) }))

describe('Tracker (frames sintéticos, trajetória conhecida)', () => {
  test('frames limpos: segue todos com erro < 1 px e confiança alta', () => {
    const { tr, statuses } = run(i => ({ seed: i }))
    expect(statuses.every(s => s === 'ok')).toBe(true)
    expect(tr.samples).toHaveLength(60)
    expect(maxErr(tr)).toBeLessThan(1)
    expect(Math.min(...tr.samples.map(s => s.conf))).toBeGreaterThan(0.8)
  })

  test('desfocagem de movimento (12 px): continua a seguir', () => {
    const { tr, statuses } = run(i => ({ seed: i, blur: 12 }))
    expect(statuses.filter(s => s === 'miss' || s === 'help')).toHaveLength(0)
    expect(maxErr(tr)).toBeLessThan(3)
  })

  test('faixas de luz a piscar e ruído forte: continua a seguir', () => {
    const { tr, statuses } = run(i => ({ seed: i, noise: 25, flicker: i % 2 ? 15 : -15 }))
    expect(statuses.filter(s => s === 'help')).toHaveLength(0)
    expect(maxErr(tr)).toBeLessThan(3)
  })

  test('oclusão de 5 frames: recupera sozinho, sem pedir ajuda, e volta ao sítio certo', () => {
    const { tr, statuses } = run(i => ({ seed: i, occluded: i >= 20 && i < 25 }))
    expect(statuses).not.toContain('help')
    expect(statuses).toContain('miss')
    expect(statuses).toContain('recovered')
    expect(maxErr(tr)).toBeLessThan(1)
    expect(tr.last.state === 'good' || tr.last.state === 'recovered').toBe(true)
  })

  test('alvo desaparece de vez: pede ajuda depois de missesBeforeHelp frames', () => {
    const { statuses } = run(i => ({ seed: i, occluded: i >= 20 }), 50)
    expect(statuses).toContain('help')
    expect(statuses.indexOf('help')).toBe(19 + 11)
  })

  test('resume: depois de pedir ajuda, tocar no alvo retoma o seguimento', () => {
    const p0 = pos(0)
    const tr = Tracker.start(frame(p0.x, p0.y), p0.x, p0.y, 0)!
    for (let i = 1; i < 15; i++) tr.step(frame(0, 0, { occluded: true }), i / FPS)
    const p = pos(30)
    expect(tr.resume(frame(p.x, p.y), p.x, p.y, 30 / FPS)).toBe(true)
    expect(tr.consecutiveMisses).toBe(0)
    const q = pos(31)
    expect(tr.step(frame(q.x, q.y), 31 / FPS).status).toBe('ok')
  })

  test('alvo na borda não arranca', () => {
    expect(Tracker.start(frame(100, 100), 3, 3, 0)).toBeNull()
  })

  test('o mesmo instante duas vezes não duplica amostras', () => {
    const { tr } = run(i => ({ seed: i }), 5)
    const n = tr.samples.length
    tr.step(frame(0, 0), tr.last.t)
    expect(tr.samples).toHaveLength(n)
  })
})
