import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** Acessibilidade e largura (docs/design/REVISAO-UI.md, 2026-12-22): axe nos seis ecrãs e nada para lá da borda a 320, 360 e 390 px. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

/** Elementos que passam da borda direita. O scrollWidth não serve: no telemóvel o viewport alarga com o conteúdo. O que está dentro de uma zona com scroll próprio não conta. */
const beyond = (page: Page, w: number) => page.evaluate(w => [...document.querySelectorAll<HTMLElement>('body *')].filter(e => {
  const r = e.getBoundingClientRect()
  if (!r.width || r.right <= w + 0.5) return false
  for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible' && a.getBoundingClientRect().right <= w + 0.5) return false
  return true
}).map(e => `${e.tagName}#${e.id}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`), w)

/** Cartões seguidos (um por baixo do outro) com menos de 14 px entre eles. */
const glued = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.panel + .panel')].filter(e => e.getClientRects().length && e.previousElementSibling!.getClientRects().length).map(e => ({ gap: e.getBoundingClientRect().top - e.previousElementSibling!.getBoundingClientRect().bottom, t: e.querySelector('h2')?.textContent })).filter(g => g.gap < 13.5))

async function check(page: Page, name: string) {
  await page.waitForTimeout(350) // a animação de entrada baixa o contraste
  for (const w of [320, 360, 390]) {
    await page.setViewportSize({ width: w, height: 844 })
    await page.waitForTimeout(100)
    expect(await beyond(page, w), `${name} a ${w} px`).toEqual([])
    expect(await glued(page), `${name} a ${w} px: cartões colados`).toEqual([])
  }
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`), `${name}: axe`).toEqual([])
}
const nav = (page: Page, s: string) => page.locator(`.mobile-nav [data-screen=${s}]`).click()

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme })
    test(`axe e largura nos ecrãs principais (${scheme})`, async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'Saltar' }).click()
      expect(await page.evaluate(() => document.body.classList.contains('dark')), 'sem escolha guardada segue o sistema').toBe(scheme === 'dark')

      // "Continuar" está sempre ativo e diz o que falta, junto ao campo
      await nav(page, 'new')
      await expect(page.locator('h1')).toBeFocused()
      await expect(page).toHaveTitle('Nova análise · Velo')
      await expect(page.locator('.mobile-nav [aria-current=page]')).toHaveText(/Analisar/)
      await page.locator('[data-ex=agach]').click()
      await expect(page.locator('[data-ex=agach]')).toHaveAttribute('aria-pressed', 'true')
      await page.click('#next')
      await expect(page.locator('#aname')).toBeFocused()
      await expect(page.locator('#aname')).toHaveAttribute('aria-invalid', 'true')
      await expect(page.locator('#aname')).toHaveAttribute('aria-describedby', 'aname-err')
      await expect(page.locator('#aname-err')).toBeInViewport()
      await check(page, 'Nova análise')
      await page.fill('#aname', 'Atleta acessível')
      await expect(page.locator('#aname-err')).toHaveCount(0)

      await page.fill('#load', '100')
      await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
      await page.click('#next')
      await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
      await expect(page.locator('#tag[role=status]')).toContainText('Disco detetado')
      await check(page, 'Calibração')
      // corte com o teclado
      const end = page.locator('#hR'), before = Number(await end.getAttribute('aria-valuenow'))
      await end.focus(); await page.keyboard.press('ArrowLeft')
      await expect.poll(async () => Number(await end.getAttribute('aria-valuenow'))).toBeCloseTo(before - 0.1, 1)
      await page.keyboard.press('End')
      await page.locator('#line').focus(); await page.keyboard.press('End')
      await expect(page.locator('#line')).toHaveAttribute('aria-valuenow', (await page.locator('#line').getAttribute('aria-valuemax'))!)

      await page.click('#ok')
      await expect(page.locator('.sync')).toBeHidden()
      await expect(page.getByRole('progressbar')).toBeVisible()
      await expect(page.locator('#progLive')).toHaveText(/^Análise a (25|50|75)%$/, { timeout: 60_000 })
      await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
      await page.check('#isTest')
      const x = (id: string) => page.locator(`label.check:has(${id}) b`).evaluate(e => e.getBoundingClientRect().left)
      expect(await x('#failedAttempt'), '"Tentativa falhada" alinhada com "É um teste"').toBeCloseTo(await x('#isTest'), 0)
      await check(page, 'Resultados')
      await page.click('#save')
      await expect(page.locator('#save')).toHaveText('Guardado ✓')

      // mais duas semanas de testes e uma tentativa falhada sem repetições, "a verificar"
      await page.evaluate(async () => {
        const db: IDBDatabase = await new Promise(ok => { const r = indexedDB.open('velo'); r.onsuccess = () => ok(r.result) })
        const tx = db.transaction(['series', 'weeks'], 'readwrite'), series = tx.objectStore('series'), weeks = tx.objectStore('weeks')
        const one = (st: IDBObjectStore): Promise<any> => new Promise(ok => { const r = st.getAll(); r.onsuccess = () => ok(r.result[0]) })
        const s = await one(series), w = await one(weeks)
        for (const [i, mes] of ['2026-10', '2026-11'].entries()) {
          weeks.put({ ...w, id: `w${i}`, nome: `Testes · ${mes}`, mes })
          for (const kg of [80, 100]) series.put({ ...s, id: `${mes}-${kg}`, cargaKg: kg, semanaId: `w${i}` })
        }
        series.put({ ...s, id: 'f', cargaKg: 140, falhada: true, reps: [], verificar: ['algo'] })
        await new Promise(ok => { tx.oncomplete = ok })
        db.close()
      })
      await nav(page, 'home')
      await expect(page.locator('[data-open]').first()).toBeVisible()
      await expect(page.getByRole('button', { name: /Agachamento.*100,0 kg.*m\/s.*\d{2}:\d{2}/ }).first()).toBeVisible()
      await check(page, 'Início')
      await nav(page, 'history')
      await page.locator('.week-details summary').first().click()
      // cargas de referência: o mês em cada valor e a diferença sem scroll lateral
      const ref = page.locator('.ref-row:not(.table-head)').first()
      await expect(ref).toContainText('out 26'); await expect(ref).toContainText('nov 26')
      expect(await page.locator('.ref-scroll').evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true)
      await check(page, 'Histórico, semanas')
      await page.click('#tabN')
      await expect(page.locator('.history-kpis')).toContainText('100,0 kg') // a falhada de 140 kg não conta
      await expect(page.locator('.history-kpis')).not.toContainText('—')
      const row = page.locator('.row-wrap', { hasText: 'a verificar' })
      const tag = (await row.locator('.check-tag').last().boundingBox())!, del = (await row.locator('.del-btn').boundingBox())!
      expect(tag.x + tag.width, '"a verificar" não tapa o "Apagar"').toBeLessThanOrEqual(del.x)
      await expect(row.getByRole('button', { name: 'Apagar Agachamento, 140,0 kg' })).toBeVisible()
      await check(page, 'Histórico, treino')
      await nav(page, 'settings')
      await check(page, 'Definições')
    })
  })
}

test('guia com o telemóvel deitado (844×390): botões sempre à vista, só o texto faz scroll', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  const dlg = page.getByRole('dialog', { name: 'Como filmar' })
  for (let i = 0; i < 4; i++) {
    const last = i === 3
    for (const name of last ? ['Anterior', 'Percebi'] : ['Anterior', 'Seguinte', 'Saltar']) await expect(dlg.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    expect(await dlg.evaluate(e => e.scrollHeight <= e.clientHeight + 1), 'a janela não faz scroll').toBe(true)
    expect((await dlg.locator('.guide-text').boundingBox())!.height, 'altura do texto (px)').toBeGreaterThan(100)
    if (!last) await dlg.getByRole('button', { name: 'Seguinte' }).click()
  }
})

test('com "reduzir movimento" nada anima; quem já escolheu um tema mantém-no', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await page.addInitScript(() => localStorage.setItem('velo.theme', 'light'))
  await page.goto('/')
  await expect(page.locator('.screen')).toHaveCSS('animation-name', 'none')
  expect(await page.evaluate(() => document.body.classList.contains('dark'))).toBe(false)
})

/** Cópia de segurança com duas semanas de testes de agachamento: cargas espalhadas (estimativa fiável) e cargas juntas (pouco fiável). */
function seedBackup() {
  const v = (kg: number) => 0.31 + 0.015 * (100 - kg)
  const rep = (kg: number) => ({ s: 0, e: 1, pk: 0, pe: 1, mv: v(kg), mpv: v(kg), pv: v(kg) * 1.6, tpv: 0, dur: 1, disp: 0.5, fm: 900, fp: 1000, pm: 400, pp: 700 })
  const serie = (semanaId: string, dia: string) => (kg: number) => ({ id: `${semanaId}-${kg}`, atletaId: 'a1', sessaoId: dia, exercicio: 'agach', cargaKg: kg, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.003, versaoAlgoritmo: 2, trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: [rep(kg)], semanaId, guardadaEm: `${dia}T12:00:00.000Z` })
  const dados = {
    athletes: [{ id: 'a1', nome: 'Atleta margem' }], sessions: ['2026-11-10', '2026-12-10'].map(d => ({ id: d, data: d })), sprints: [], drops: [],
    weeks: [{ id: 'w1', nome: 'Testes · novembro 2026', mes: '2026-11' }, { id: 'w2', nome: 'Testes · dezembro 2026', mes: '2026-12' }],
    series: [...[40, 55, 70, 80, 100].map(serie('w1', '2026-11-10')), ...[70, 75, 80, 100].map(serie('w2', '2026-12-10'))],
  }
  return { name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ formato: 'velo-backup', versao: 2, exportadoEm: '2026-12-11T10:00:00.000Z', appVersao: '0.7.0', dados })) }
}
async function restoreSeed(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Saltar' }).click()
  await nav(page, 'settings')
  await page.setInputFiles('#importFile', seedBackup())
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click()
  await expect(page.locator('#bkOk')).toContainText('Cópia restaurada')
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`1RM com margem (${scheme})`, () => {
    test.use({ colorScheme: scheme, permissions: ['clipboard-read', 'clipboard-write'] })
    test(`mostra "± kg" e "Pouco fiável" em todo o lado, sem passar da borda (${scheme})`, async ({ page }) => {
      await restoreSeed(page)
      await nav(page, 'history')
      const rm = page.locator('[data-metric=rm]')
      await expect(rm).toContainText('100 kg ± 16')
      await expect(rm).toContainText('Pouco fiável. Junta uma série mais leve, por volta de 50% do máximo.')
      for (const row of ['.week-row', '.vs-row']) {
        await expect(page.locator(`${row}:not(.table-head)`).nth(0)).toContainText('100 kg ± 6')
        await expect(page.locator(`${row}:not(.table-head)`).nth(0)).not.toContainText('Pouco fiável')
        await expect(page.locator(`${row}:not(.table-head)`).nth(1)).toContainText('Pouco fiável')
      }
      await page.locator('.week-details summary').first().click()
      await expect(page.locator('.week-profile').first()).toContainText('por volta de 50% do máximo')
      await check(page, 'Histórico, semanas de testes')
      await page.screenshot({ path: `tests/e2e/.tmp/shots/margem-${scheme}.png`, fullPage: true })
      await page.locator('[data-weekcsv=w2]').click()
      const lines = (await page.evaluate(() => navigator.clipboard.readText())).trim().split('\r\n')
      expect(lines[0]).toMatch(/;1rm_estimado$/)
      expect(lines[1]).toMatch(/;100 kg ± 16 \(pouco fiável\)$/)
      await rm.press('Enter')
      await expect(page.getByRole('dialog', { name: '1RM estimado' })).toContainText('margem')
    })
  })
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`lembrete de cópia (${scheme})`, () => {
    test.use({ colorScheme: scheme })
    test(`cancelar a partilha não conta, "Agora não" volta daí a 7 dias, guardar tira o cartão (${scheme})`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __share: string; __shared: number }
        w.__share = 'AbortError'; w.__shared = 0
        navigator.canShare = () => true
        navigator.share = async d => { w.__shared++; if (d?.files?.[0]?.type !== 'application/json') throw new Error('sem ficheiro'); if (w.__share) throw new DOMException('x', w.__share) }
      })
      await restoreSeed(page)
      await expect(page.locator('#lastBackup')).toContainText('Ainda não guardaste nenhuma cópia')
      await nav(page, 'home')
      const box = page.locator('#bkBox')
      await expect(box).toContainText('Tens 9 análises e nenhuma cópia')
      await check(page, 'Início com o lembrete')
      await page.screenshot({ path: `tests/e2e/.tmp/shots/lembrete-${scheme}.png` })
      const shared = () => page.evaluate(() => (window as unknown as { __shared: number }).__shared)
      expect(await shared()).toBe(0) // nada sai sem um toque

      await page.click('#bkSave')
      await expect.poll(shared).toBe(1)
      await expect(page.locator('#bkSave')).toBeEnabled()
      await expect(box).toBeVisible()
      expect(await page.evaluate(() => localStorage.getItem('velo.backup.last'))).toBeNull()

      await page.click('#bkLater')
      await expect(box).toHaveCount(0)
      const back = async (days: number) => { await page.clock.setFixedTime(Date.now() + days * 86_400_000); await nav(page, 'history'); await nav(page, 'home'); await expect(page.locator('h1')).toContainText('Bom treino') }
      await back(6.9)
      await expect(box).toHaveCount(0)
      await back(7.1)
      await expect(box).toBeVisible()

      // partilha recusada por outra razão: fica o download
      await page.evaluate(() => { (window as unknown as { __share: string }).__share = 'NotAllowedError' })
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkSave')])
      expect(dl.suggestedFilename()).toMatch(/\.json$/)
      await expect(box).toHaveCount(0)
      await expect(page.locator('#bkOk')).toContainText('Cópia guardada')
      await nav(page, 'settings')
      await expect(page.locator('#lastBackup')).toContainText('Última cópia:')
      await check(page, 'Definições')
    })
  })
}
