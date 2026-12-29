import { expect, test } from 'vitest'
import { guideSteps } from '../src/ui/guide'
import { metricText, type MetricKey } from '../src/ui/metricHelp'

test('o guia tem 3 ou 4 passos curtos, lidos de docs/guia, cada um com título e texto', () => {
  const steps = guideSteps()
  expect(steps.length).toBeGreaterThanOrEqual(3)
  expect(steps.length).toBeLessThanOrEqual(4)
  for (const s of steps) {
    expect(s.title.length).toBeGreaterThan(3)
    expect(s.html).not.toContain('<h1>')
    expect(s.html.replace(/<[^>]+>/g, '').length).toBeLessThan(600) // ecrãs curtos
  }
  const all = steps.map(s => s.title + s.html).join(' ')
  for (const t of ['parado', 'de lado', 'disco', '60 fps', 'câmara lenta', 'O mais de lado possível. Não faz mal se vires o disco do outro lado da barra: a app usa o da frente', 'Fica a 2,5–3 m: o disco deve ocupar 1/5 a 1/4 da altura do vídeo']) expect(all).toContain(t)
})

test('cada métrica dos Resultados tem explicação em docs/guia/metricas.md', () => {
  for (const k of ['vm', 'vmp', 'pico', 'perda', 'forca', 'potencia', 'deslocamento', 'descida', 'rm'] as MetricKey[]) {
    const t = metricText(k)
    expect(t, k).not.toBeNull()
    expect(t!.html.length).toBeGreaterThan(40)
  }
  // "VM" não pode apanhar o texto de "VMP"
  expect(metricText('vm')!.title).toBe('VM · Velocidade média')
  expect(metricText('vmp')!.title).toBe('VMP · Velocidade média propulsiva')
})

import { testWeekGuide } from '../src/ui/guide'
test('"Como fazer uma semana de testes" está em docs/guia e fica fora dos passos de filmagem', () => {
  const g = testWeekGuide()
  expect(g.title).toBe('Como fazer uma semana de testes')
  const txt = g.html.replace(/<[^>]+>/g, ' ')
  for (const t of ['É um teste', 'Tentativa falhada', 'carga máxima', 'Filma todas as séries da subida de cargas', '1RM real', 'velocidade mínima pessoal', 'identificador', 'CSV']) expect(txt, t).toContain(t)
  expect(guideSteps().some(s => s.title === g.title)).toBe(false)
})
