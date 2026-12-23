import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { writeVideo } from './makeVideo'

/** Resto da revisão da interface (docs/design/REVISAO-UI.md, pontos 6, 23–26) a 390×720. */
test.use({ viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true })

test('teste de queda: o cabeçalho da calibração fica à esquerda, como nos outros ecrãs; o campo do diâmetro ocupa a largura do select', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('.mobile-nav [data-screen=new]').click()
  await page.locator('[data-ex=queda]').click()
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.click('#next')
  await expect(page.locator('#h3')).toBeVisible({ timeout: 60_000 })
  const h1 = (await page.locator('section h1').first().boundingBox())!
  const body = (await page.locator('.content').first().boundingBox())!
  expect(h1.x - body.x, 'título recuado (px)').toBeLessThan(24)

  await page.locator('.mobile-nav [data-screen=settings]').click()
  const sel = (await page.locator('#defEx').boundingBox())!, inp = (await page.locator('#defDiam').locator('..').boundingBox())!
  expect(Math.abs(sel.width - inp.width), 'largura select vs diâmetro').toBeLessThan(4)
})

test('processamento: o logo a rodar não toca na borda do vídeo', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('.mobile-nav [data-screen=new]').click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta spinner')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', '100')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('#pct')).toBeVisible()
  // as duas caixas no mesmo instante: o processamento pode acabar entre duas leituras
  const gap = await page.evaluate(() => {
    const v = document.querySelector('.processing-video')?.getBoundingClientRect(), sp = document.querySelector('.velo-spinner')?.getBoundingClientRect()
    return v && sp ? sp.top - v.bottom : null
  })
  expect(gap, 'folga entre o vídeo e o logo (px)').not.toBeNull()
  expect(gap!, 'folga entre o vídeo e o logo (px)').toBeGreaterThanOrEqual(8)
})

test('vídeo na vertical (1080×1920, como o supino filmado ao alto): o leitor não passa de 55% da altura, a confirmação aparece sem scroll longo e o (?) explica o tracejado azul', async ({ page }) => {
  // agachamento sintético com dois discos, rodado 90° e com barras até 1080×1920
  const { path } = writeVideo(join(import.meta.dirname, '.tmp'), 'agach', { name: 'e2e vertical', compress: true, twin: { dx: 110, dy: 25, ratio: 0.93 } }, { leadS: 0, tailS: 0, vertical: true })
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('.mobile-nav [data-screen=new]').click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta vertical')
  await page.setInputFiles('#file', path)
  await page.fill('#load', '55')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 120_000 })
  const cv = (await page.locator('.video-view canvas').boundingBox())!
  expect(cv.height, 'altura do leitor (px)').toBeLessThanOrEqual(0.55 * 720 + 1)
  expect(cv.height, 'o vídeo é mesmo vertical').toBeGreaterThan(cv.width)
  const y = async (s: string) => (await page.locator(s).boundingBox())!.y + (await page.evaluate(() => window.scrollY))
  expect(await y('#notDisc'), 'posição da confirmação na página (px)').toBeLessThan(1300)
  // o botão que arranca a análise vem depois do corte
  expect(await y('#ok')).toBeGreaterThan(await y('#useAll'))
  await expect(page.locator('#ok')).toContainText('Analisar série')
  // "Não é este" traz o vídeo inteiro para o ecrã, entre a barra do topo e a de baixo
  await page.locator('#ok').scrollIntoViewIfNeeded()
  await expect(page.locator('#pairHelp')).toBeVisible({ timeout: 60_000 })
  await page.locator('#notDisc').click()
  await expect.poll(async () => { const b = (await page.locator('.video-view').boundingBox())!, n = (await page.locator('.mobile-nav').boundingBox())!, t = (await page.locator('.topbar').boundingBox())!; return b.y >= t.y + t.height - 1 && b.y + b.height <= n.y + 1 }).toBe(true)
  await page.locator('#reset').click()
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 60_000 }) // o disco voltou a ser detetado
  expect((await page.locator('#help').innerText()).length, 'texto de confirmação curto').toBeLessThan(90)
  // o par confirma-se em ~0,5 s de vídeo: o (?) aparece e explica o tracejado
  await expect(page.locator('#pairHelp')).toBeVisible({ timeout: 60_000 })
  await page.locator('#pairHelp').click()
  await expect(page.getByRole('dialog')).toContainText('disco do outro lado da barra')
})

test('guia da primeira utilização a 390×720: Seguinte e Saltar cabem no ecrã (o texto é que tem scroll)', async ({ page }) => {
  await page.goto('/')
  const dlg = page.getByRole('dialog', { name: 'Como filmar' })
  await expect(dlg).toBeVisible()
  for (const name of ['Seguinte', 'Saltar']) {
    const b = (await dlg.getByRole('button', { name }).boundingBox())!
    expect(b.y + b.height, `${name}: fundo do botão (px)`).toBeLessThanOrEqual(720)
  }
})
