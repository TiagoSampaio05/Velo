import { existsSync, openAsBlob } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { readMovie } from '../src/video/movie'

const u32 = (...n: number[]) => { const b = Buffer.alloc(4 * n.length); n.forEach((x, i) => b.writeInt32BE(x | 0, 4 * i)); return b }
const box = (type: string, ...parts: Buffer[]) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(type, 'latin1'), body]) }
const hdlr = (t: string) => box('hdlr', u32(0, 0), Buffer.from(t), u32(0, 0, 0))
const table = (type: string, rows: number[][]) => box(type, u32(0, rows.length), u32(...rows.flat()))
const trak = (type: string, scale: number, stts: number[][], ctts?: number[][], start = 0) => box('trak',
  box('edts', box('elst', u32(0, 2, 5, -1, 65536, 1000, start, 65536))),
  box('mdia', box('mdhd', u32(0, 0, 0, scale, 0, 0)), hdlr(type), box('minf', box('stbl', table('stts', stts), ...(ctts ? [table('ctts', ctts)] : [])))))
const movie = (...tracks: Buffer[]) => box('moov', box('mvhd', u32(0, 0, 0, 600, 0)), ...tracks)
/** Data em segundos desde 1904 (UTC), como no mvhd. */
const mac = (iso: string) => Date.parse(iso) / 1000 + 2_082_844_800
const dated = (secs: number, camera?: string) => {
  const key = (k: string) => box('mdta', Buffer.from(k))
  const val = (i: number, s: string) => { const d = box('data', u32(1, 0), Buffer.from(s)); return Buffer.concat([u32(d.length + 8, i), d]) }
  return box('moov', box('mvhd', u32(0, secs, secs, 600, 0)),
    ...(camera === undefined ? [] : [box('meta', hdlr('mdta'), box('keys', u32(0, 2), key('com.apple.quicktime.make'), key('com.apple.quicktime.creationdate')), box('ilst', val(1, 'Apple'), val(2, camera)))]))
}
const ftyp = box('ftyp', Buffer.from('qt  '), u32(0))
const file = (...b: Buffer[]) => new Blob(b.map(x => new Uint8Array(x)))

describe('fps lidos do ficheiro', () => {
  test('59,94 fps, com a faixa de som primeiro e o moov no fim', async () => {
    const f = file(ftyp, box('mdat', Buffer.alloc(5000)), movie(trak('soun', 48000, [[250, 1024]]), trak('vide', 60000, [[300, 1001]])))
    expect((await readMovie(f))!.fps).toBe(60)
  })
  test('não lê o ficheiro inteiro: só os cabeçalhos e o moov', async () => {
    const f = file(ftyp, box('mdat', Buffer.alloc(200_000)), movie(trak('vide', 600, [[300, 10]])))
    let read = 0
    const slice = f.slice.bind(f)
    f.slice = (a?: number, b?: number) => { read += b! - a!; return slice(a, b) }
    expect((await readMovie(f))!.fps).toBe(60)
    expect(read).toBeLessThan(2000)
  })
  test('mdat com tamanho de 64 bits', async () => {
    const big = Buffer.concat([u32(1), Buffer.from('mdat'), u32(0, 1016), Buffer.alloc(1000)])
    expect((await readMovie(file(ftyp, big, movie(trak('vide', 600, [[60, 5]])))))!.fps).toBe(120)
  })
  test('ordem de apresentação: as durações alternam, mas os frames mostram-se a 30 fps', async () => {
    // pares (320, 80) por ordem de ficheiro; com o desvio de cada frame saem 0, 200, 400… a 6000 por segundo
    const stts = Array.from({ length: 40 }, (_, i) => [1, i % 2 ? 80 : 320]), ctts = Array.from({ length: 40 }, (_, i) => [1, i % 2 ? -120 : 0])
    expect((await readMovie(file(movie(trak('vide', 6000, stts, ctts)))))!.fps).toBe(30)
  })
  test('sem moov, estragado, cortado ou vazio: null e nunca um valor inventado', async () => {
    const good = Buffer.concat([ftyp, movie(trak('vide', 600, [[300, 10]]))])
    expect(await readMovie(file(Buffer.from('RIFF----WEBM, isto não é um MP4')))).toBeNull()
    expect(await readMovie(file())).toBeNull()
    expect(await readMovie(file(ftyp, u32(0, 0, 0, 0)))).toBeNull()
    expect((await readMovie(file(movie(trak('vide', 600, [])))))!.fps).toBeNull()
    expect((await readMovie(file(movie(trak('soun', 600, [[10, 10]])))))!.fps).toBeNull()
    for (let n = 0; n < good.length; n += 7) await readMovie(file(good.subarray(0, n))) // cortado em qualquer sítio: não rebenta
  })
})

describe('data da filmagem', () => {
  const date = async (...a: Parameters<typeof dated>) => (await readMovie(file(ftyp, dated(...a))))!.date
  test('a da câmara ganha à do ficheiro, e vale o dia no sítio da filmagem', async () => {
    expect(await date(mac('2026-12-20T12:00:00Z'), '2026-12-18T00:30:00+0100')).toEqual({ day: '2026-12-18', sure: true })
  })
  test('sem a da câmara (ou com ela estragada) fica a do ficheiro, a confirmar', async () => {
    expect(await date(mac('2026-12-20T12:00:00Z'))).toEqual({ day: '2026-12-20', sure: false })
    expect(await date(mac('2026-12-20T12:00:00Z'), 'ontem')).toEqual({ day: '2026-12-20', sure: false })
  })
  test('a zero, em 1970 ou no futuro: não há data', async () => {
    for (const s of [0, mac('1970-01-01T12:00:00Z'), mac('2090-01-01T12:00:00Z') % 2 ** 32]) expect(await date(s), String(s)).toBeNull()
    expect(await date(0, '2999-01-01T00:00:00Z')).toBeNull()
  })
})

/** Os fps que a app media por reprodução até à 0.7.0, em cada vídeo real (`test-videos/`, fora do git). */
const REAL: Record<string, number> = {
  'agachamento-real-70kg-60fps.mov': 60, 'agachamento-real-70kg-crf27-720p.mp4': 60, 'supino-real-55kg-60fps.mov': 60,
  'comprimido-agachamento-real-70kg-60fps.mp4': 60, 'comprimido-supino-real-55kg-60fps.mp4': 60,
  'barra-falsa-sinal-60fps.mov': 60, 'queda-camara-lenta.mov': 30, 'queda-normal-60fps-whatsapp.mp4': 60,
}
describe('vídeos reais', () => {
  for (const [name, fps] of Object.entries(REAL)) {
    const path = join(import.meta.dirname, '../test-videos', name)
    test.skipIf(!existsSync(path))(`${name}: ${fps} fps`, async () => { const m = (await readMovie(await openAsBlob(path)))!
      expect(m.fps).toBe(fps)
      // os .mov do iPhone trazem a data da câmara; nos convertidos falta, ou é a da conversão
      expect(m.date?.sure ?? false).toBe(name.endsWith('.mov'))
    })
  }
})
