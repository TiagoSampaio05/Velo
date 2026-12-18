import { expect, test } from '@playwright/test'

const num = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.').replace(/[^\d.\-]/g, ''))

/** Vista de frente: dois discos de perfil detetados, corrigir um à mão ("Não é o da esquerda"), análise, inclinação da barra e guardar. */
test('vista de frente: deteção dos dois discos, resultados com inclinação e sem trajetória', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=arranque]').click()
  await expect(page.locator('#fView')).toBeVisible() // os olímpicos também têm de frente, como experimental (ver frontOly.spec.ts)
  await page.locator('[data-ex=agach]').click()
  await page.locator('[data-view=frente]').click()
  await expect(page.locator('#viewHint')).toBeVisible()
  await page.fill('#aname', 'Atleta de frente')
  await page.fill('#load', '100')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_FRONT!)
  await page.click('#next')

  // calibração: os dois discos detetados sozinhos, com a escala de cada um
  await expect(page.locator('#tpSub')).toContainText('esq.', { timeout: 120_000 })
  await expect(page.locator('#tpSub')).toContainText('dir.')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })

  // "Não é o da esquerda": tocar no disco certo volta a escolhê-lo
  await page.click('#notLeft')
  await expect(page.locator('#h3')).toContainText('esquerda')
  const cv = page.locator('canvas').first()
  const box = (await cv.boundingBox())!
  const [cw, ch] = await cv.evaluate((c: HTMLCanvasElement) => [c.width, c.height])
  await page.mouse.move(box.x + (150 / cw!) * box.width, box.y + (150 / ch!) * box.height)
  await page.mouse.down(); await page.mouse.up()
  await expect(page.locator('#h3')).toContainText('Confirma os dois discos', { timeout: 60_000 })
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })

  await expect(page.locator('#titleBox')).toContainText('Agachamento')
  const reps = page.locator('.rep-row:not(.rep-head)')
  await expect(reps).toHaveCount(2)
  for (const i of [0, 1]) expect(Math.abs(num(await reps.nth(i).locator('span').nth(3).innerText()) - 50)).toBeLessThan(3) // desloc. (cm)
  // sem trajetória nem desvio horizontal; com inclinação da barra (±3 cm de diferença esquerda/direita)
  await expect(page.locator('.chart-panel', { hasText: 'Inclinação da barra' })).toBeVisible()
  await expect(page.locator('.chart-foot')).not.toContainText('Desvio horizontal')
  const incl = num((await page.locator('.chart-foot').innerText()).match(/Inclinação máxima:\s*([\d,]+)/)![1]!)
  expect(Math.abs(incl - 3)).toBeLessThan(0.6)
  await expect(page.locator('.check-banner')).toHaveCount(0)

  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
})
