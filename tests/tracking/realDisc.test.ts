import { describe, expect, test } from 'vitest'
import { detectDisc, findDisc, findDiscHinted, trackDisc } from '../../src/tracking/disc'
import { DiscTracker } from '../../src/tracking/discTracker'
import type { GrayFrame } from '../../src/tracking/frame'
import { rng } from './synth'

/**
 * Casos do primeiro vídeo de ginásio (disco vermelho sobre fundo castanho, miolo escuro, outro disco do outro lado da
 * barra), reproduzidos em sintético com a resposta conhecida. O vídeo real está em `tests/integration/agachamentoReal.test.ts`.
 */
const W = 480, H = 360

interface PlateOpts { cx: number; cy: number; R: number; hub?: boolean; red?: boolean }
type Rgb = [number, number, number]

/** Imagem RGB (em 3 canais) com um ou mais discos; o primeiro que cobre o pixel ganha. Devolve cinzento e cor como a app. */
function scene(plates: PlateOpts[], bg: Rgb = [100, 105, 100], seed = 3): GrayFrame {
  const n = rng(seed)
  const g = new Float32Array(W * H), u = new Float32Array(W * H), v = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c: Rgb = bg
    for (const p of plates) {
      const d = Math.hypot(x - p.cx, y - p.cy)
      if (d > p.R) continue
      // vermelho (200, 60, 60) tem o mesmo cinzento que o fundo (~103): só a cor separa o disco do fundo
      c = p.hub && d < 0.4 * p.R ? [40, 40, 40] : p.red === false ? [30, 30, 30] : [200, 60, 60]
      break
    }
    const i = y * W + x, j = n() * 6
    g[i] = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] + j
    u[i] = c[0] - c[1] + j
    v[i] = c[2] - (c[0] + c[1]) / 2 + j
  }
  return { g, w: W, h: H, c: [u, v] }
}
const grayOnly = (f: GrayFrame): GrayFrame => ({ g: f.g, w: f.w, h: f.h })

describe('cor nas arestas do disco', () => {
  test('disco vermelho sobre fundo com o mesmo cinzento: só se encontra com a cor', () => {
    const f = scene([{ cx: 240, cy: 180, R: 60 }])
    const d = findDisc(f, 20, 110)!
    expect(d.coverage).toBeGreaterThan(0.9)
    expect(Math.hypot(d.x - 240, d.y - 180)).toBeLessThan(1.5)
    expect(Math.abs(d.r / 60 - 1)).toBeLessThan(0.02)
    const g = findDisc(grayOnly(f), 20, 110)
    expect(!g || Math.hypot(g.x - 240, g.y - 180) > 10).toBe(true) // sem cor o rebordo não se vê: se achar algo, é outra coisa
  })
})

describe('disco certo: o círculo concêntrico maior', () => {
  test('com miolo escuro de 40% do diâmetro, o disco é o círculo grande e não o miolo', () => {
    const f = scene([{ cx: 240, cy: 180, R: 60, hub: true }])
    const d = detectDisc(f, 15, 100)!
    expect(Math.abs(d.r / 60 - 1)).toBeLessThan(0.03)
  })
  test('"Toquei no miolo": com o centro indicado, fica o círculo maior à volta', () => {
    const f = scene([{ cx: 240, cy: 180, R: 60, hub: true }])
    const d = findDiscHinted(f, 12, 100, { center: { x: 242, y: 182, maxDist: 15 } })!
    expect(Math.abs(d.r / 60 - 1)).toBeLessThan(0.03)
  })
  test('"Não é este": com um ponto do rebordo, fica o círculo cujo contorno passa por aí', () => {
    const f = scene([{ cx: 240, cy: 180, R: 60, hub: true }, { cx: 100, cy: 80, R: 30 }])
    const d = findDiscHinted(f, 12, 100, { through: { x: 240 + 60, y: 180 } })!
    expect(Math.hypot(d.x - 240, d.y - 180)).toBeLessThan(2)
    expect(Math.abs(d.r / 60 - 1)).toBeLessThan(0.03)
    // ponto em cima do rebordo do disco pequeno
    const s = findDiscHinted(f, 12, 100, { through: { x: 100 + 30, y: 80 } })!
    expect(Math.abs(s.r / 30 - 1)).toBeLessThan(0.05)
    // ponto no meio do nada: nada
    expect(findDiscHinted(f, 12, 100, { through: { x: 400, y: 300 } })).toBeNull()
  })
})

describe('dois discos da mesma barra', () => {
  // o disco da frente e o do outro lado, deslocado e a aparecer por trás
  const two = () => scene([{ cx: 240, cy: 180, R: 60 }, { cx: 265, cy: 205, R: 58 }])
  test('o seguimento fica no disco da frente, perto da previsão, e não salta para o do outro lado', () => {
    const d = trackDisc(two(), 241, 181, 60, 30)!
    expect(Math.hypot(d.x - 240, d.y - 180)).toBeLessThan(2)
    expect(d.other).toBe(true)
  })
  test('sem o segundo disco não há aviso', () => {
    const d = trackDisc(scene([{ cx: 240, cy: 180, R: 60 }]), 241, 181, 60, 30)!
    expect(d.other).toBe(false)
  })
  test('o DiscTracker marca os frames em que viu o disco do outro lado', () => {
    const near = (dx: number) => scene([{ cx: 240 + dx, cy: 180 + dx / 2, R: 60 }, { cx: 258 + dx, cy: 198 + dx / 2, R: 58 }])
    const tr = DiscTracker.start(near(0), 240, 180, 0, 60, { searchFrac: 0.1 })! // 48 px, como os 43 px de uma imagem de 720
    const r = tr.step(near(2), 1 / 60)
    expect(r.status === 'ok' || r.status === 'doubtful').toBe(true)
    if (r.status === 'ok' || r.status === 'doubtful') expect(r.sample.other).toBe(true)
  })
})

describe('limites do seguimento', () => {
  test('depois de 20 frames seguidos sem confiança para e pede ajuda, em vez de procurar em todos os frames', () => {
    const good = scene([{ cx: 240, cy: 180, R: 60 }])
    const tr = DiscTracker.start(good, 240, 180, 0, 60)!
    const empty = scene([])
    const out: string[] = []
    for (let i = 1; i <= 25; i++) out.push(tr.step(empty, i / 60).status)
    expect(out.indexOf('help')).toBeGreaterThan(-1)
    expect(out.indexOf('help')).toBeLessThanOrEqual(19)
  })
  test('depois de falhas, a previsão usa o tempo: velocidade em px/s, não por amostra', () => {
    const at = (cy: number) => scene([{ cx: 240, cy, R: 60 }])
    const tr = DiscTracker.start(at(100), 240, 100, 0, 60)!
    // 6 px por frame a descer; um frame (o 3.º) sem disco, depois o disco já 18 px abaixo
    expect(tr.step(at(106), 1 / 60).status).toBe('ok')
    expect(tr.step(at(112), 2 / 60).status).toBe('ok')
    expect(tr.step(scene([]), 3 / 60).status).toBe('miss')
    const r = tr.step(at(124), 4 / 60)
    expect(r.status).toBe('ok')
    if (r.status === 'ok') expect(Math.abs(r.sample.y - 124)).toBeLessThan(2)
  })
})
