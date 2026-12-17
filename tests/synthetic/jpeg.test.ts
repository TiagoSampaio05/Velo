import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { encodeJpeg } from './jpeg'
import { makeClip } from './render'

const hasCv = (() => { try { execFileSync('python3', ['-c', 'import cv2'], { stdio: 'ignore' }); return true } catch { return false } })()

test('JPEG: estrutura válida (SOI, EOI, byte stuffing)', () => {
  const f = makeClip('agach', { name: 'b' }).frame(0)
  const j = encodeJpeg(f)
  expect([j[0], j[1], j[j.length - 2], j[j.length - 1]]).toEqual([0xff, 0xd8, 0xff, 0xd9])
  const sos = j.findIndex((b, i) => b === 0xff && j[i + 1] === 0xda)
  for (let i = sos + 10; i < j.length - 2; i++) if (j[i] === 0xff) expect(j[i + 1], `FF solto em ${i}`).toBe(0)
})

test.skipIf(!hasCv)('JPEG: um descodificador real (OpenCV) lê o frame com erro médio < 2 níveis', () => {
  const f = makeClip('agach', { name: 'b' }).frame(0)
  const dir = mkdtempSync(join(tmpdir(), 'velo-jpg-'))
  writeFileSync(join(dir, 'a.jpg'), encodeJpeg(f))
  const out = execFileSync('python3', ['-I', '-c', 'import cv2,sys;i=cv2.imread(sys.argv[1],0);sys.stdout.buffer.write(i.tobytes())', join(dir, 'a.jpg')], { maxBuffer: 1 << 26 })
  expect(out.length).toBe(f.w * f.h)
  let e = 0
  for (let i = 0; i < out.length; i++) e += Math.abs(out[i]! - f.g[i]!)
  expect(e / out.length).toBeLessThan(2)
})
