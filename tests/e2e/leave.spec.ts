import { expect, test } from '@playwright/test'

test('sair dos Resultados sem guardar pergunta; Guardar guarda, Sair sem guardar descarta, fora fica', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta sair')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', '100')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })

  const dialog = page.getByRole('dialog', { name: 'Guardar esta análise?' })
  // Esc = ficar nos Resultados
  await page.locator('[data-screen=history]:visible').first().click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.locator('.metric-grid')).toBeVisible()
  // "Nova análise" também pergunta; Guardar guarda e segue
  await page.click('#again')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.locator('#titleBox')).toBeHidden() // foi para a Nova análise
  await page.locator('[data-screen=history]:visible').first().click()
  await expect(page.locator('#tabN')).toBeVisible()
  await page.click('#tabN')
  await expect(page.locator('.row-wrap')).toHaveCount(1) // ficou guardada
})

test('"Sair sem guardar" descarta e não guarda nada', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta descartar')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
  await page.locator('[data-screen=history]:visible').first().click()
  await page.getByRole('dialog', { name: 'Guardar esta análise?' }).getByRole('button', { name: 'Sair sem guardar' }).click()
  await expect(page.getByText('Ainda não há análises guardadas.')).toBeVisible()
})
