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
      if ((v.steps || v.pauseS) && ex !== (v.steps ? 'agach' : 'supino')) continue // passos só no agachamento, pausa só no supino // passos de saída só no agachamento
      const run = KNOWN_FAILING.has(`${ex}|${v.name}`) ? test.fails : test
      run(v.name, () => {
        const clip = makeClip(ex, v)
        const m = measure(clip, ex)
        const exp = clip.motion.expected
        console.log(`${ex} · ${v.name}: ` + m.reps.map(r => `VM ${r.mv.toFixed(3)} pico ${r.pv.toFixed(3)} desl ${(r.disp * 100).toFixed(1)} cm`).join(' | ') + (m.autoCalibrated ? '' : ' (calibração manual)'))
        expect(m.helpAt, 'pediu ajuda').toBeNull()
        expect(m.track.filter(p => p.other).length, 'sem falso aviso de disco do outro lado').toBeLessThan(0.05 * m.track.length)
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
        })
      }, 180_000)
    }
  })
}
