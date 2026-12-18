import { expect, test } from '@playwright/test'

/** Comportamento de app no iPhone (390×844, toque): setas de frame, sem seleção ao manter premido, manifest standalone. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const tapTwice = async (page: import('@playwright/test').Page, sel: string) => {
  const b = (await page.locator(sel).boundingBox())!
  const x = b.x + b.width / 2, y = b.y + b.height / 2
  // dois toques rápidos no mesmo sítio: no Safari isto fazia zoom à página
  for (let i = 0; i < 2; i++) { await page.touchscreen.tap(x, y); await page.waitForTimeout(40) }
}
const clock = (page: import('@playwright/test').Page) => page.locator('#clock').innerText().then(s => s.split('/')[0]!.trim())

test('setas de frame: 2 toques rápidos = 2 frames, sem zoom; manter premido repete; sem seleção no vídeo', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('.mobile-nav [data-screen=new]').click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta toque')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', '100')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })

  // um toque = 1 frame (mede-se o passo, que depende do fps do vídeo); dois toques rápidos = +2 passos
  const secs = async () => { const [m, s] = (await clock(page)).split(':'); return Number(m) * 60 + Number(s) }
  const t0 = await secs()
  await page.locator('#fwd').tap()
  await expect.poll(secs).toBeGreaterThan(t0)
  const frame = (await secs()) - t0
  const fps = 1 / frame
  const t1 = await secs()
  await tapTwice(page, '#fwd')
  await expect.poll(async () => Math.round(((await secs()) - t1) / frame), { timeout: 5000 }).toBe(2)
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)

  // manter premido repete (começa aos 400 ms)
  const b = (await page.locator('#fwd').boundingBox())!
  const before = await secs()
  await page.dispatchEvent('#fwd', 'pointerdown', { button: 0, clientX: b.x + 5, clientY: b.y + 5, pointerId: 1, pointerType: 'touch' })
  await page.waitForTimeout(1500)
  await page.dispatchEvent('#fwd', 'pointerup', { pointerId: 1, pointerType: 'touch' })
  const held = Math.round(((await secs()) - before) * fps)
  expect(held, 'manter premido avança vários frames').toBeGreaterThan(4)
  await page.waitForTimeout(600)
  expect(Math.round(((await secs()) - before) * fps), 'ao largar pára').toBeLessThanOrEqual(held + 1)

  // manter premido no vídeo: nenhuma seleção, e o menu de contexto é cancelado
  const v = (await page.locator('.video-view canvas').first().boundingBox())!
  const prevented = await page.evaluate(({ x, y }) => {
    const c = document.querySelector('.video-view canvas')!
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y })
    c.dispatchEvent(ev)
    return ev.defaultPrevented
  }, { x: v.x + v.width / 2, y: v.y + v.height / 2 })
  expect(prevented).toBe(true)
  await page.mouse.move(v.x + v.width / 2, v.y + v.height / 2)
  await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up()
  expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('')
  expect(await page.evaluate(() => getComputedStyle(document.body).webkitUserSelect || getComputedStyle(document.body).userSelect)).toBe('none')
})

test('manifest em modo standalone e meta tags de app instalada', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const m = await (await request.get(new URL(href!, page.url()).href)).json()
  expect(m.display).toBe('standalone')
  expect(m.theme_color).toBeTruthy(); expect(m.background_color).toBeTruthy()
  expect(m.icons.length).toBeGreaterThan(0)
  await expect(page.locator('meta[name=apple-mobile-web-app-capable]')).toHaveAttribute('content', 'yes')
  await expect(page.locator('meta[name=apple-mobile-web-app-status-bar-style]')).toHaveAttribute('content', 'black-translucent')
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href', /apple-touch-icon/)
})

test('seta de voltar e gesto de voltar: do ecrã de calibração à Nova análise sem sair da app', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('.mobile-nav [data-screen=new]').click()
  await expect(page.locator('#backBtn')).toBeHidden()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta voltar')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', '100')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await expect(page.locator('#backBtn')).toBeVisible()
  await page.locator('#backBtn').click()
  await expect(page.locator('#next')).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/')
})
