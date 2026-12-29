import { expect, test, type Page } from '@playwright/test'

/** Data da filmagem: preenche-se, confirma-se, e é ela que manda no dia da sessão, na ordem, no CSV e no mês da semana de testes. */
test.use({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] })
const nav = (page: Page, s: string) => page.locator(`.mobile-nav [data-screen=${s}]`).click()
const stores = (page: Page) => page.evaluate(async () => {
  const name = (await indexedDB.databases())[0]!.name!
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
  const all = (s: string) => new Promise<Record<string, unknown>[]>(ok => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result) })
  const out = { series: await all('series'), sessions: await all('sessions') }
  db.close()
  return out
})

test('data da filmagem: hoje por confirmar, não aceita o futuro, e muda-se depois nos Resultados', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Saltar' }).click()
  await nav(page, 'new')
  const today = await page.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') })
  const film = page.locator('#filmDate')
  await expect(film).toHaveValue(today)
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta data'); await page.fill('#load', '100')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await expect(page.locator('#filmFrom')).toContainText('Hoje, confirma')

  await film.fill('2099-01-01'); await page.click('#next')
  await expect(page.locator('#filmDate-err')).toContainText('futuro')
  await film.fill('2026-10-05'); await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
  await expect(film).toHaveValue('2026-10-05')
  await page.check('#isTest')
  await expect(page.locator('#weekMonth')).toHaveValue('2026-10') // o mês proposto é o da filmagem
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  let s = await stores(page)
  expect(s.series[0]).toMatchObject({ sessaoId: '2026-10-05', dataFilmagem: '2026-10-05' })
  expect(String(s.series[0]!.guardadaEm).slice(0, 4)).toBe(today.slice(0, 4)) // continua a ser a hora da análise

  // muda a data: a sessão antiga, que ficou vazia, sai
  await film.fill('2026-11-03'); await film.dispatchEvent('change')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  s = await stores(page)
  expect(s.series).toHaveLength(1)
  expect(s.series[0]).toMatchObject({ sessaoId: '2026-11-03', dataFilmagem: '2026-11-03' })
  expect(s.sessions.map(x => x.id)).toEqual(['2026-11-03'])

  await nav(page, 'home')
  await expect(page.locator('.open-row')).toContainText('3')
  await expect(page.locator('.open-row')).toContainText(/nov/i)
})

test('análise antiga, sem data de filmagem: fica como está até se mudar a data', async ({ page }) => {
  const rep = { s: 0, e: 1, pk: 0, pe: 1, mv: 0.5, mpv: 0.5, pv: 0.8, tpv: 0, dur: 1, disp: 0.5, fm: 900, fp: 1000, pm: 400, pp: 700 }
  // 6 s a 60 fps: parado, desce 50 cm em 1,2 s, sobe em 1 s, parado (y do ecrã, para baixo)
  const t = Array.from({ length: 360 }, (_, i) => i / 60), ease = (u: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, u)))) / 2
  const y = t.map(s => 300 + (0.5 / 0.003) * (ease((s - 1.5) / 1.2) - ease((s - 3) / 1)))
  const serie = { id: 's1', atletaId: 'a1', sessaoId: '2026-12-10', exercicio: 'agach', cargaKg: 100, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.003, versaoAlgoritmo: 2, trajetoria: { t, x: t.map(() => 400), y, confianca: t.map(() => 1) }, reps: [rep], guardadaEm: '2026-12-10T12:00:00.000Z' }
  const copy = { formato: 'velo-backup', versao: 2, exportadoEm: '2026-12-11T10:00:00.000Z', appVersao: '0.7.0', dados: { athletes: [{ id: 'a1', nome: 'Antiga' }], sessions: [{ id: '2026-12-10', data: '2026-12-10' }], series: [serie], sprints: [], drops: [], weeks: [] } }
  await page.goto('/')
  await page.getByRole('button', { name: 'Saltar' }).click()
  await nav(page, 'settings')
  await page.setInputFiles('#importFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy)) })
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click()
  await expect(page.locator('#bkOk')).toContainText('Cópia restaurada')
  await nav(page, 'home')
  await page.locator('.open-row').click()
  await expect(page.locator('#filmDate')).toHaveValue('2026-12-10')
  expect((await stores(page)).series[0]).not.toHaveProperty('dataFilmagem')
  await page.locator('#filmDate').fill('2026-12-08'); await page.locator('#filmDate').dispatchEvent('change')
  await expect(page.locator('#save')).toBeEnabled()
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  const s = await stores(page)
  expect(s.series[0]).toMatchObject({ sessaoId: '2026-12-08', dataFilmagem: '2026-12-08', guardadaEm: '2026-12-10T12:00:00.000Z' })
  expect(s.sessions.map(x => x.id)).toEqual(['2026-12-08'])
})
