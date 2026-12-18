import { expect, test } from 'vitest'
import { mixedViewsNote } from '../src/analysis/views'
import { tiltSeries } from '../src/analysis/tilt'

test('aviso de vistas misturadas: só quando há de lado e de frente no mesmo exercício; os sem vídeo não contam', () => {
  const lado = { vista: 'lado' as const }, frente = { vista: 'frente' as const }
  expect(mixedViewsNote([lado, lado], 'arranque')).toBe('')
  expect(mixedViewsNote([frente, frente], 'arranque')).toBe('')
  expect(mixedViewsNote([lado, { ...frente, semVideo: true }], 'arranque')).toBe('') // sem vídeo não tem vista
  const oly = mixedViewsNote([lado, frente], 'arranque')
  expect(oly).toContain('Vistas misturadas'); expect(oly).toContain('experimental'); expect(oly).toContain('não se compara com séries de lado')
  expect(mixedViewsNote([lado, frente], 'agach')).toContain('compara com cuidado')
})

test('a inclinação alinha com a trajetória mesmo com o vídeo cortado no início e em câmara lenta', () => {
  // amostras a partir de t = 5 s do ficheiro, fator 4: a inclinação sobe 1 mm por 0,1 s de tempo do ficheiro
  const samples = Array.from({ length: 21 }, (_, i) => ({ t: 5 + i * 0.1, tilt: i }))
  const rt = [0, 0.25, 0.5] // tempo real (s) = (t − 5) / 4: 0 s, 1 s e 2 s do ficheiro → 0, 10 e 20 mm → 0, 1 e 2 cm
  expect(tiltSeries(samples, rt, 4).map(x => Math.round(x * 10) / 10)).toEqual([0, 1, 2])
})
