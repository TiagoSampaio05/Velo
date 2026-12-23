import { describe, expect, test } from 'vitest'
import { analyseLift, type Rep } from '../../src/analysis/lift'
import { classifyAscents } from '../../src/analysis/validity'
import { MPP, motionFor } from '../synthetic/render'

/** Trajetória feita à mão: segmentos [dy, dx, n frames] lineares; devolve x, y e os índices do fim de cada segmento. */
function path(segs: Array<[number, number, number]>) {
  const x = [0], y = [0], ends: number[] = []
  for (const [dy, dx, n] of segs) {
    for (let k = 1; k <= n; k++) { x.push(x[x.length - 1]! + dx / n); y.push(y[y.length - 1]! + dy / n) }
    ends.push(y.length - 1)
  }
  return { x, y, ends }
}
const rep = (s: number, e: number, y: number[]): Rep => ({ s, e, pk: s, pe: e, mv: 0, mpv: 0, pv: 0, tpv: 0, dur: 1, disp: y[e]! - y[s]!, fm: 0, fp: 0, pm: 0, pp: 0 })
const MIN_D = 0.12

describe('regras das repetições (agachamento)', () => {
  test('duas repetições normais (descem 50 cm e sobem 50 cm) contam', () => {
    const p = path([[0, 0, 5], [-0.5, 0, 30], [0, 0, 5], [0.5, 0.02, 30], [-0.5, 0, 30], [0.5, 0.02, 30]])
    const r = classifyAscents(p, [rep(40, 70, p.y), rep(100, 130, p.y)], MIN_D)
    expect(r.every(a => a.contada !== false)).toBe(true)
  })

  test('descida: do ponto mais alto antes da repetição até ao fundo, e não a subida', () => {
    // de pé desce 50 e sobe 56 (passa 6 cm da altura de pé); desce 4, fica, e desce mais 50
    const p = path([[0, 0, 5], [-0.5, 0, 30], [0.56, 0, 30], [-0.04, 0, 10], [0, 0, 5], [-0.5, 0, 30], [0.5, 0, 30]])
    const r = classifyAscents(p, [rep(35, 65, p.y), rep(110, 140, p.y)], MIN_D)
    expect(r[0]!.disp).toBeCloseTo(0.56, 6)
    expect(r[0]!.desc).toBeCloseTo(0.5, 6)
    expect(r[1]!.desc).toBeCloseTo(0.54, 6)
  })

  test('sem descida antes (a série começa no fundo): não conta', () => {
    const p = path([[0, 0, 5], [0.5, 0, 30]])
    const [r] = classifyAscents(p, [rep(5, 35, p.y)], MIN_D)
    expect(r!.contada).toBe(false)
    expect(r!.motivo).toMatch(/Sem descida antes/)
  })

  test('descida antes com menos de 60% da subida: não conta (20% é "curta", não "sem")', () => {
    const p = path([[-0.1, 0, 10], [0, 0, 5], [0.5, 0, 30]])
    const [r] = classifyAscents(p, [rep(15, 45, p.y)], MIN_D)
    expect(r!.contada).toBe(false)
    expect(r!.motivo).toMatch(/Descida antes curta/)
    // e com 60% exatos já conta
    const q = path([[-0.3, 0, 10], [0, 0, 5], [0.5, 0, 30]])
    expect(classifyAscents(q, [rep(15, 45, q.y)], MIN_D)[0]!.contada).not.toBe(false)
  })

  test('movimento horizontal acima de 50% do vertical: não conta; abaixo conta', () => {
    const p = path([[-0.5, 0, 30], [0.5, 0.3, 30]])
    expect(classifyAscents(p, [rep(30, 60, p.y)], MIN_D)[0]!.motivo).toMatch(/movimento horizontal/)
    const q = path([[-0.5, 0, 30], [0.5, 0.2, 30]])
    expect(classifyAscents(q, [rep(30, 60, q.y)], MIN_D)[0]!.contada).not.toBe(false)
  })

  test('repetição falhada: abaixo de 80% da amplitude das outras não conta e leva o rótulo "falhada"', () => {
    const p = path([[-0.5, 0, 30], [0.5, 0, 30], [-0.2, 0, 15], [0.2, 0, 15], [-0.5, 0, 30], [0.5, 0, 30]])
    const r = classifyAscents(p, [rep(30, 60, p.y), rep(75, 90, p.y), rep(120, 150, p.y)], MIN_D)
    expect(r.map(a => a.contada !== false)).toEqual([true, false, true])
    expect(r[1]!.motivo).toMatch(/Amplitude de 40% das outras/)
    expect(r[1]!.rotulo).toBe('falhada')
  })

  test('limite dos 80%: 85% conta, 70% não (com 2 repetições compara com a outra)', () => {
    const mk = (f: number) => path([[-0.5, 0, 30], [0.5, 0, 30], [-0.5, 0, 30], [0.5 * f, 0, 30]])
    const run = (f: number) => classifyAscents(mk(f), [rep(30, 60, mk(f).y), rep(90, 120, mk(f).y)], MIN_D).map(a => a.contada !== false)
    expect(run(0.85)).toEqual([true, true])
    expect(run(0.7)).toEqual([true, false])
  })

  test('supino com pausa de 3 s parado no peito entre a descida e a subida: conta (a descida é a de antes da pausa)', () => {
    const p = path([[-0.4, 0, 60], [0, 0, 180], [0.4, 0, 50]]) // 3 s a 60 fps
    expect(classifyAscents(p, [rep(240, 290, p.y)], 0.08)[0]!.contada).not.toBe(false)
  })

  test('rótulos: tirar da barra, ajuste, pousar', () => {
    // subida curta ao início (tirar), 1 repetição, um ajuste no meio e outra repetição, e uma subida curta no fim (pousar)
    const p = path([[0.05, 0.15, 10], [0, -0.1, 5], [-0.5, 0, 30], [0.5, 0, 30], [0.05, 0.1, 10], [-0.5, 0, 30], [0.5, 0, 30], [-0.03, -0.2, 10], [0.05, -0.04, 10]])
    const [e0, , e2, e3, e4, e5, e6, e7, e8] = p.ends as [number, number, number, number, number, number, number, number, number]
    const reps = [rep(0, e0, p.y), rep(e2, e3, p.y), rep(e3, e4, p.y), rep(e5, e6, p.y), rep(e7, e8, p.y)]
    const r = classifyAscents(p, reps, MIN_D)
    expect(r.map(a => a.rotulo ?? 'conta')).toEqual(['tirar da barra', 'conta', 'ajuste', 'conta', 'pousar'])
  })
})

