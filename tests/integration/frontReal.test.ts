import { describe, expect, test } from 'vitest'
import { detectFrontDiscs, frontRange } from '../../src/tracking/frontDisc'
import { canDecode, decode } from './frames'

/** Os vídeos reais são de lado: com "De frente" a calibração não pode encontrar um par de discos (nada de ✓ falso). */
for (const name of ['agachamento-real-70kg-60fps.mov', 'supino-real-55kg-60fps.mov']) {
  describe.skipIf(!canDecode(name))(`vista de frente num vídeo de lado: ${name}`, () => {
    test('não deteta par de discos', () => {
      const d = decode(name, 0, 0.5)
      try {
        for (const i of [0, Math.floor(d.times.length / 2)]) {
          const f = d.frame(i), [a, b] = frontRange(f)
          const r = detectFrontDiscs(f, a, b)
          expect(r, `frame ${i}: ${r && `${Math.round(r.left.x)},${Math.round(r.left.y)} h${Math.round(r.left.h)} / ${Math.round(r.right.x)},${Math.round(r.right.y)} h${Math.round(r.right.h)}`}`).toBeNull()
        }
      } finally { d.dispose() }
    }, 120_000)
  })
}
