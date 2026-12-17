import { describe, expect, test } from 'vitest'
import { analyseDrop } from '../../src/analysis/dropTest'
import type { Sample } from '../../src/analysis/trajectory'
import { DROP_TEMPLATE_RADIUS, Tracker } from '../../src/tracking/manager'
import { canDecode, decode } from './frames'

/**
 * Teste de queda real (iPhone 12, câmara lenta 240 fps, ficheiro a ~30 fps, fator 8).
 * Os vídeos não estão no repositório (`test-videos/`, git-ignored): sem ele, ou sem python3 com OpenCV, o teste salta.
 * Escala: 3 folhas A4 ao alto = 0,891 m, bordas superior e inferior em ~1002 e ~1620 px no vídeo de 1920 px de altura.
 */
const NAME = 'queda-camara-lenta.mov'
const can = canDecode(NAME)

describe.skipIf(!can)('teste de queda real, câmara lenta do iPhone', () => {
  test('g = 9,81 m/s² ±5% com fator 8 e 0,891 m entre as bordas das folhas', () => {
    // frames da queda: largada por volta de t = 1,6 s; o impacto fica antes de t = 5 s
    const v = decode(NAME, 1.2, 5.0)
    const { h, times } = v
    const frameAt = v.frame
    const k = h / 1920
    const mPerPx = 0.891 / ((1620 - 1002) * k)
    // bola na mão, ainda parada: (580, 990) no vídeo de 1080×1920
    const tr = Tracker.start(frameAt(0), 580 * k, 990 * k, times[0]!, { templateRadius: DROP_TEMPLATE_RADIUS })
    expect(tr).not.toBeNull()
    const samples: Sample[] = [{ t: times[0]!, x: 580 * k, y: 990 * k }]
    for (let i = 1; i < times.length; i++) {
      const r = tr!.step(frameAt(i), times[i]!)
      if (r.status === 'help') break
      if (r.status === 'miss') continue
      samples.push({ t: r.sample.t, x: r.sample.x, y: r.sample.y })
    }
    if (process.env.DEBUG_DROP) console.log('TRAJ ' + samples.filter((_, i) => i % 3 === 0).map(p => `${p.t.toFixed(2)}:${(p.y / k).toFixed(0)}`).join(' '))
    expect(samples.length).toBeGreaterThan(60)

    const r = analyseDrop(samples, mPerPx, 8)
    if ('err' in r) throw new Error(r.err)
    console.log(`queda real: g = ${r.drop.g.toFixed(2)} m/s², erro ${r.drop.errPct.toFixed(1)}%, fator sugerido ${r.drop.suggest.toFixed(2)}, ${samples.length} frames`)
    expect(Math.abs(r.drop.errPct)).toBeLessThan(5)
    expect(r.drop.suggest).toBeGreaterThan(7.6)
    expect(r.drop.suggest).toBeLessThan(8.4)
    v.dispose()
  }, 120_000)
})
