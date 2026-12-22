import { expect, test } from '@playwright/test'

/** Carga: botões e última carga por atleta e exercício; "Próxima série" repete atleta, exercício, disco e câmara lenta. */
test('próxima série e carga inicial', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta série')
  await page.fill('#load', '100')
  await page.click('[data-step="2.5"]')
  await page.click('[data-step="5"]')
  await page.click('[data-step="-2.5"]')
  await expect(page.locator('#load')).toHaveValue('105')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })

  await page.click('#nextSet')
  await page.getByRole('dialog', { name: 'Guardar esta análise?' }).getByRole('button', { name: 'Sair sem guardar' }).click() // não guardada: pergunta
  await expect(page.locator('#repeatNote')).toContainText('Atleta série')
  await expect(page.locator('#repeatNote')).toContainText('Agachamento')
  await expect(page.locator('#fAthlete')).toBeHidden()
  await expect(page.locator('#fEx')).toBeHidden()
  await page.click('#next') // o vídeo da série anterior não fica: diz o que falta, junto ao campo
  await expect(page.locator('#upload-err')).toHaveText('Escolhe o vídeo da série.')
  await expect(page.locator('#upload')).toBeFocused()
  await expect(page.locator('#load')).toHaveValue('105') // a última carga
  await page.click('[data-step="5"]')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 }) // chegou à calibração com o disco detetado

  // "Nova análise" a partir de Início: a última carga do atleta e exercício aparece como valor inicial
  await page.locator('[data-screen=home]:visible').first().click()
  await page.locator('#new').click()
  await page.locator('[data-ex=agach]').click()
  await page.selectOption('#athlete', { label: 'Atleta série' })
  await expect(page.locator('#load')).toHaveValue('110')
})
