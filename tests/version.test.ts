import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('a versão mostrada na app é a do package.json', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
  expect(__APP_VERSION__).toBe(pkg.version)
  expect(__APP_VERSION__).toMatch(/^\d+\.\d+\.\d+$/)
})
