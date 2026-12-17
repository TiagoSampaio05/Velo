import { expect, test } from 'vitest'
import { autoTrim, frameActivity } from '../src/analysis/autotrim'
import { makeClip, VARIANTS } from './synthetic/render'

test('corte: parado, movimento, parado → início e fim com 0,5 s de margem', () => {
  const times = Array.from({ length: 100 }, (_, i) => i * 0.1)
  const act = times.map((_, i) => (i >= 30 && i < 70 ? 8 : 1))
  const r = autoTrim(times, act, 9.9)!
  expect(r.start).toBeCloseTo(2.9 - 0.5, 5) // a atividade do intervalo 2,9–3,0 já é movimento
  expect(r.end).toBeCloseTo(6.9 + 0.5, 5)
})

test('corte: um sobressalto isolado não conta; vídeo parado, ou série curta, não dá corte', () => {
  const times = Array.from({ length: 100 }, (_, i) => i * 0.1)
  const calm = times.map(() => 1)
  expect(autoTrim(times, calm, 9.9)).toBeNull()
  const spike = times.map((_, i) => (i === 50 ? 9 : 1))
  expect(autoTrim(times, spike, 9.9)).toBeNull()
  expect(autoTrim(times.slice(0, 4), calm.slice(0, 4), 0.3)).toBeNull()
})

test('corte: margens nunca saem do vídeo', () => {
  const times = Array.from({ length: 50 }, (_, i) => i * 0.1)
  const act = times.map((_, i) => (i >= 6 && i < 45 ? 8 : 1))
  const r = autoTrim(times, act, 4.9)!
  expect(r.start).toBe(0)
  expect(r.end).toBe(4.9)
})

// vídeo sintético com 3 s parado antes e 3 s depois da série; amostras a 10 fps como na app
for (const name of ['base', 'luz a piscar', 'compressão forte', 'desfocagem de movimento']) {
  test(`corte automático em vídeo sintético (${name})`, () => {
    const clip = makeClip('agach', VARIANTS.find(v => v.name === name)!)
    const still0 = Array.from({ length: 30 }, (_, i) => i) // 0,5 s parado do início, repetido (o ruído muda de frame para frame)
    const stillN = Array.from({ length: 24 }, (_, i) => clip.n - 24 + i)
    const seq: number[] = []
    for (let k = 0; k < 6; k++) seq.push(...still0) // 3 s
    for (let i = 30; i < clip.n - 24; i++) seq.push(i)
    for (let k = 0; k < 7; k++) seq.push(...stillN) // ~2,8 s
    const motionStart = 3.0, motionEnd = (seq.length - 7 * 24) / 60 // fim do movimento
    const times: number[] = [], act: number[] = [0]
    let prev = clip.frame(seq[0]!)
    times.push(0)
    for (let k = 6; k < seq.length; k += 6) {
      const f = clip.frame(seq[k]!)
      act.push(frameActivity(prev, f, clip.disc0.x - 1.3 * clip.disc0.r, clip.disc0.x + 1.3 * clip.disc0.r))
      times.push(k / 60)
      prev = f
    }
    const r = autoTrim(times, act, seq.length / 60)!
    expect(r, 'tem de haver corte').not.toBeNull()
    expect(r.start).toBeGreaterThan(motionStart - 0.5 - 0.35)
    expect(r.start).toBeLessThan(motionStart) // não corta o início do movimento
    expect(r.end).toBeGreaterThan(motionEnd) // nem o fim
    expect(r.end).toBeLessThan(motionEnd + 0.5 + 0.35)
  }, 120_000)
}
