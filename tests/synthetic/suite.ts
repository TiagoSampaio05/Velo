import { describe, expect, test } from 'vitest'
import { makeClip, VARIANTS, type ExerciseName } from './render'
import { measure } from './measure'

/**
 * Banco de vídeos sintéticos difíceis: cada variante (logótipo a rodar, desfocagem, luz a piscar, oclusão, compressão
 * forte, câmara inclinada, outro disco parado) em agachamento e supino, com a resposta calculada à mão.
 * Exige: nº de repetições certo, VM e pico a menos de 5% do valor certo, deslocamento a menos de 2 cm, sem pedir ajuda.
 * Corre em Node puro (sem vídeo nem Python), por isso também no CI.
 */
const KNOWN_FAILING = new Set<string>([])

export function defineVariantTests(ex: ExerciseName) {
  describe(`sintético difícil: ${ex}`, () => {
    for (const v of VARIANTS) {
      if (v.steps && ex === 'supino') continue // passos de saída só nos agachamentos
      if (v.pauseS && ex !== 'supino') continue // pausa no peito só no supino
      const run = KNOWN_FAILING.has(`${ex}|${v.name}`) ? test.fails : test
      run(v.name, () => {
        const clip = makeClip(ex, v)
        const m = measure(clip, ex)
        const exp = clip.motion.expected
        console.log(`${ex} · ${v.name}: ` + m.reps.map(r => `VM ${r.mv.toFixed(3)} pico ${r.pv.toFixed(3)} desl ${(r.disp * 100).toFixed(1)} cm`).join(' | ') + (m.autoCalibrated ? '' : ' (calibração manual)'))
        expect(m.helpAt, 'pediu ajuda').toBeNull()
        // o de trás quase todo escondido (deslocado menos de 0,3 raios) é um crescente de uns px: não se exige vê-lo, o comportamento é o de um só disco
        const hidden = !!v.twin && Math.hypot(v.twin.dx, v.twin.dy) < 0.3 * clip.disc0.r
        if (v.twin && v.twinFrom) {
          // o de trás só aparece a meio: não há par na calibração, e aprende-se durante o seguimento (vetor e razão certos)
          expect(m.pair, 'sem par na calibração').toBeNull()
          expect(m.finalPair, 'par aprendido durante o seguimento').not.toBeNull()
          expect(Math.hypot(m.finalPair!.dx - v.twin.dx, m.finalPair!.dy - v.twin.dy), 'vetor aprendido (px)').toBeLessThan(4)
          expect(Math.abs(m.finalPair!.ratio - v.twin.ratio), 'razão aprendida').toBeLessThan(0.04)
        } else if (v.twin && !(hidden && !m.pair)) {
          // os dois discos têm de se ver na calibração, com o vetor e a razão certos, e o alvo é o da frente
          expect(m.pair, 'disco de trás visto na calibração').not.toBeNull()
          expect(Math.hypot(m.pair!.dx - v.twin.dx, m.pair!.dy - v.twin.dy), 'vetor entre os centros (px)').toBeLessThan(4)
          expect(Math.abs(m.pair!.ratio - v.twin.ratio), 'razão dos raios').toBeLessThan(0.04)
          const first = m.track[0]!
          expect(Math.hypot(first.x - clip.disc0.x, first.y - clip.disc0.y), 'o alvo é o disco da frente').toBeLessThan(3)
          if (v.coverFront) expect(m.track.filter(p => p.back).length, 'frames recuperados pelo disco de trás').toBeGreaterThan(0)
        } else if (!v.twin) {
          expect(m.pair, 'sem falso disco de trás').toBeNull()
          expect(m.finalPair, 'sem falso disco de trás aprendido a seguir').toBeNull()
        }
        expect(m.track.filter(p => p.state !== 'good').length, 'frames sem confiança').toBeLessThan(0.1 * m.track.length)
        // dois discos iguais: a deteção automática pode apanhar o parado e o utilizador toca no certo; nas outras variantes tem de acertar sozinha
        if (!v.otherDisc) expect(m.autoCalibrated, 'deteção automática do disco').toBe(true)
        expect(m.reps, 'só as repetições verdadeiras contam').toHaveLength(exp.length)
        // as subidas que não são repetições aparecem como não contadas, com o rótulo certo; sem falsos positivos nas outras variantes
        const skipped = m.ascents.filter(a => a.contada === false)
        console.log(`   não contadas: ${skipped.map(a => `${a.rotulo} (${(a.disp * 100).toFixed(1)} cm: ${a.motivo})`).join(' | ') || '—'}`)
        if (v.unrack) expect(skipped[0]?.rotulo, 'primeira não contada').toBe('tirar da barra')
        if (v.rackEnd) expect(skipped[skipped.length - 1]?.rotulo, 'última não contada').toBe('pousar')
        if (v.steps) expect(skipped.filter(a => a.rotulo === 'ajuste').length, 'passos de saída').toBeGreaterThanOrEqual(1)
        if (v.failed) expect(skipped.map(a => a.rotulo), 'repetição falhada').toEqual(['falhada'])
        if (!v.unrack && !v.rackEnd && !v.steps && !v.failed) expect(skipped, 'sem falsos positivos').toHaveLength(0)
        m.reps.forEach((r, i) => {
          expect(Math.abs(r.mv - exp[i]!.vm) / exp[i]!.vm, `VM rep ${i + 1}`).toBeLessThan(0.05)
          expect(Math.abs(r.pv - exp[i]!.peak) / exp[i]!.peak, `pico rep ${i + 1}`).toBeLessThan(0.05)
          expect(Math.abs(r.disp - exp[i]!.disp), `deslocamento rep ${i + 1}`).toBeLessThan(0.02)
          // desce o mesmo que sobe; depois dos passos de saída o ponto mais alto é o do último passo, 4 cm acima
          expect(Math.abs(r.desc! - exp[i]!.disp - (v.steps && i === 0 ? 0.04 : 0)), `descida rep ${i + 1}`).toBeLessThan(0.02)
        })
      }, 180_000)
    }
  })
}
