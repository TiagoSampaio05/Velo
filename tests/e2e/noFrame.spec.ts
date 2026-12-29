import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { writeBlackVideo } from './makeVideo'

/**
 * iPhone em modo de poupança de energia (confirmado a 2026-12-29): o iOS recusa o play() fora de um toque, mesmo com o vídeo sem som,
 * e até lá o vídeo não tem nenhum frame. Imita-se com o play() a rejeitar e o drawImage(vídeo) sem desenhar.
 * `gesture`: um play() dentro do clique autoriza esse vídeo; `never`: nem assim, até o teste pôr __allow; `frames`: há imagem, mas não há play().
 */
type Mode = 'gesture' | 'never' | 'frames'
const lowPower = (page: Page, mode: Mode) => page.addInitScript((m: Mode) => {
  const w = window as unknown as { __allow: boolean; __blind: boolean }
  w.__allow = m === 'gesture'
  w.__blind = false
  const ok = new WeakSet<object>()
  const play = HTMLMediaElement.prototype.play, draw = CanvasRenderingContext2D.prototype.drawImage
  HTMLMediaElement.prototype.play = function () {
    if (w.__allow && window.event?.type === 'click') ok.add(this)
    return ok.has(this) ? play.call(this) : Promise.reject(new DOMException('play() sem toque', 'NotAllowedError'))
  }
  CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
    if (a[0] instanceof HTMLVideoElement && (w.__blind || m !== 'frames' && !ok.has(a[0]))) return
    ;(draw as (...x: unknown[]) => void).apply(this, a)
  } as typeof draw
}, mode)

async function toCalibration(page: Page, video: string) {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta energia')
  await page.fill('#load', '100')
  await page.setInputFiles('#file', video)
  await expect(page.locator('#upsub')).toContainText('640×480', { timeout: 60_000 })
  await page.click('#next')
  await expect(page.locator('.video-stage')).toBeVisible()
}

/** Píxeis desenhados no canvas da calibração (a imagem ou as sobreposições). */
const drawn = (page: Page) => page.locator('.video-view canvas').evaluate((c: HTMLCanvasElement) => {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  let n = 0
  for (let i = 3; i < d.length; i += 4) if (d[i]) n++
  return n
})
const tap = async (page: Page, fx: number, fy: number) => {
  const b = (await page.locator('.video-stage').boundingBox())!
  await page.mouse.click(b.x + fx * b.width, b.y + fy * b.height)
}

test('vídeo sem frames: diz o que fazer, não aceita toques nem analisa, e "Carregar vídeo" recupera', async ({ page }) => {
  await lowPower(page, 'never')
  await toCalibration(page, process.env.VELO_E2E_VIDEO!)
  const fail = page.locator('#noVideo')
  await expect(fail).toContainText('O iPhone não deixou abrir o vídeo. Toca em Carregar vídeo. Se continuar, desliga o modo de poupança de energia.')
  await expect(page.locator('#tag')).not.toContainText('A procurar')
  await expect(page.locator('#ok')).toBeDisabled()
  for (const [x, y] of [[0.2, 0.15], [0.7, 0.2], [0.8, 0.85]] as const) await tap(page, x, y)
  expect(await drawn(page), 'círculos ou lupas no canvas sem imagem').toBe(0)

  // um toque que ainda não resulta: volta a dizer; depois resulta
  await page.click('#loadVideo')
  await expect(fail).toBeVisible()
  await page.evaluate(() => { (window as unknown as { __allow: boolean }).__allow = true })
  await page.click('#loadVideo')
  await expect(fail).toBeHidden({ timeout: 60_000 })
  await expect(page.locator('#h3')).toHaveText('Confirma o disco', { timeout: 90_000 })
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(2, { timeout: 200_000 })
})

test('o toque em "Continuar" autoriza o vídeo: a calibração abre sem mais nenhum toque, com os fps certos', async ({ page }) => {
  await lowPower(page, 'gesture')
  await toCalibration(page, process.env.VELO_E2E_VIDEO!)
  await expect(page.locator('#h3')).toHaveText('Confirma o disco', { timeout: 90_000 })
  await expect(page.locator('#noVideo')).toBeHidden()
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(2, { timeout: 200_000 })
  await expect(page.locator('.note')).toContainText(/Seguimento: 3[12]\d frames/) // 5,3 s a 60 fps; a 30 assumidos eram metade
})

test('há imagem mas não dá para medir os fps: avisa em vez de assumir 30', async ({ page }) => {
  await lowPower(page, 'frames')
  await toCalibration(page, process.env.VELO_E2E_VIDEO!)
  await expect(page.locator('#noVideo')).toContainText('fps')
  await expect(page.locator('#ok')).toBeDisabled()
})

test('um vídeo com a imagem mesmo preta passa', async ({ page }) => {
  await toCalibration(page, writeBlackVideo(join(import.meta.dirname, '.tmp')))
  await expect(page.locator('#h3')).toHaveText('Toca no centro do disco', { timeout: 60_000 })
  await expect(page.locator('#noVideo')).toBeHidden()
})

test('com o disco detetado sozinho, um toque no vídeo não muda o alvo nem o corte', async ({ page }) => {
  await toCalibration(page, process.env.VELO_E2E_VIDEO!)
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 120_000 })
  const state = async () => [await page.locator('#tpSub').textContent(), await page.locator('#trimLabel').textContent(), await page.locator('#tag').textContent(), await page.locator('.video-view canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())]
  for (let i = 0; i < 5; i++) await page.click('#fwd')
  await page.waitForTimeout(800)
  const before = await state()
  await tap(page, 0.8, 0.8)
  await page.waitForTimeout(300)
  expect(await state()).toEqual(before)
})

test('o vídeo deixa de dar imagem a meio da análise: pára, diz o que fazer e continua onde estava', async ({ page }) => {
  await lowPower(page, 'gesture')
  await toCalibration(page, process.env.VELO_E2E_VIDEO!)
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 120_000 })
  await page.click('#ok')
  const blind = (on: boolean) => page.evaluate(b => { (window as unknown as { __blind: boolean }).__blind = b }, on)
  await expect(page.locator('#pct')).toHaveText(/^[2-9]\d%$/, { timeout: 60_000 })
  await blind(true)
  await expect(page.locator('#lost')).toContainText('O iPhone não deixou abrir o vídeo', { timeout: 30_000 })
  await blind(false)
  await page.click('#loadVideo')
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(2, { timeout: 200_000 })
  await expect(page.locator('.note')).toContainText(/Seguimento: 3[12]\d frames/)
})

for (const scheme of ['light', 'dark'] as const) {
  test(`"Carregar vídeo" cabe de 320 a 390 px e passa no axe (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await lowPower(page, 'never')
    await toCalibration(page, process.env.VELO_E2E_VIDEO!)
    await expect(page.locator('#noVideo')).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(350)
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 844 })
      const b = (await page.locator('#loadVideo').boundingBox())!
      expect(b.height).toBeGreaterThanOrEqual(44)
      for (const id of ['#loadVideo', '#noVideoMsg', '.video-stage']) { const r = (await page.locator(id).boundingBox())!; expect(r.x + r.width, `${id} a ${width}`).toBeLessThanOrEqual(width) }
    }
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
    await page.locator('#noVideo').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `tests/e2e/.tmp/shots/sem-video-${scheme}.png` })
  })
}
