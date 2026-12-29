import { describe, expect, test } from 'vitest'
import { DEFAULT_REC_FPS, fpsFromTimestamps, slowFactor } from '../../src/video/timebase'
import { canDecode, decode } from './frames'

/**
 * A câmara lenta não se deteta pelos metadados do .mov (`full-frame-rate-playback-intent = 0` também aparece em vídeos
 * normais de 60 fps do iPhone): o utilizador escolhe e o valor por defeito é "Não". Com os vídeos reais de `test-videos/`
 * (salta sem eles ou sem OpenCV): o de 60 fps nunca é tratado como câmara lenta, e o de câmara lenta só com a escolha 240 fps.
 */
const fileFps = (name: string) => {
  const v = decode(name, 0, 100)
  const fps = fpsFromTimestamps(v.times)!
  v.dispose()
  return fps
}

describe('câmara lenta: por defeito "Não"', () => {
  test('o valor por defeito é velocidade normal', () => {
    expect(DEFAULT_REC_FPS).toBe(0)
    expect(slowFactor(DEFAULT_REC_FPS, 30)).toBe(1)
    expect(slowFactor(240, 30)).toBe(8)
    expect(slowFactor(120, 30)).toBe(4)
    expect(slowFactor(240, 240)).toBe(1)
  })

  test.skipIf(!canDecode('barra-falsa-sinal-60fps.mov'))('a barra falsa (60 fps normal) não é marcada como câmara lenta', () => {
    const fps = fileFps('barra-falsa-sinal-60fps.mov')
    expect(fps).toBeGreaterThan(55)
    expect(slowFactor(DEFAULT_REC_FPS, fps)).toBe(1)
  }, 60_000)

  test.skipIf(!canDecode('queda-camara-lenta.mov'))('a queda em câmara lenta (~30 fps) também fica a 1× até o utilizador escolher 240 fps', () => {
    const fps = fileFps('queda-camara-lenta.mov')
    expect(fps).toBeLessThan(45)
    expect(slowFactor(DEFAULT_REC_FPS, fps)).toBe(1)
    expect(slowFactor(240, fps)).toBe(8)
  }, 60_000)
})
