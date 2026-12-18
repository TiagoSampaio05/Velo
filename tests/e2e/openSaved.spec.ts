import { expect, test } from '@playwright/test'

test('abrir uma análise guardada (Início e Histórico), só com Incluir/Excluir, e a ordem do mais recente', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta abrir')
  for (const kg of ['90', '95']) {
    await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
    await page.fill('#load', kg)
    await page.click('#next')
    await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
    await page.click('#ok')
    await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
    await page.click('#save')
    await expect(page.locator('#save')).toHaveText('Guardado ✓')
    if (kg === '90') await page.click('#nextSet')
  }

  await page.locator('[data-screen=home]:visible').first().click()
  const rows = page.locator('.home-recent [data-open]')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('95,0 kg') // a mais recente primeiro
  await expect(rows.first()).toContainText(/\d{1,2} \p{L}{3,4}, \d{2}:\d{2}/u) // data PT com hora
  await rows.nth(1).click()
  await expect(page.locator('#titleBox')).toContainText('Análise guardada')
  await expect(page.locator('#testBox')).toBeHidden()
  await expect(page.locator('#save')).toBeDisabled()
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(2)
  // reavaliar: excluir uma subida ativa "Atualizar análise guardada"
  await page.locator('.asc-row [data-asc]').first().click()
  await expect(page.locator('#save')).toHaveText('Atualizar análise guardada')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  await page.click('#again') // "Voltar"

  await page.click('#tabN')
  const hrows = page.locator('.row-wrap [data-open]')
  await expect(hrows).toHaveCount(2)
  await expect(hrows.first()).toContainText('95,0 kg')
  await hrows.nth(1).click()
  await expect(page.locator('#titleBox')).toContainText('90,0 kg')
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(1) // a exclusão ficou guardada
})
