import { expect, test } from '@playwright/test'
import { motionFor } from '../synthetic/render'

/**
 * Sem rede: com o service worker ativo (build servido por vite preview), a app abre e faz a análise toda com a rede desligada,
 * como a app instalada no iPhone sem Wi-Fi.
 */
test('análise completa com a rede desligada (service worker)', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload() // a partir daqui o service worker controla a página
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true)
  // dá tempo a acabar de pôr tudo em cache (o precache corre na instalação, que já passou quando está ativo)
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0))
  expect(cached, 'ficheiros em cache').toBeGreaterThan(3)

  await context.setOffline(true)
  const requests: string[] = []
  page.on('requestfailed', r => requests.push(`${r.url()} ${r.failure()?.errorText}`))
  await page.goto('/') // do cache, sem rede
  await expect(page.getByRole('dialog', { name: 'Como filmar' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta offline')
  await page.fill('#load', '100')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
  const rows = page.locator('.rep-row:not(.rep-head)')
  await expect(rows).toHaveCount(2)
  const exp = motionFor('agach').expected
  for (let i = 0; i < 2; i++) {
    const c = (await rows.nth(i).locator('span').allTextContents()).map(x => Number(x.replace(',', '.')))
    expect(Math.abs(c[0]! - exp[i]!.vm) / exp[i]!.vm).toBeLessThan(0.05)
  }
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  expect(requests, 'nenhum pedido falhou').toEqual([])
})
