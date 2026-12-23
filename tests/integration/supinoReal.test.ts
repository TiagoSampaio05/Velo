import { beforeAll, describe, expect, test } from 'vitest'
import { analyseLift } from '../../src/analysis/lift'
import { findDisc, pairOf, scaleFromDisc } from '../../src/tracking/disc'
import { confirmPair } from '../../src/tracking/pair'
import { DiscTracker } from '../../src/tracking/discTracker'
import { discFlattening, FLAT_WARN } from '../../src/tracking/ellipse'
import type { TrackSample } from '../../src/tracking/manager'
import { canDecode, compressedCopy, decode, framesAfter } from './frames'

/**
 * Supino real, 55 kg (barra e 2 discos amarelos de 45 cm), 60 fps, 1080×1920 na vertical, 2 repetições, com tirar e pousar
 * a barra (`test-videos/`, git-ignored: sem o vídeo, ou sem python3 com OpenCV, o teste salta). Referência: deslocamento
 * ~48 cm (±2) por repetição. Os dois discos aparecem sobrepostos, o de trás meio tapado pelo braço. Antes de ignorar o de trás
 * o achatamento dava um falso "Disco achatado 16%".
 */
const NAME = 'supino-real-55kg-60fps.mov'

function run(name: string) {
  const v = decode(name, 0, 20)
  const f0 = v.frame(0)
  const side = Math.max(v.w, v.h)
  const disc = findDisc(f0, Math.max(12, Math.round(side * 0.03)), Math.round(side * 0.3))!
  const single = pairOf(disc), pair = confirmPair(disc, framesAfter(v)) // um frame / vários frames (~0,5 s)
  const flat = discFlattening(f0, disc.x, disc.y, disc.r, disc.back)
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
  const res = analyseLift(track.map(p => ({ t: p.t, x: p.x, y: p.y })), scaleFromDisc(disc.r, 0.45), 1, 'supino', 55)
  if ('err' in res) throw new Error(res.err)
  const low = misses + track.filter(p => p.state !== 'good').length
  console.log(`supino real: disco r ${disc.r.toFixed(1)} px, ${frames} frames, ${misses} sem medida, ${low} sem confiança (${((100 * low) / frames).toFixed(1)}%), recuperados pelo disco de trás em ${track.filter(p => p.back).length} frames, par ${single ? 'visto' : 'não visto'} num frame, ${pair ? 'confirmado' : 'não confirmado'} em vários, ${tr.pair ? (pair ? 'em uso' : 'aprendido a seguir') : 'nenhum no fim'}, achatamento ${flat === null ? 'n/d' : (100 * flat).toFixed(1) + '%'}; ` +
    res.reps.map(r => `disp ${(r.disp * 100).toFixed(1)} cm, VM ${r.mv.toFixed(2)}, VMP ${r.mpv.toFixed(2)}, pico ${r.pv.toFixed(2)} m/s`).join(' | ') +
    ' | subidas: ' + res.ascents.map(a => `${a.contada === false ? a.rotulo : 'repetição'} ${(a.disp * 100).toFixed(1)} cm`).join(', '))
  return { frames, low, helpAt, reps: res.reps, ascents: res.ascents, flat, single, pair, final: tr.pair }
}

// o original e uma cópia comprimida (720p, ~2 Mb/s), com os mesmos critérios
for (const [name, comp] of [[NAME, false], [compressedCopy(NAME), true]] as const) describe.skipIf(!name || !canDecode(name))(`supino real, 55 kg, 60 fps, discos amarelos${comp ? ' (cópia comprimida)' : ''}`, () => {
  let m: ReturnType<typeof run>
  beforeAll(() => { m = run(name) }, 300_000)

  test('segue o disco até ao fim sem pedir ajuda e com menos de 10% de frames sem confiança', () => {
    expect(m.helpAt).toBeNull()
    expect(m.low / m.frames).toBeLessThan(0.1)
  })

  test('o disco arrumado no suporte não passa por disco de trás', () => {
    // o verdadeiro disco de trás também não se confirma: está mais longe da câmara, e o vetor entre os dois muda com o movimento
    expect(m.pair).toBeNull()
    expect(m.final).toBeNull()
  })

  test('2 repetições contadas; tirar e pousar a barra não contam', () => {
    expect(m.reps).toHaveLength(2)
    // o vídeo acaba com a barra nas mãos, sem pousar: só há a subida de tirar da barra fora das repetições
    const skipped = m.ascents.filter(a => a.contada === false).map(a => a.rotulo)
    expect(skipped).toEqual(['tirar da barra'])
  })

  test('deslocamento de cada repetição entre 44 e 53 cm (referência ~48 cm)', () => {
    for (const r of m.reps) { expect(r.disp).toBeGreaterThan(0.44); expect(r.disp).toBeLessThan(0.53) }
  })

  test('disco da frente sem aviso de achatamento', () => {
    expect(m.flat).not.toBeNull()
    expect(m.flat!).toBeLessThan(FLAT_WARN)
  })
})
