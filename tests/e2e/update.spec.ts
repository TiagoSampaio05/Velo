import { existsSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { build } from 'vite'

/**
 * Atualização da PWA com dois builds verdadeiros (versões 9.0.0 e 9.0.1, com workers de nome diferente, como numa release), servidos na
 * mesma origem: a "publicação" troca a pasta servida, e os ficheiros da versão antiga passam a dar 404, como no GitHub Pages.
 */
const dir = (v: string) => join(import.meta.dirname, '.tmp', `dist-${v}`)
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
let server: Server, url: string, served: string

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  for (const v of ['9.0.0', '9.0.1']) {
    await build({
      logLevel: 'error', define: { __APP_VERSION__: JSON.stringify(v) }, build: { outDir: dir(v), emptyOutDir: true },
      worker: { plugins: () => [{ name: 'worker-version', transform: (code: string, id: string) => (id.includes('tracking/worker.ts') ? `${code}\nself.name = ${JSON.stringify(v)}` : null) }] },
    })
  }
  server = createServer((req, res) => {
    const p = new URL(req.url!, 'http://x').pathname
    const f = join(dir(served), p === '/' ? 'index.html' : p)
    if (!existsSync(f)) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
  })
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
  url = `http://localhost:${(server.address() as AddressInfo).port}/`
})
test.afterAll(() => { server?.close(); for (const v of ['9.0.0', '9.0.1']) rmSync(dir(v), { recursive: true, force: true }) })

/** Abre a versão antiga, já controlada pelo service worker, e fecha o guia. */
const openOld = async (page: Page) => {
  served = '9.0.0'
  await page.goto(url)
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true) // logo na primeira visita
  await expect(page.locator('p.version')).toHaveText('Velo v9.0.0')
}
/** Publica a versão nova e espera que o browser a instale. */
const publish = async (page: Page) => {
  served = '9.0.1'
  await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), { message: 'versão nova instalada e à espera' }).toBe(true)
}
const startAnalysis = async (page: Page) => {
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta release')
  await page.fill('#load', '100')
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
}
const finishAnalysis = async (page: Page) => {
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
}

test('a versão nova espera: a primeira análise depois da release acaba, e só entra com "Atualizar"', async ({ page }) => {
  const failed: string[] = []
  page.on('response', r => { if (r.status() >= 400) failed.push(r.url()) })
  await openOld(page)
  await publish(page)
  const bar = page.locator('.update-bar')
  await expect(bar).toBeVisible()
  await expect(bar).toContainText('Nova versão disponível')

  await startAnalysis(page)
  await expect(bar).toBeHidden() // a meio de uma análise não se oferece
  await finishAnalysis(page)
  await expect(bar).toBeHidden() // resultados por guardar
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  expect(failed, 'nenhum ficheiro da versão antiga em falta').toEqual([])

  await page.locator('[data-screen=home]:visible').first().click()
  await expect(page.locator('p.version')).toHaveText('Velo v9.0.0')
  await page.click('#updateApp')
  await expect(page.locator('p.version')).toHaveText('Velo v9.0.1')
  await expect(bar).toBeHidden()
  await expect(page.locator('.home-recent [data-open]')).toHaveCount(1) // a análise continua lá
})

test('sem tocar em "Atualizar", a versão nova entra ao reabrir a app', async ({ page, context }) => {
  await openOld(page)
  await publish(page)
  await page.close()
  const again = await context.newPage()
  await again.goto(url)
  await expect(again.locator('p.version')).toHaveText('Velo v9.0.1')
})

test('"Atualizar" noutro separador não recarrega uma análise a meio', async ({ page, context }) => {
  await openOld(page)
  await startAnalysis(page)
  const other = await context.newPage()
  await other.goto(url)
  await publish(other)
  await other.click('#updateApp')
  await expect(other.locator('p.version')).toHaveText('Velo v9.0.1')
  await finishAnalysis(page) // o vídeo escolhido, o worker e o ecrã são os da versão antiga
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  await page.locator('[data-screen=home]:visible').first().click()
  await page.click('#updateApp')
  await expect(page.locator('p.version')).toHaveText('Velo v9.0.1')
})
