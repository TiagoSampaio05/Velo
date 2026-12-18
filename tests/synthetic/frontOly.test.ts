import { describe, expect, test } from 'vitest'
import { FRONT_OLY_PERSPECTIVE, FRONT_OLY_VARIANTS, makeClip, type Variant } from './render'
import { measureFront } from './measureFront'

/**
 * Olímpicos de frente (EXPERIMENTAL), sintético: câmara lenta de 120 fps lida a 30 (fator 4), disco de 90 px, puxão de 1,10 m com
 * pico de 2,2 m/s e receção 20 cm abaixo da altura máxima; variantes com arrasto vertical nos frames rápidos, aproximação à câmara
 * de ±15 cm a 4 m, inclinação de 2 cm e um disco tapado. Critérios: pico a menos de 5% e altura máxima a menos de 4% (2 cm em 50 cm,
 * o mesmo que de lado nos testes sintéticos), descida para baixo da barra ±2 cm, inclinação ±1 cm, sem pedir ajuda.
 * Sem vídeo real de frente: isto só mostra que o caminho funciona em sintéticos, não que é preciso.
 */
const run = (ex: 'arranque' | 'metida' | 'arremesso', v: Variant) => {
  const clip = makeClip(ex, v)
  const m = measureFront(clip, ex)
  const mo = clip.motion.oly!, exp = clip.motion.expected[0]!
  // máximo analítico de |inclinação| nas janelas do puxão e da receção (cm)
  const maxTilt = (a: number, b: number) => { let x = 0; for (let t = a; t <= b; t += 0.005) x = Math.max(x, Math.abs(clip.tiltAt(t))); return x * 100 }
  const expTiltPull = maxTilt(0.5, 0.5 + exp.dur), expTiltCatch = maxTilt(0.5 + exp.dur, 0.5 + exp.dur + 0.5)
  if (m.oly) console.log(`${ex} · ${v.name}: pico ${m.oly.peak.toFixed(3)} (${exp.peak.toFixed(3)}) · altura máx ${(m.oly.maxHeight * 100).toFixed(1)} cm (110) · receção ${(m.oly.catchHeight * 100).toFixed(1)} cm · descida ${(m.oly.catchDrop * 100).toFixed(1)} cm (20) · t pico ${m.oly.tPeak.toFixed(2)} s · inclinação puxão ${m.oly.tiltPull.toFixed(2)} (${expTiltPull.toFixed(2)}) receção ${m.oly.tiltCatch.toFixed(2)} (${expTiltCatch.toFixed(2)}) cm · ${(m.trackMs / m.track.length).toFixed(0)} ms/frame`)
  return { clip, m, mo, exp, expTiltPull, expTiltCatch }
}

for (const ex of ['arranque', 'metida', 'arremesso'] as const) {
  describe(`sintético de frente: ${ex}`, () => {
    for (const v of FRONT_OLY_VARIANTS) {
      test(v.name, () => {
        const { m, mo, exp, expTiltPull, expTiltCatch } = run(ex, v)
        expect(m.detected, 'deteção dos dois discos').not.toBeNull()
        expect(m.helpAt, 'pediu ajuda').toBeNull()
        expect(m.track.filter(p => p.state !== 'good').length, 'frames sem confiança').toBeLessThan(0.1 * m.track.length)
        expect(m.reps, 'repetições').toHaveLength(1)
        const o = m.oly!
        expect(Math.abs(o.peak - exp.peak) / exp.peak, 'pico').toBeLessThan(0.05)
        expect(Math.abs(o.maxHeight - mo.maxHeight) / mo.maxHeight, 'altura máxima').toBeLessThan(0.04)
        expect(Math.abs(o.catchDrop - mo.catchDrop), 'descida para baixo da barra (m)').toBeLessThan(0.02)
        expect(Math.abs(o.catchHeight - (mo.maxHeight - mo.catchDrop)) / mo.maxHeight, 'altura da receção').toBeLessThan(0.04)
        expect(Math.abs(o.tPeak - exp.dur / 2), 'tempo até ao pico (s)').toBeLessThan(0.06)
        expect(Math.abs(o.tiltPull - expTiltPull), 'inclinação no puxão (cm)').toBeLessThan(1)
        expect(Math.abs(o.tiltCatch - expTiltCatch), 'inclinação na receção (cm)').toBeLessThan(1)
        if (v.hideLeft) expect(m.track.filter(p => p.back).length, 'frames seguidos só pelo disco da direita').toBeGreaterThan(0)
      }, 120_000)
    }
    // Com perspetiva a sério a escala da calibração não corrige a aproximação à câmara: o pico sai ~7% acima. Falha conhecida (ver docs/PLANO.md); o critério de 5% não se afrouxa.
    test('perspetiva completa: descida e inclinação ficam certas, sem pedir ajuda', () => {
      const { m, mo, expTiltPull, expTiltCatch } = run(ex, FRONT_OLY_PERSPECTIVE)
      expect(m.helpAt).toBeNull()
      expect(Math.abs(m.oly!.catchDrop - mo.catchDrop), 'descida (m)').toBeLessThan(0.02)
      expect(Math.abs(m.oly!.tiltPull - expTiltPull), 'inclinação no puxão (cm)').toBeLessThan(1)
      expect(Math.abs(m.oly!.tiltCatch - expTiltCatch), 'inclinação na receção (cm)').toBeLessThan(1)
    }, 120_000)
    test.fails('perspetiva completa: pico a menos de 5% (conhecido a falhar)', () => {
      const { m, exp } = run(ex, FRONT_OLY_PERSPECTIVE)
      expect(Math.abs(m.oly!.peak - exp.peak) / exp.peak).toBeLessThan(0.05)
    }, 120_000)
  })
}
