import { expect, test } from '@playwright/test'

/** Supino com tirar e pousar a barra: só as 2 repetições contam; tocar numa subida cinzenta inclui-a e as métricas mudam. */
test('subidas não contadas: cinzentas, com rótulo, e tocar inclui ou exclui', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=supino]').click()
  await page.fill('#aname', 'Atleta rack')
  await page.fill('#load', '60')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_RACK!)
  await page.click('#next')
  await expect(page.locator('#trimTag')).toBeVisible({ timeout: 180_000 }) // corte automático por defeito
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })

  const reps = page.locator('.rep-row:not(.rep-head)')
  await expect(reps).toHaveCount(2)
  const off = page.locator('.asc-row.off')
  await expect(off).toHaveCount(2)
  await expect(page.locator('.asc-list')).toContainText('tirar da barra')
  await expect(page.locator('.asc-list')).toContainText('pousar')
  await expect(page.locator('#vel svg')).toContainText('tirar') // rótulo curto no gráfico; a lista diz "tirar da barra"

  // incluir "tirar da barra" pelo gráfico: passa a haver 3 repetições
  await page.locator('#vel rect[data-asc="0"]').click()
  await expect(reps).toHaveCount(3)
  await expect(page.locator('.asc-row.off')).toHaveCount(1)
  // excluir outra vez pela lista
  await page.locator('.asc-row button[data-asc="0"]').click()
  await expect(reps).toHaveCount(2)

  // a escolha guarda-se: exclui a primeira repetição verdadeira, guarda, e o histórico só mostra 1
  await page.locator('.asc-row button[data-asc="1"]').click()
  await expect(reps).toHaveCount(1)
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
})
