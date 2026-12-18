import { describe, expect, test } from 'vitest'
import { FRONT_VARIANTS, makeClip } from './render'
import { measureFront } from './measureFront'

/**
 * Vista de frente, sintético: dois discos de perfil (retângulos altos e estreitos) nas pontas da barra, com o corpo do atleta entre
 * eles. Os mesmos picos e VM que de lado, com a mesma tolerância (5%; deslocamento a menos de 2 cm), sem pedir ajuda.
 * Sem vídeo real de frente: isto só mostra que o caminho funciona em sintéticos, não que é preciso.
 */
for (const ex of ['agach', 'meioAgach', 'supino'] as const) {
  describe(`sintético de frente: ${ex}`, () => {
    for (const v of FRONT_VARIANTS) {
      test(v.name, () => {
        const clip = makeClip(ex, v)
        const m = measureFront(clip, ex)
        const exp = clip.motion.expected
        console.log(`${ex} · ${v.name}: ` + m.reps.map((r, i) => `VM ${r.mv.toFixed(3)} pico ${r.pv.toFixed(3)} desl ${(r.disp * 100).toFixed(1)} cm inclinação ${(m.tiltMax[i]! / 10).toFixed(1)} cm`).join(' | ') + ` · ${(m.trackMs / m.track.length).toFixed(0)} ms/frame`)
        // deteção automática dos dois discos, um de cada lado
        expect(m.detected, 'deteção dos dois discos').not.toBeNull()
        const { left, right } = m.detected!
        for (const [b, t] of [[left, clip.front!.l], [right, clip.front!.r]] as const) {
          expect(Math.hypot(b.x - t.x, b.y - t.y), 'centro do disco (px)').toBeLessThan(6)
          expect(Math.abs(b.h / t.h - 1), 'altura do disco').toBeLessThan(0.05)
        }
        expect(left.x).toBeLessThan(right.x)
        expect(m.helpAt, 'pediu ajuda').toBeNull()
        expect(m.track.filter(p => p.state !== 'good').length, 'frames sem confiança').toBeLessThan(0.1 * m.track.length)
        expect(m.reps, 'repetições').toHaveLength(exp.length)
        m.reps.forEach((r, i) => {
          expect(Math.abs(r.mv - exp[i]!.vm) / exp[i]!.vm, `VM rep ${i + 1}`).toBeLessThan(0.05)
          expect(Math.abs(r.pv - exp[i]!.peak) / exp[i]!.peak, `pico rep ${i + 1}`).toBeLessThan(0.05)
          expect(Math.abs(r.disp - exp[i]!.disp), `deslocamento rep ${i + 1}`).toBeLessThan(0.02)
          // inclinação: ±3 cm de diferença esquerda/direita na variante inclinada (máximo ~30 mm), nada nas outras
          if (v.frontTiltCm) expect(Math.abs(m.tiltMax[i]! - 10 * v.frontTiltCm), `inclinação rep ${i + 1} (mm)`).toBeLessThan(6)
          else expect(m.tiltMax[i]!, `sem inclinação rep ${i + 1} (mm): ruído da medida`).toBeLessThan(10)
        })
        if (v.hideLeft) expect(m.track.filter(p => p.back).length, 'frames seguidos só pelo disco da direita').toBeGreaterThan(0)
      })
    }
  })
}
