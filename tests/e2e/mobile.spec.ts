import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * Ecrãs principais a 390×720 (iPhone sem a barra do Safari), nos dois temas: nenhum pode ter scroll horizontal
 * (document.documentElement.scrollWidth <= innerWidth). Com VELO_SHOTS=pasta guarda também uma imagem de cada ecrã (para rever à mão).
 */
test.use({ viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true })

// capturas de cada ecrã, nos dois temas, em tests/e2e/.tmp/shots (fora do git) ou em VELO_SHOTS
const SHOTS = process.env.VELO_SHOTS ?? join(import.meta.dirname, '.tmp', 'shots')
mkdirSync(SHOTS, { recursive: true })
const shot = async (page: Page, name: string) => {
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  await page.waitForTimeout(450) // a animação de entrada do ecrã (senão os botões saem esbatidos)
  await page.evaluate(() => window.scrollTo(0, 0)) // sem isto o cabeçalho fixo aparece a meio da imagem inteira
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
  expect(w.sw, `${name}: scroll horizontal (${w.sw} > ${w.iw})`).toBeLessThanOrEqual(w.iw)
}
const nav = (page: Page, s: string) => page.locator(`.mobile-nav [data-screen=${s}]`).click()

async function analyse(page: Page, video: string, load: string, week?: string) {
  await page.setInputFiles('#file', video)
  await page.fill('#load', load)
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
  if (week) { await page.check('#isTest'); await page.selectOption('#weekMonth', week) }
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
}

for (const dark of [false, true]) {
  test(`390×720 sem scroll horizontal nos ecrãs principais (${dark ? 'escuro' : 'claro'})`, async ({ page }) => {
    const t = dark ? 'escuro' : 'claro'
    await page.addInitScript(d => localStorage.setItem('velo.theme', d ? 'dark' : 'light'), dark)
    await page.goto('/')
    await shot(page, `${t}-00-guia`)
    await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
    await shot(page, `${t}-01-inicio-vazio`)
    await nav(page, 'new')
    await page.locator('[data-ex=agach]').click()
    await page.fill('#aname', 'Atleta móvel')
    await shot(page, `${t}-02-nova`)
    await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
    await page.fill('#load', '100')
    await shot(page, `${t}-03-nova-com-video`)
    await page.click('#next')
    await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
    await shot(page, `${t}-04-calibracao-lado`)
    await page.click('#ok')
    await expect(page.locator('#pct')).toBeVisible()
    await shot(page, `${t}-04b-processamento`)
    await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
    await shot(page, `${t}-05-resultados`)
    await page.check('#isTest'); await page.selectOption('#weekMonth', '2026-12')
    await shot(page, `${t}-06-resultados-teste`)
    await page.click('#save')
    await expect(page.locator('#save')).toHaveText('Guardado ✓')
    await page.click('#nextSet')
    await analyse(page, process.env.VELO_E2E_VIDEO!, '110')

    await nav(page, 'home')
    await expect(page.locator('.home-recent [data-open]')).toHaveCount(2)
    await shot(page, `${t}-07-inicio`)
    await nav(page, 'history')
    await expect(page.locator('#body')).toContainText('Semana')
    await shot(page, `${t}-08-historico-semanas`)
    await page.click('#tabN')
    await shot(page, `${t}-09-historico-treino`)
    await page.click('#selBtn')
    await shot(page, `${t}-10-historico-selecao`)
    await nav(page, 'settings')
    await shot(page, `${t}-11-definicoes`)
    for (const [id, name] of [['guide', 'como-filmar'], ['frontGuideBtn', 'filmar-de-frente'], ['halfGuideBtn', 'meio-agachamento'], ['installGuideBtn', 'instalar'], ['weekGuide', 'semana-de-testes']] as const) {
      await page.click(`#${id}`)
      await expect(page.locator('.modal-body.guide')).toBeVisible()
      await shot(page, `${t}-13-guia-${name}`)
      await page.keyboard.press('Escape')
      await expect(page.locator('.modal-body.guide')).toHaveCount(0)
    }

    // vista de frente: calibração
    await nav(page, 'new')
    await page.getByRole('button', { name: 'Mudar' }).click() // sai da "Próxima série"
    await page.locator('[data-ex=agach]').click()
    await page.locator('[data-view=frente]').click()
    await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO_FRONT!)
    await page.click('#next')
    await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
    await shot(page, `${t}-12-calibracao-frente`)

    // teste de queda: calibração
    await nav(page, 'new')
    await page.locator('[data-ex=queda]').click()
    await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
    await page.click('#next')
    await expect(page.locator('#h3')).toBeVisible({ timeout: 60_000 })
    await shot(page, `${t}-14-calibracao-queda`)
  })
}
