import { expect, test, type Page } from '@playwright/test'

async function analyseAndSave(page: Page, load: string, week?: string) {
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', load)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
  if (week) { await page.check('#isTest'); await page.selectOption('#weekMonth', week) }
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
}
const confirm = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name }).click()

test('apagar análises: confirmação, desfazer, só sai depois do tempo, várias de uma vez e a semana de testes', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta apagar')
  await analyseAndSave(page, '100')
  await page.click('#nextSet'); await analyseAndSave(page, '110')
  await page.click('#nextSet'); await analyseAndSave(page, '120', '2026-12')

  const homeOrder = async () => { await page.locator('[data-screen=home]:visible').first().click(); await expect(page.locator('.home-recent [data-open]')).toHaveCount(3); return page.locator('.home-recent [data-open]').allInnerTexts() }
  const history = async () => { await page.locator('[data-screen=history]:visible').first().click(); await page.click('#tabN') }
  const before = await homeOrder()
  await history()
  const rows = page.locator('.row-wrap')
  await expect(rows).toHaveCount(3)

  // confirmação com o resumo; apagar mostra o aviso e "Desfazer" repõe a análise
  await rows.filter({ hasText: '110,0' }).getByRole('button', { name: 'Apagar' }).click()
  await expect(page.getByRole('dialog')).toContainText('110,0 kg')
  await expect(page.getByRole('dialog')).toContainText('melhor VMP')
  await expect(page.getByRole('dialog')).not.toContainText('semana de testes')
  await confirm(page, 'Apagar')
  await expect(page.locator('.undo-toast')).toContainText('Análise apagada')
  await expect(page.locator('.undo-toast [data-undo]')).toBeFocused()
  await expect(rows).toHaveCount(2)
  await page.locator('.undo-toast [data-undo]').click()
  await expect(rows).toHaveCount(3)
  expect(await homeOrder(), 'o Desfazer não muda a ordem nem as datas do Início').toEqual(before)
  await history()
  await expect(rows).toHaveCount(3)

  // sem desfazer, só sai de vez passado o tempo, e continua apagada depois de recarregar
  await rows.filter({ hasText: '110,0' }).getByRole('button', { name: 'Apagar' }).click()
  await confirm(page, 'Apagar')
  await expect(page.locator('.undo-toast')).toBeHidden({ timeout: 12_000 })
  await page.reload()
  await history()
  await expect(rows).toHaveCount(2)

  // várias de uma vez, incluindo a única da semana de testes: avisa da semana e pergunta se a apaga
  await page.click('#selBtn')
  await page.locator('[data-sel]').nth(0).check()
  await page.locator('[data-sel]').nth(1).check()
  await expect(page.locator('#selCount')).toHaveText('2 escolhidas')
  await page.click('#selDel')
  await expect(page.getByRole('dialog')).toContainText('Apagar 2 análises?')
  await expect(page.getByRole('dialog')).toContainText('Faz')
  await expect(page.getByRole('dialog')).toContainText('o perfil carga–velocidade e o 1RM estimado')
  await confirm(page, 'Apagar')
  await expect(page.getByRole('dialog')).toContainText('Apagar também a semana?')
  await confirm(page, 'Apagar a semana')
  await expect(page.locator('.undo-toast')).toContainText('2 análises apagadas')
  await expect(page.locator('.undo-toast')).toBeHidden({ timeout: 12_000 })

  await page.reload()
  await page.locator('[data-screen=history]:visible').first().click()
  await expect(page.getByText('Ainda não há análises guardadas.')).toBeVisible()
})
