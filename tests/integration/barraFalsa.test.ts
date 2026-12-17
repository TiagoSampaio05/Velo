import { describe, expect, test } from 'vitest'
import { analyseLift } from '../../src/analysis/lift'
import type { Sample } from '../../src/analysis/trajectory'
import { findDisc, scaleFromDisc } from '../../src/tracking/disc'
import { DiscTracker } from '../../src/tracking/discTracker'
import type { TrackSample } from '../../src/tracking/manager'
import { canDecode, decode } from './frames'

/**
 * "Barra falsa": sinal de trânsito redondo de 70 cm movido à mão, iPhone 12, 60 fps, de lado (`test-videos/`, git-ignored:
 * sem o vídeo, ou sem python3 com OpenCV, o teste salta). O sinal roda ao mexer e a faixa branca do meio engana a NCC:
 * a Velo 0.1.0 dava 6 "repetições" de 14 cm. Referência (demo v1, alvo no autocolante): 2 subidas, deslocamento 73 e 77 cm,
 * VM 0,79 e 0,89 m/s, pico 1,30 e 1,61 m/s. Escala: o diâmetro do sinal (70 cm) medido pela deteção do disco.
 */
const NAME = 'barra-falsa-sinal-60fps.mov'

describe.skipIf(!canDecode(NAME))('barra falsa (sinal de 70 cm), seguimento pelo contorno do disco', () => {
  test('2 subidas, deslocamento 65–85 cm, VM a menos de 15% da referência, sem saltos', () => {
    const v = decode(NAME, 0, 100)
    const f0 = v.frame(0)
    const side = Math.max(v.w, v.h)
    const disc = findDisc(f0, Math.round(side * 0.03), Math.round(side * 0.3))!
    expect(disc.coverage).toBeGreaterThan(0.8)
    const mPerPx = scaleFromDisc(disc.r, 0.7)
    expect(disc.r * 2).toBeGreaterThan(165) // ~175 px: o disco certo, não o miolo
    expect(disc.r * 2).toBeLessThan(185)

    const tr = DiscTracker.start(f0, disc.x, disc.y, v.times[0]!, disc.r)!
    const track: TrackSample[] = [tr.last]
    for (let i = 1; i < v.times.length; i++) {
      const r = tr.step(v.frame(i), v.times[i]!)
      if (r.status === 'help') throw new Error(`pediu ajuda no frame ${i}`)
      if (r.status !== 'miss') track.push(r.sample)
    }
    v.dispose()
    // sem saltos: nenhum salto de posição acima de 0,2 raios entre frames (o NCC dava saltos de dezenas de px)
    const maxJump = Math.max(...track.slice(1).map((p, i) => Math.hypot(p.x - track[i]!.x, p.y - track[i]!.y)))
    expect(maxJump).toBeLessThan(0.2 * disc.r)
    expect(track.filter(p => p.conf < 0.45).length).toBeLessThan(track.length * 0.05)

    const samples: Sample[] = track.map(p => ({ t: p.t, x: p.x, y: p.y }))
    const res = analyseLift(samples, mPerPx, 1, 'agach', 20)
    if ('err' in res) throw new Error(res.err)
    console.log('barra falsa: ' + res.reps.map(r => `disp ${(r.disp * 100).toFixed(0)} cm, VM ${r.mv.toFixed(2)}, pico ${r.pv.toFixed(2)} m/s`).join(' | '))

    expect(res.reps).toHaveLength(2)
    for (const r of res.reps) {
      expect(r.disp).toBeGreaterThan(0.65)
      expect(r.disp).toBeLessThan(0.85)
    }
    const ref = [0.79, 0.89]
    res.reps.forEach((r, i) => expect(Math.abs(r.mv - ref[i]!) / ref[i]!).toBeLessThan(0.15))
  }, 300_000)
})
