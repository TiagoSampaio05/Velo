import { afterEach, expect, test, vi } from 'vitest'
import { newId } from '../src/storage/id'

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
afterEach(() => vi.unstubAllGlobals())

test('usa crypto.randomUUID quando existe', () => {
  expect(newId({ randomUUID: () => '11111111-2222-4333-8444-555555555555' })).toBe('11111111-2222-4333-8444-555555555555')
})

test('sem randomUUID (contexto não seguro) gera um UUID v4 com getRandomValues', () => {
  const ids = new Set(Array.from({ length: 200 }, () => newId({ getRandomValues: ((a: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(a)) as never })))
  expect(ids.size).toBe(200)
  for (const id of ids) expect(id).toMatch(V4)
})

const fill = (v: number) => ({ getRandomValues: ((a: Uint8Array) => a.fill(v)) as never })

test('com todos os bytes a 0xff a versão e a variante ficam certas', () => {
  expect(newId(fill(0xff))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
})

test('o global sem randomUUID, como no Safari em http://192.168.x.x', () => {
  vi.stubGlobal('crypto', fill(7))
  expect(newId()).toMatch(V4)
})

test('sem crypto nenhum ainda devolve um id v4 (último recurso)', () => {
  vi.stubGlobal('crypto', undefined)
  expect(newId()).toMatch(V4)
})
