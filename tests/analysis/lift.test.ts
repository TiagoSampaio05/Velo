import { describe, expect, test } from 'vitest'
import { analyseLift } from '../../src/analysis/lift'
import type { Sample } from '../../src/analysis/trajectory'

/** Agachamento sintético de reference/gen_squat_video.py: 60 fps, descida 0,85 s, pausa 0,12 s,
 *  subida de 50 cm com perfil cosseno, repouso 0,4 s. Escala 0,45 m / 150 px. */
const MPP = 0.45 / 150
function squat(ups: number[], fs = 60): Sample[] {
  const seq: Array<['s' | 'd' | 'u', number]> = [['s', 0.5]]
  for (const d of ups) seq.push(['d', 0.85], ['s', 0.12], ['u', d], ['s', 0.4])
  const depth = 0.5
  const out: Sample[] = []
  let y = 0
  for (const [kind, d] of seq) {
    const n = Math.round(d * fs)
    for (let k = 0; k < n; k++) {
      const u = k / n
      const c = (1 - Math.cos(Math.PI * u)) / 2
      const pos = kind === 'd' ? y - depth * c : kind === 'u' ? y + depth * c : y
      out.push({ t: out.length / fs, x: 320, y: 260 - pos / MPP })
    }
    if (kind === 'd') y -= depth
    if (kind === 'u') y += depth
  }
  return out
}

describe('agachamento sintético (números de referência do CLAUDE.md)', () => {
  const r = analyseLift(squat([0.95, 1.15]), MPP, 1, 'agach', 100)
  if ('err' in r) throw new Error(r.err)

  test('encontra as duas subidas', () => {
    expect(r.reps).toHaveLength(2)
  })
  test('pico 0,827 e 0,683 m/s', () => {
    expect(Math.abs(r.reps[0]!.pv - 0.827)).toBeLessThan(0.01)
    expect(Math.abs(r.reps[1]!.pv - 0.683)).toBeLessThan(0.01)
  })
  test('VM 0,526 e 0,435 m/s', () => {
    expect(Math.abs(r.reps[0]!.mv - 0.526)).toBeLessThan(0.01)
    expect(Math.abs(r.reps[1]!.mv - 0.435)).toBeLessThan(0.01)
  })
  test('a VM fica a menos de 2% do valor real', () => {
    expect(Math.abs(r.reps[0]!.mv / 0.526 - 1)).toBeLessThan(0.02)
    expect(Math.abs(r.reps[1]!.mv / 0.435 - 1)).toBeLessThan(0.02)
  })
  test('perda de velocidade = (melhor VMP − última VMP) / melhor VMP', () => {
    const [a, b] = r.reps
    expect(r.loss).toBeCloseTo(((a!.mpv - b!.mpv) / a!.mpv) * 100, 9)
    expect(r.loss).toBeGreaterThan(0)
  })
  test('poucos frames dão erro', () => {
    expect(analyseLift(squat([0.95]).slice(0, 5), MPP, 1, 'agach', 100)).toHaveProperty('err')
  })
})
