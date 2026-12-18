import { expect, test, type Page } from '@playwright/test'

/**
 * Semanas de testes de ponta a ponta: três análises guardadas (novembro 100 kg; dezembro 100 kg; dezembro 110 kg como tentativa
 * falhada) e o Histórico a mostrar a evolução entre meses, a carga de referência repetida e a tentativa falhada fora do máximo.
 */
async function analyse(page: Page) {
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
}

test('semanas de testes: guardar, evolução entre meses e tentativa falhada', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta testes')
  await page.fill('#load', '100')
  await analyse(page)
  // proposta automática pelo mês de hoje, editável
  await page.check('#isTest')
  await expect(page.locator('#weekName')).toHaveValue(/^Testes · \p{L}+ \d{4}$/u)
  await page.selectOption('#weekMonth', '2026-11')
  await expect(page.locator('#weekName')).toHaveValue('Testes · novembro 2026')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')

  await page.click('#nextSet')
  await page.fill('#load', '100')
  await analyse(page)
  await page.check('#isTest')
  await page.selectOption('#weekMonth', '2026-12')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')

  await page.click('#nextSet')
  await page.fill('#load', '110')
  await analyse(page)
  await page.check('#isTest')
  await page.selectOption('#weekMonth', '2026-12')
  await page.check('#failedAttempt')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')

  await page.locator('[data-screen=history]:visible').first().click()
  // vista principal: as semanas de testes
  await expect(page.locator('#tabT')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#wk svg')).toBeVisible()
  const weekRows = page.locator('.week-row:not(.table-head)')
  await expect(weekRows).toHaveCount(2)
  await expect(weekRows.nth(0)).toContainText('novembro 2026')
  await expect(weekRows.nth(1)).toContainText('dezembro 2026')
  await expect(weekRows.nth(1)).toContainText('100,0 kg') // a tentativa falhada de 110 kg não é o máximo
  await expect(weekRows.nth(1)).not.toContainText('110')
  // velocidade mínima pessoal: a repetição máxima do vídeo de teste (VMP ~0,52 m/s) é rápida demais para ser um 1RM real
  // (limite 0,45 no agachamento), por isso não entra: continua a de referência (0,31) e o ecrã explica porquê
  await expect(page.locator('.mvt-card')).toContainText('Ainda sem valor pessoal')
  await expect(page.locator('.mvt-card')).toContainText('rápida demais para ser um 1RM real')
  await expect(page.locator('.mvt-card')).toContainText('0,31 m/s')
  await expect(weekRows.nth(0)).toContainText('de referência')
  await expect(weekRows.nth(1)).toContainText('de referência')
  // carga de referência repetida entre meses
  const ref = page.locator('.ref-row:not(.table-head)')
  await expect(ref).toHaveCount(1)
  await expect(ref.first()).toContainText('100,0 kg')
  // 1RM real contra estimado (só 1 carga abaixo: sem perfil, mas a tabela existe e diz porquê)
  await expect(page.locator('.vs-row:not(.table-head)')).toHaveCount(2)
  // tentativas: a de 110 kg aparece como falhada
  await page.locator('.week-details summary', { hasText: 'dezembro 2026' }).click()
  await expect(page.locator('.week-details[open]')).toContainText('110,0 kg')
  await expect(page.locator('.week-details[open] .check-tag', { hasText: 'falhada' })).toHaveCount(1)
  // as análises de treino ficam no separador secundário (aqui todas são de teste, mas aparecem na mesma)
  await page.click('#tabN')
  await expect(page.locator('.history-group').first()).toBeVisible()

  // o guia explica como fazer uma semana de testes (Definições)
  await page.locator('[data-screen=settings]:visible').first().click()
  await page.click('#weekGuide')
  await expect(page.getByRole('dialog', { name: 'Como fazer uma semana de testes' })).toContainText('Tentativa falhada')
})
