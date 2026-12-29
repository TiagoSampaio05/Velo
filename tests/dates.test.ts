import { afterAll, beforeAll, expect, test } from 'vitest'
import { filmDateProblem, isDay, localDay } from '../src/storage/dates'
import { recordProblem } from '../src/storage/check'
import { dropWhen, sortKey, whenOf } from '../src/ui/saved'

const tz = process.env.TZ
beforeAll(() => { process.env.TZ = 'Europe/Lisbon' })
afterAll(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz })

test('o dia é o local: no horário de verão, entre a meia-noite e a 1h não fica o dia anterior', () => {
  const d = new Date('2026-07-14T23:30:00Z') // 00:30 de dia 15 em Lisboa
  expect(d.toISOString().slice(0, 10)).toBe('2026-07-14')
  expect(localDay(d)).toBe('2026-07-15')
})

test('data da filmagem: só dias que existem e nunca no futuro', () => {
  expect(isDay('2026-02-28')).toBe(true)
  for (const v of ['2026-02-30', '2026-13-01', '26-01-01', '', undefined, 20260101]) expect(isDay(v), String(v)).toBe(false)
  const now = new Date(2026, 11, 29, 0, 10)
  expect(filmDateProblem('2026-12-29', now)).toBeNull()
  expect(filmDateProblem('2026-12-30', now)).toContain('futuro')
  expect(filmDateProblem('', now)).toContain('Escolhe')
})

test('ordem e data a mostrar: manda o dia da filmagem; a hora só aparece se a análise foi no mesmo dia', () => {
  const old = { guardadaEm: '2026-12-20T10:00:00.000Z' } // até à 0.7.0, sem data de filmagem
  const late = { guardadaEm: '2026-12-29T10:00:00.000Z', dataFilmagem: '2026-12-18' } // filmada antes, analisada depois
  const same = { guardadaEm: '2026-12-20T18:00:00.000Z', dataFilmagem: '2026-12-20' }
  expect([late, old, same].sort((a, b) => sortKey(b, '').localeCompare(sortKey(a, '')))).toEqual([same, old, late])
  expect(whenOf(late, '2026-12-18')).not.toMatch(/\d:\d\d|\dh/)
  expect(whenOf(same, '2026-12-20')).toMatch(/18:00|18h00/)
  expect(whenOf(old, '2026-12-20')).toMatch(/10:00|10h00/)
  expect(dropWhen({ data: '2026-12-29T10:00:00.000Z', dataFilmagem: '2026-12-18' } as never)).toBe(whenOf(late, ''))
})

test('cópia de segurança: a data da filmagem é opcional, mas se vier tem de ser um dia', () => {
  const drop = { id: 'd', sessaoId: 'x', data: '2026-12-18T10:00:00.000Z', fatorCamaraLenta: 1, gMs2: 9.8, erroPct: 0, trajetoria: {} }
  const bad = (extra: object) => recordProblem('drops', { ...drop, ...extra })
  expect(bad({})).toBeNull()
  expect(bad({ dataFilmagem: '2026-12-18' })).toBeNull()
  expect(bad({ dataFilmagem: '18/12/2026' })).toBe('está incompleto')
})
