import { expect, test } from '@playwright/test'

/**
 * Calibração: o círculo detetado aparece sobre o vídeo e "Não é este" deixa tocar no rebordo certo.
 * O vídeo sintético tem o disco em (250, 150) com 75 px de raio (640×480).
 */
test('"Não é este" muda para o rebordo tocado e o botão só aparece com um disco detetado', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta rebordo')
  await page.fill('#load', '100')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')

  await expect(page.locator('#notDisc')).toBeVisible({ timeout: 180_000 })
  await expect(page.locator('#h3')).toHaveText('Confirma o disco')
  await expect(page.locator('#help')).toContainText('O círculo verde tem de ser o disco inteiro')
  const detected = (await page.locator('#tpSub').textContent())!
  const px = Number(/^(\d+) px/.exec(detected)![1])
  expect(px, 'diâmetro detetado').toBeGreaterThan(140)
  expect(px, 'diâmetro detetado').toBeLessThan(160)

  // toque no ponto do rebordo, à direita do centro
  await page.locator('#notDisc').click()
  await expect(page.locator('#h3')).toHaveText('Toca no rebordo certo')
  await expect(page.locator('#notDisc')).toBeHidden()
  const canvas = page.locator('.video-view canvas')
  const b = (await canvas.boundingBox())!
  const size = await canvas.evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height }))
  const x = b.x + ((250 + 75) / size.w) * b.width, y = b.y + (150 / size.h) * b.height
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#h3')).toHaveText('Confirma o disco', { timeout: 60_000 })
  const after = Number(/^(\d+) px/.exec((await page.locator('#tpSub').textContent())!)![1])
  expect(after, 'diâmetro depois de tocar no rebordo').toBeGreaterThan(140)
  expect(after, 'diâmetro depois de tocar no rebordo').toBeLessThan(160)

  // um toque onde não há rebordo: não inventa um círculo, volta ao modo manual
  await page.locator('#notDisc').click()
  const b2 = (await canvas.boundingBox())! // "Não é este" faz scroll até ao vídeo: a posição mudou
  await page.mouse.move(b2.x + 0.95 * b2.width, b2.y + 0.95 * b2.height)
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#h3')).toHaveText('Toca no centro do disco', { timeout: 60_000 })
  await expect(page.locator('#help')).toContainText('Não encontrei um círculo aí')
})
