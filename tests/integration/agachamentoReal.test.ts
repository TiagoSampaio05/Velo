import { beforeAll, describe, expect, test } from 'vitest'
import { analyseLift } from '../../src/analysis/lift'
import type { Sample } from '../../src/analysis/trajectory'
import { findDisc, pairOf, scaleFromDisc } from '../../src/tracking/disc'
import { confirmPair } from '../../src/tracking/pair'
import { discFlattening } from '../../src/tracking/ellipse'
import { DiscTracker } from '../../src/tracking/discTracker'
import type { TrackSample } from '../../src/tracking/manager'
import { canDecode, compressedCopy, decode, framesAfter } from './frames'

/**
 * Primeiro vídeo de ginásio: agachamento, 70 kg (barra e 2 discos vermelhos de 45 cm), 60 fps, 1920×1080, 1 repetição
 * (`test-videos/`, git-ignored: sem o vídeo, ou sem python3 com OpenCV, o teste salta). Referência medida à parte (±15%):
 * deslocamento ~61 cm (centro do disco seguido à parte, ±5%; os 55 cm da 1.ª estimativa estavam errados), VMP 0,45–0,55 m/s, descida a ~−1 m/s. A Velo 0.3.0 não detetava o disco (rebordo vermelho sobre
 * fundo castanho: quase invisível no cinzento), perdia o seguimento e tomava o anel interior escuro (~40% do diâmetro)
 * pelo disco: escala 2,4× e deslocamento de 134 cm. Há ainda o disco do outro lado da barra, deslocado a partir de ~1,5 s.
 */
const NAME = 'agachamento-real-70kg-60fps.mov'

/** Corre uma vez o caminho da app (deteção do disco, seguimento, análise) e guarda o que os testes vão medir. */
function run(name: string) {
  const v = decode(name, 0, 10)
  const f0 = v.frame(0)
  const side = Math.max(v.w, v.h)
  const disc = findDisc(f0, Math.max(12, Math.round(side * 0.03)), Math.round(side * 0.3))!
  const flat = discFlattening(f0, disc.x, disc.y, disc.r, disc.back)
  const single = pairOf(disc), pair = confirmPair(disc, framesAfter(v)) // um frame / vários frames (~0,5 s)
  const tr = DiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r, {}, pair)!
  const track: TrackSample[] = [tr.last]
  let misses = 0, helpAt: number | null = null
  for (let i = 1; i < v.times.length; i++) {
    const r = tr.step(v.frame(i), v.times[i]!)
    if (r.status === 'help') { helpAt = i; break }
    if (r.status === 'miss') misses++
    else track.push(r.sample)
  }
  const frames = v.times.length
  v.dispose()
  const samples: Sample[] = track.map(p => ({ t: p.t, x: p.x, y: p.y }))
  const res = analyseLift(samples, scaleFromDisc(disc.r, 0.45), 1, 'agach', 70)
  if ('err' in res) throw new Error(res.err)
  // frames sem confiança: falhas (sem medida) e medidas duvidosas ou recuperadas, como nos Resultados
  const low = misses + track.filter(p => p.state !== 'good').length
  console.log(`agachamento real: disco r ${disc.r.toFixed(1)} px, ${frames} frames, ${misses} sem medida, ${low} sem confiança (${((100 * low) / frames).toFixed(1)}%), recuperados pelo disco de trás em ${track.filter(p => p.back).length} frames, par ${single ? 'visto' : 'não visto'} num frame, ${pair ? 'confirmado' : 'não confirmado'} em vários, ${tr.pair ? (pair ? 'em uso' : 'aprendido a seguir') : 'nenhum no fim'}, achatamento ${flat === null ? 'n/d' : (100 * flat).toFixed(1) + '%'}; ` +
    res.reps.map(r => `disp ${(r.disp * 100).toFixed(1)} cm, VM ${r.mv.toFixed(2)}, VMP ${r.mpv.toFixed(2)}, pico ${r.pv.toFixed(2)} m/s`).join(' | '))
  return { disc, frames, low, helpAt, reps: res.reps, single, pair, final: tr.pair }
}

// o original, uma cópia comprimida (720p, ~2 Mb/s) e a cópia a ~0,4 Mb/s (crf 27, 720p) da revisão do Tiago, com os mesmos critérios
const CRF27 = 'agachamento-real-70kg-crf27-720p.mp4'
for (const [name, comp] of [[NAME, false], [compressedCopy(NAME), true], [CRF27, true]] as const) describe.skipIf(!name || !canDecode(name))(`agachamento real, 70 kg, 60 fps, disco vermelho${comp ? ' (cópia comprimida)' : ''}`, () => {
  let m: ReturnType<typeof run>
  beforeAll(() => { m = run(name) }, 300_000)

  test('deteta o disco inteiro (45 cm), não o miolo escuro nem o anel interior', () => {
    // ~113 px de diâmetro a 720 px de largura; o miolo escuro tem ~45 px
    expect(m.disc.coverage).toBeGreaterThan(0.8)
    expect(m.disc.r * 2).toBeGreaterThan(105)
    expect(m.disc.r * 2).toBeLessThan(121)
    expect(Math.hypot(m.disc.x - 328, m.disc.y - 99)).toBeLessThan(8)
  })

  // Até 2026-12-22 este teste exigia um par: era um disco arrumado no suporte ao fundo, confirmado por a barra estar parada (RESULTADOS.md)
  test('nem a camisola nem o disco arrumado no suporte passam por disco de trás', () => {
    expect(m.pair).toBeNull()
    expect(m.final).toBeNull()
  })

  test('segue o disco até ao fim sem pedir ajuda', () => { expect(m.helpAt).toBeNull() })

  // Era conhecido a falhar nas cópias comprimidas (17,6% e 22,9% de frames sem confiança): o limiar de arestas vinha do recorte e não
  // do frame inteiro, ver docs/PLANO.md (2026-12-18).
  test('menos de 10% de frames sem confiança', () => { expect(m.low / m.frames).toBeLessThan(0.1) })

  test('1 repetição contada, com VMP entre 0,42 e 0,6 m/s', () => {
    expect(m.reps).toHaveLength(1)
    expect(m.reps[0]!.mpv).toBeGreaterThan(0.42)
    expect(m.reps[0]!.mpv).toBeLessThan(0.6)
  })

  test('deslocamento entre 56 e 68 cm', () => {
    expect(m.reps[0]!.disp).toBeGreaterThan(0.56)
    expect(m.reps[0]!.disp).toBeLessThan(0.68)
  })
})
