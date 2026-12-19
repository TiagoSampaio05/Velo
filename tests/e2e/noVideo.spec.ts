import { expect, test, type Page } from '@playwright/test'

const REAL = 'docs/dados/testes-tiago-2026-27.csv'
const go = (page: Page, s: string) => page.locator(`[data-screen=${s}]:visible`).first().click()
const confirm = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name }).click()

test('resultados sem vídeo: importar o CSV real, evolução out–dez, acrescentar à mão, corrigir, apagar e desfazer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()

  // CSV com erros: não importa nada e diz as linhas
  await go(page, 'settings')
  await page.setInputFiles('#csvFile', { name: 'mau.csv', mimeType: 'text/csv', buffer: Buffer.from('atleta;exercicio;semana;mes;carga_kg;falhada\nAna;Supino;M I;2026-10;80;nao\nAna;Agachmento;M I;2026-10;100;nao\nAna;Supino;M I;2026-10;xx;nao\n') })
  await expect(page.locator('#csvErr')).toContainText('Não importei nada')
  await expect(page.locator('#csvErr')).toContainText('Linha 3')
  await expect(page.locator('#csvErr')).toContainText('Linha 4')

  // ficheiro real: resumo, confirmar
  await page.setInputFiles('#csvFile', REAL)
  const dlg = page.getByRole('dialog')
  await expect(dlg).toContainText('16')
  await expect(dlg).toContainText('1 atleta')
  await expect(dlg).toContainText('3 semanas de testes')
  await confirm(page, 'Importar')
  await expect(page.locator('#csvOk')).toContainText('Importei 16 resultados')
  // segunda vez: nada de novo (não duplica)
  await page.setInputFiles('#csvFile', REAL)
  await expect(page.locator('#csvOk')).toContainText('Nada de novo')

  // evolução de out a dez no gráfico, com a legenda "sem vídeo"
  await go(page, 'history')
  await page.selectOption('#fa', { label: 'Tiago Sampaio' })
  await page.selectOption('#fl', 'agach')
  const chart = page.locator('#wk svg')
  await expect(chart).toBeVisible()
  for (const m of ['out 26', 'nov 26', 'dez 26']) await expect(chart).toContainText(m)
  await expect(chart).toContainText('sem vídeo')
  await expect(page.locator('.week-row').filter({ has: page.getByText('Mesociclo II', { exact: true }) })).toContainText('120,0 kg')
  await expect(page.locator('.vs-row').filter({ has: page.getByText('Mesociclo III', { exact: true }) })).toContainText('sem vídeo')
  await expect(page.locator('.mvt-card')).toContainText('Ainda sem valor pessoal')

  // acrescentar à mão (carga de uma semana que já existe)
  await page.selectOption('#fl', 'supino')
  await page.click('#addNv')
  await expect(page.getByRole('dialog')).toContainText('Acrescentar resultado sem vídeo')
  await page.fill('#nvWeek', 'Mesociclo III')
  await page.fill('#nvLoad', '92,5')
  await page.click('#nvSave')
  await expect(page.locator('details[data-week]').first()).toBeVisible()
  await page.locator('details[data-week] summary').first().click()
  const row = page.locator('.row-wrap').filter({ hasText: '92,5 kg' })
  await expect(row).toContainText('sem vídeo')
  await expect(page.locator('.week-row').filter({ has: page.getByText('Mesociclo III', { exact: true }) })).toContainText('92,5 kg')

  // corrigir: abre o formulário (não os Resultados)
  await row.locator('.open-row').click()
  await expect(page.getByRole('dialog')).toContainText('Corrigir resultado sem vídeo')
  await page.fill('#nvLoad', '93')
  await page.click('#nvSave')
  await page.locator('details[data-week] summary').first().click()
  await expect(page.locator('.row-wrap').filter({ hasText: '93,0 kg' })).toContainText('sem vídeo')
  await expect(page.locator('.row-wrap').filter({ hasText: '92,5 kg' })).toHaveCount(0)

  // apagar com Desfazer
  const r93 = page.locator('.row-wrap').filter({ hasText: '93,0 kg' })
  await r93.getByRole('button', { name: 'Apagar' }).click()
  await confirm(page, 'Apagar')
  await expect(page.locator('.undo-toast')).toContainText('Análise apagada')
  await expect(page.locator('.row-wrap').filter({ hasText: '93,0 kg' })).toHaveCount(0)
  await page.locator('.undo-toast [data-undo]').click()
  await expect(page.locator('.row-wrap').filter({ hasText: '93,0 kg' })).toHaveCount(1)

  // nada disto cria análises com vídeo: o Início mostra "sem vídeo" e o mês
  await go(page, 'home')
  await expect(page.locator('.home-recent [data-open]').first()).toContainText('sem vídeo')
})

test.describe('a 390×720', () => {
  test.use({ viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true })
  test('os ecrãs com resultados sem vídeo não têm scroll horizontal', async ({ page }) => {
    const noScroll = async (name: string) => {
      const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
      if (process.env.VELO_SHOTS) await page.screenshot({ path: `${process.env.VELO_SHOTS}/nv-${name}.png`, fullPage: true })
      expect(w.sw, `${name}: scroll horizontal`).toBeLessThanOrEqual(w.iw)
    }
    await page.goto('/')
    await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
    await page.locator('.mobile-nav [data-screen=settings]').click()
    await page.setInputFiles('#csvFile', REAL)
    await noScroll('importar-resumo')
    await confirm(page, 'Importar')
    await expect(page.locator('#csvOk')).toContainText('Importei 16')
    await noScroll('definicoes')
    await page.locator('.mobile-nav [data-screen=history]').click()
    await page.selectOption('#fa', { label: 'Tiago Sampaio' })
    await page.selectOption('#fl', 'agach')
    await expect(page.locator('#wk svg')).toBeVisible()
    await noScroll('historico')
    await page.click('#addNv')
    await noScroll('formulario')
    await page.click('#nvCancel')
    await page.locator('.mobile-nav [data-screen=home]').click()
    await noScroll('inicio')
  })
})
