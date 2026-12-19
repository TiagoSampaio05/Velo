import { expect, test } from '@playwright/test'

/** Olímpicos de frente (experimental): a opção existe com a etiqueta, avisa sem câmara lenta e deixa continuar com 120 fps. */
test('olímpico de frente: etiqueta Experimental, aviso sem câmara lenta e continuar em 120 fps', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await expect(page.locator('#fView')).toBeVisible()
  await expect(page.locator('#expTag')).toBeHidden() // nos outros exercícios não é experimental
  await page.locator('[data-ex=arranque]').click()
  await expect(page.locator('#fView')).toBeVisible()
  await expect(page.locator('[data-view=frente]')).toContainText('Experimental')
  await page.locator('[data-view=frente]').click()
  await expect(page.locator('#olyFrontNote')).toContainText('de lado é a vista recomendada nos olímpicos')
  await page.fill('#aname', 'Atleta olímpico')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', '60')

  // sem câmara lenta: aviso antes de continuar; cancelar fica no ecrã
  await page.click('#next')
  const dlg = page.getByRole('dialog')
  await expect(dlg).toContainText('De frente, sem câmara lenta?')
  await dlg.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.locator('#next')).toBeVisible()

  // com 120 fps não avisa e segue para a calibração
  await page.locator('[data-rec="120"]').click()
  await page.click('#next')
  await expect(page.locator('#back')).toBeVisible({ timeout: 30_000 }) // setas de frame da calibração
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
