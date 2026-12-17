import { expect, test } from '@playwright/test'
import { motionFor } from '../synthetic/render'

/** Corte automático: vídeo com 3 s parado antes e depois da série; o corte apanha o movimento e a análise sai certa. */
test('corte automático propõe início e fim à volta do movimento', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta corte')
  await page.fill('#load', '100')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_PAD!)
  await page.click('#next')
  // sem tocar em nada: o corte automático corre sozinho depois de o disco ser detetado e fica assinalado
  await expect(page.locator('#trimTag')).toBeVisible({ timeout: 180_000 })
  // o movimento vai de 3,5 s (3 s de lead + 0,5 s parado do próprio clip) a 7,94 s; com 0,5 s de margem: ~3,0 a ~8,44
  await expect(page.locator('#autoTrim')).toHaveText('Corte automático', { timeout: 120_000 })
  const label = (await page.locator('#trimLabel').textContent())!
  const [a, b] = label.split('—').map(s => { const m = /(\d+):(\d+)\.(\d+)/.exec(s)!; return Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / 100 })
  console.log(`[e2e corte] ${label}`)
  expect(a, 'início').toBeGreaterThan(2.8)
  expect(a, 'início').toBeLessThan(3.3)
  expect(b, 'fim').toBeGreaterThan(8.2)
  expect(b, 'fim').toBeLessThan(8.7)

  await expect(page.locator('#ok')).toBeEnabled({ timeout: 60_000 }) // o disco foi procurado outra vez no novo início

  // mexer no corte à mão tira a etiqueta e o corte nunca mais muda sozinho; "Usar o vídeo inteiro" também
  await page.click('#useAll')
  await expect(page.locator('#trimTag')).toBeHidden()
  await expect(page.locator('#trimLabel')).toContainText('00:00.00')
  await page.waitForTimeout(1500)
  await expect(page.locator('#trimLabel')).toContainText('00:00.00')
  await page.click('#autoTrim') // o botão volta a propor, por pedido
  await expect(page.locator('#trimTag')).toBeVisible({ timeout: 180_000 })
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 60_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
  const rows = page.locator('.rep-row:not(.rep-head)')
  await expect(rows).toHaveCount(2)
  const exp = motionFor('agach').expected
  for (let i = 0; i < 2; i++) {
    const c = (await rows.nth(i).locator('span').allTextContents()).map(x => Number(x.replace(',', '.')))
    expect(Math.abs(c[0]! - exp[i]!.vm) / exp[i]!.vm).toBeLessThan(0.05)
  }
})
