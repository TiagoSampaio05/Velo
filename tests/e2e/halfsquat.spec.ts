import { expect, test } from '@playwright/test'

const num = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.').replace(/[^\d.\-]/g, ''))

/** Meio agachamento: análise (2 subidas de ~35 cm), guardar como teste e ver no Histórico, separado do agachamento. */
test('meio agachamento: análise, semana de testes e Histórico separado', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=meioAgach]').click()
  await expect(page.locator('#halfNote')).toBeVisible()
  await page.fill('#aname', 'Atleta meio')
  await page.fill('#load', '80')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_HALF!)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })

  await expect(page.locator('#titleBox')).toContainText('Meio agachamento')
  const reps = page.locator('.rep-row:not(.rep-head)')
  await expect(reps).toHaveCount(2)
  for (const i of [0, 1]) expect(Math.abs(num(await reps.nth(i).locator('span').nth(3).innerText()) - 35)).toBeLessThan(2) // desloc. (cm)
  await expect(page.locator('.check-banner')).toHaveCount(0) // 35 cm está dentro do normal

  await page.check('#isTest')
  await page.selectOption('#weekMonth', '2026-12')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')

  await page.locator('[data-screen=history]:visible').first().click()
  await expect(page.locator('#wk svg')).toBeVisible()
  await expect(page.locator('.week-row:not(.table-head)')).toHaveCount(1)
  await expect(page.locator('.mvt-card')).toContainText('0,33 m/s') // referência do meio agachamento (o agachamento completo seria 0,31)
  await expect(page.locator('#fl')).toContainText('Meio agachamento')
  await expect(page.locator('#fl option', { hasText: /^Agachamento$/ })).toHaveCount(0) // nada se misturou com o agachamento
})
