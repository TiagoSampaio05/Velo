import { expect, test } from '@playwright/test'

/** Rascunho automático: analisar, recarregar a página, recuperar do Início e ver os mesmos números (e as decisões sobre as subidas). */
test('rascunho: recarregar a página e recuperar a última análise', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=supino]').click()
  await page.fill('#aname', 'Atleta rascunho')
  await page.fill('#load', '60')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_RACK!)
  await page.click('#next')
  await expect(page.locator('#trimTag')).toBeVisible({ timeout: 180_000 })
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })

  // decisão do utilizador: inclui "tirar da barra" (3 subidas contadas) e exclui a primeira repetição verdadeira (fica com 2)
  const reps = page.locator('.rep-row:not(.rep-head)')
  await expect(reps).toHaveCount(2)
  await page.locator('.asc-row button[data-asc="0"]').click()
  await expect(reps).toHaveCount(3)
  await page.locator('.asc-row button[data-asc="1"]').click()
  await expect(reps).toHaveCount(2)
  const snapshot = async () => ({
    hero: await page.locator('.result-hero').innerText(),
    metrics: await page.locator('.metric-grid').innerText(),
    reps: await reps.allInnerTexts(),
    asc: await page.locator('.asc-list').innerText(),
    title: await page.locator('#titleBox').innerText(),
  })
  const before = await snapshot()

  // o rascunho escreve-se sem esperar; dá-lhe um instante antes de recarregar
  await page.waitForTimeout(500)
  await page.reload()
  await expect(page.locator('#draftBox')).toContainText('Há uma análise por guardar')
  await page.getByRole('button', { name: 'Recuperar a última análise' }).click()
  await expect(page.locator('.metric-grid')).toBeVisible()
  await expect(reps).toHaveCount(2)
  const after = await snapshot()
  expect(after.hero).toBe(before.hero)
  expect(after.metrics).toBe(before.metrics)
  expect(after.reps).toEqual(before.reps)
  expect(after.asc).toBe(before.asc)
  expect(after.title).toBe(before.title)

  // guardar apaga o rascunho: depois de recarregar já não há nada para recuperar
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  await page.reload()
  await expect(page.locator('.home-recent')).toBeVisible()
  await expect(page.locator('#draftBox')).toHaveCount(0)
})