/** Amostras (px de vídeo, t em s) a 60 fps tiradas do perfil sintético, sem desenhar frames. */
function samples(ex: 'agach' | 'supino', v: Parameters<typeof motionFor>[1]) {
  const m = motionFor(ex, v)
  const out = []
  for (let i = 0; i < Math.floor(m.duration * 60); i++) { const t = i / 60; out.push({ t, x: m.start.x + m.xAt(t) / MPP, y: m.start.y - m.posAt(t) / MPP }) }
  return { m, out }
}

describe('analyseLift com tirar, passos e pousar', () => {
  test('agachamento: só as 2 repetições contam; as outras subidas ficam marcadas', () => {
    const { m, out } = samples('agach', { unrack: true, steps: true, rackEnd: true })
    const r = analyseLift(out, MPP, 1, 'agach', 100)
    if ('err' in r) throw new Error(r.err)
    expect(r.reps).toHaveLength(2)
    expect(r.ascents.length).toBeGreaterThan(2)
    r.reps.forEach((a, i) => expect(Math.abs(a.disp - m.expected[i]!.disp)).toBeLessThan(0.02))
    expect(r.loss).not.toBeNull()
  })

  test('olímpicos: as regras não se aplicam (nenhuma subida é marcada)', () => {
    const { out } = samples('agach', { unrack: true, big: true, rackEnd: true })
    const r = analyseLift(out, MPP, 1, 'arranque', 60)
    if ('err' in r) throw new Error(r.err)
    expect(r.ascents.every(a => a.contada === undefined)).toBe(true)
    expect(r.reps).toHaveLength(r.ascents.length)
  })
})
