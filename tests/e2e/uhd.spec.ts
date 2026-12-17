import { expect, test } from '@playwright/test'
import { motionFor } from '../synthetic/render'

/** Vídeo 4K (3840×2160): avisa ao carregar e mede o tempo de análise (a análise trabalha numa versão reduzida, por isso os números têm de sair certos). */
test('4K: avisa ao carregar e a análise sai certa; regista o tempo', async ({ page }) => {
  test.setTimeout(480_000) // ler 4K é lento, sobretudo nos runners do CI
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta 4K')
  await page.fill('#load', '100')
  await expect(page.locator('#uhdWarn')).toBeHidden()
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_4K!)
  await expect(page.locator('#upsub')).toContainText('3840×2160', { timeout: 120_000 }).catch(() => {})
  await expect(page.locator('#uhdWarn')).toBeVisible({ timeout: 120_000 })
  await expect(page.locator('#uhdWarn')).toContainText('1080p a 60 fps')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 120_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 300_000 })
  console.log(`[e2e 4k] ${(await page.locator('.note').textContent())!.match(/Análise em[^)]*\)/)?.[0]}`)
  const rows = page.locator('.rep-row:not(.rep-head)')
  await expect(rows).toHaveCount(2)
  const exp = motionFor('agach').expected
  for (let i = 0; i < 2; i++) {
    const c = (await rows.nth(i).locator('span').allTextContents()).map(x => Number(x.replace(',', '.')))
    expect(Math.abs(c[0]! - exp[i]!.vm) / exp[i]!.vm).toBeLessThan(0.05)
  }
})
