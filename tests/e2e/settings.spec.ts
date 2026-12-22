import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

/** Definições: acrescentar, renomear e apagar atletas; guardar a cópia de segurança e restaurá-la depois de apagar tudo. */
test('definições: atletas e cópia de segurança (ida e volta)', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=settings]:visible').first().click()
  await expect(page.locator('h1')).toContainText('Definições')

  // acrescentar, recusar repetido, renomear
  await page.fill('#newName', 'Ana')
  await page.click('#addAthlete')
  await expect(page.locator('.athlete-row')).toHaveCount(1)
  await page.fill('#newName', 'ana')
  await page.click('#addAthlete')
  await expect(page.locator('#newName-err')).toContainText('Já existe')
  await page.getByRole('button', { name: 'Renomear Ana' }).click()
  await page.fill('#rn', 'Ana Maria')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.locator('.athlete-row')).toContainText('Ana Maria')

  // uma análise guardada para esse atleta (escrita direta na base, como a app a guardaria)
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok, ko) => { const r = indexedDB.open('velo'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) })
    const ath: Array<{ id: string }> = await new Promise(ok => { const r = db.transaction('athletes').objectStore('athletes').getAll(); r.onsuccess = () => ok(r.result) })
    const rep = { s: 0, e: 1, pk: 0, pe: 1, mv: 0.5, mpv: 0.6, pv: 0.8, tpv: 0.3, dur: 1, disp: 0.5, fm: 1, fp: 1, pm: 1, pp: 1 }
    const tx = db.transaction(['sessions', 'series'], 'readwrite')
    tx.objectStore('sessions').put({ id: '2026-12-17', data: '2026-12-17' })
    tx.objectStore('series').put({ id: 'seed', atletaId: ath[0]!.id, sessaoId: '2026-12-17', exercicio: 'agach', cargaKg: 100, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.003, versaoAlgoritmo: 1, trajetoria: { t: [0], x: [0], y: [0], confianca: [1] }, reps: [rep] })
    await new Promise(ok => { tx.oncomplete = ok })
    db.close()
  })
  await page.locator('[data-screen=home]:visible').first().click()
  await page.locator('[data-screen=settings]:visible').first().click()
  await expect(page.locator('.athlete-row')).toContainText('1 análise')

  // cópia de segurança: descarrega o ficheiro
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')])
  expect(dl.suggestedFilename()).toMatch(/^velo-copia-\d{4}-\d{2}-\d{2}\.json$/)
  const path = await dl.path()
  const bk = JSON.parse(readFileSync(path, 'utf8'))
  expect(bk.dados.athletes).toHaveLength(1)
  expect(bk.dados.series).toHaveLength(1)
  await expect(page.locator('#bkOk')).toContainText('1 análises')

  // apagar o atleta (confirmação com o número de análises)
  await page.getByRole('button', { name: 'Apagar Ana Maria' }).click()
  await expect(page.getByRole('dialog')).toContainText('1 análise')
  await page.getByRole('button', { name: 'Apagar', exact: true }).click()
  await expect(page.locator('.athlete-row')).toHaveCount(0)

  // restaurar: um ficheiro inválido é recusado; o certo volta a pôr tudo
  await page.setInputFiles('#importFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"formato":"outra"}') })
  await expect(page.locator('#bkErr')).toContainText('não é uma cópia da Velo')
  await page.setInputFiles('#importFile', path)
  await expect(page.getByRole('dialog')).toContainText('acrescentar')
  await page.getByRole('button', { name: 'Restaurar', exact: true }).click()
  await expect(page.locator('#bkOk')).toContainText('Cópia restaurada')
  await expect(page.locator('.athlete-row')).toContainText('Ana Maria')
  await expect(page.locator('.athlete-row')).toContainText('1 análise')

  // um exercício desconhecido: mensagem clara e nada entra
  const alien = JSON.parse(readFileSync(path, 'utf8'))
  alien.dados.athletes.push({ id: 'novo', nome: 'Não entra' })
  alien.dados.series[0].exercicio = 'pesoMorto'
  await page.setInputFiles('#importFile', { name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(alien)) })
  await expect(page.locator('#bkErr')).toContainText('não conhece (“pesoMorto”)')
  await expect(page.locator('.athlete-row')).toHaveCount(1)

  // registos estranhos que já estejam guardados: o Início e o Histórico abrem e dizem-no
  await page.evaluate(async s => {
    const db: IDBDatabase = await new Promise(ok => { const r = indexedDB.open('velo'); r.onsuccess = () => ok(r.result) })
    const tx = db.transaction(['series', 'drops'], 'readwrite')
    tx.objectStore('series').put({ ...s, id: 'estranho' })
    tx.objectStore('drops').put({ id: 'estranho' })
    await new Promise(ok => { tx.oncomplete = ok })
    db.close()
  }, alien.dados.series[0])
  await page.locator('[data-screen=home]:visible').first().click()
  await expect(page.locator('.home-recent [data-open]')).toHaveCount(1)
  await expect(page.locator('.view-warn')).toContainText('2 registos guardados não aparecem')
  await page.locator('[data-screen=history]:visible').first().click()
  await expect(page.locator('h1')).toContainText('Histórico')
  await expect(page.locator('.view-warn')).toContainText('2 registos guardados não aparecem')
  await page.locator('[data-screen=settings]:visible').first().click()

  // valores por defeito
  await page.selectOption('#defEx', 'agach')
  await page.fill('#defDiam', '40')
  await page.locator('#defDiam').blur()
  await page.locator('[data-screen=new]:visible').first().click()
  await expect(page.locator('[data-ex=agach]')).toHaveClass(/selected/)
  expect(errors).toEqual([])
})
