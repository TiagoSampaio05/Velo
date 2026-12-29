import { isDay, localDay } from '../storage/dates'
import { fpsFromTimestamps } from './timebase'

/** O que o próprio ficheiro diz do vídeo; `null` no que faltar. */
export interface MovieInfo { fps: number | null; date: FilmDate | null }
/** Dia da filmagem (AAAA-MM-DD). `sure`: a câmara escreveu-o; senão é a data em que o ficheiro foi criado, que num vídeo convertido é a da conversão. */
export interface FilmDate { day: string; sure: boolean }

/** Tamanho a partir do qual um moov não é plausível (o de um vídeo de minutos tem dezenas de kB). */
const MAX_MOOV = 64 * 1024 * 1024
interface Box { type: string; at: number; end: number }

/** Caixas filhas entre `at` e `end`. Para no primeiro tamanho impossível: um ficheiro estragado não pode prender nem rebentar a app. */
function boxes(v: DataView, at: number, end: number): Box[] {
  const out: Box[] = []
  while (at + 8 <= end) {
    let size = v.getUint32(at), head = 8
    if (size === 1 && at + 16 <= end) { size = Number(v.getBigUint64(at + 8)); head = 16 } else if (size === 0) size = end - at
    if (size < head || at + size > end) break
    out.push({ type: String.fromCharCode(...[4, 5, 6, 7].map(i => v.getUint8(at + i))), at: at + head, end: at + size })
    at += size
  }
  return out
}

/** A caixa no fim de um caminho ("mdia/minf/stbl"). */
const find = (v: DataView, b: Box, path: string): Box | undefined => path.split('/').reduce<Box | undefined>((p, t) => p && boxes(v, p.at, p.end).find(x => x.type === t), b)

/** O conteúdo da caixa `moov`, lido por fatias: pode estar no fim de um ficheiro de centenas de MB, que nunca se carrega inteiro. */
async function readMoov(file: Blob): Promise<DataView | null> {
  for (let at = 0; at + 8 <= file.size;) {
    const h = new DataView(await file.slice(at, at + 16).arrayBuffer())
    let size = h.getUint32(0), head = 8
    if (size === 1 && h.byteLength === 16) { size = Number(h.getBigUint64(8)); head = 16 } else if (size === 0) size = file.size - at
    if (size < head) return null
    if (h.getUint32(4) === 0x6d6f6f76) return size > MAX_MOOV ? null : new DataView(await file.slice(at + head, at + size).arrayBuffer()) // "moov"
    at += size
  }
  return null
}

/**
 * Instantes de apresentação (s) dos frames: durações (stts) somadas, mais o desvio de cada frame (ctts: a ordem no ficheiro não é a de
 * apresentação), sem os que a lista de edição deixa antes do início. As durações sozinhas enganam na câmara lenta do iPhone, onde variam.
 */
function frameTimes(v: DataView, trak: Box): number[] {
  const mdhd = find(v, trak, 'mdia/mdhd'), stbl = find(v, trak, 'mdia/minf/stbl')
  const stts = stbl && find(v, stbl, 'stts')
  if (!mdhd || !stts) return []
  const scale = v.getUint32(mdhd.at + (v.getUint8(mdhd.at) === 1 ? 20 : 12))
  /** Tabela de pares (quantos, valor), como a do stts e a do ctts. */
  const runs = (b: Box, f: (n: number, x: number) => void) => { const n = v.getUint32(b.at + 4); for (let i = 0; i < n; i++) f(v.getUint32(b.at + 8 + 8 * i), v.getInt32(b.at + 12 + 8 * i)) }
  const ts: number[] = []
  let t = 0
  runs(stts, (n, d) => { for (let i = 0; i < n && ts.length < 1e6; i++) { ts.push(t); t += d } })
  const ctts = find(v, stbl, 'ctts')
  let k = 0
  if (ctts) runs(ctts, (n, off) => { for (let i = 0; i < n && k < ts.length; i++) ts[k++]! += off })
  const elst = find(v, trak, 'edts/elst')
  let start = 0
  if (elst && v.getUint8(elst.at) === 0) for (let i = v.getUint32(elst.at + 4) - 1; i >= 0; i--) { const m = v.getInt32(elst.at + 12 + 12 * i); if (m >= 0) start = m } // a 1.ª edição com imagem (−1 é um intervalo vazio)
  return ts.filter(x => x >= start).sort((a, b) => a - b).map(x => x / scale)
}

/** `com.apple.quicktime.creationdate`, por exemplo "2026-12-18T15:03:26+0000". Fica o dia no sítio da filmagem, que é o que está escrito. */
function cameraDay(v: DataView, all: Box[]): string | null {
  const meta = all.find(b => b.type === 'meta')
  if (!meta) return null
  const kids = boxes(v, meta.at, meta.end), inner = kids.some(b => b.type === 'keys') ? kids : boxes(v, meta.at + 4, meta.end) // no MP4 a caixa meta leva versão e flags antes
  const keys = inner.find(b => b.type === 'keys'), ilst = inner.find(b => b.type === 'ilst')
  if (!keys || !ilst) return null
  const text = (at: number, end: number) => new TextDecoder().decode(new Uint8Array(v.buffer, v.byteOffset + at, end - at))
  let i = 0
  for (let at = keys.at + 8; at + 8 <= keys.end;) {
    const size = v.getUint32(at)
    if (size < 8 || at + size > keys.end) return null
    i++
    if (text(at + 8, at + size) === 'com.apple.quicktime.creationdate') {
      // o tipo de cada entrada do ilst é o número da chave
      const item = boxes(v, ilst.at, ilst.end).find(b => v.getUint32(b.at - 4) === i), data = item && find(v, item, 'data')
      return data ? text(data.at + 8, data.end).slice(0, 10) : null
    }
    at += size
  }
  return null
}

/** Dia da filmagem: a data que a câmara escreveu, senão a de criação do ficheiro (mvhd, segundos desde 1904 em UTC; vem a zero em muitos vídeos convertidos). */
function filmDate(v: DataView, all: Box[]): FilmDate | null {
  const ok = (d: string | null): d is string => isDay(d) && d >= '2000-01-01' && d <= localDay()
  const cam = cameraDay(v, all)
  if (ok(cam)) return { day: cam, sure: true }
  const mvhd = all.find(b => b.type === 'mvhd')
  if (!mvhd) return null
  const s = v.getUint8(mvhd.at) === 1 ? Number(v.getBigUint64(mvhd.at + 4)) : v.getUint32(mvhd.at + 4)
  const day = localDay(new Date((s - 2_082_844_800) * 1000))
  return ok(day) ? { day, sure: false } : null
}

/** Lê os fps e o dia da filmagem de um MP4 ou MOV sem reproduzir o vídeo. null se não for um desses ficheiros, ou se não tiver o que é preciso. */
export async function readMovie(file: Blob): Promise<MovieInfo | null> {
  try {
    const v = await readMoov(file)
    if (!v) return null
    const all = boxes(v, 0, v.byteLength)
    const trak = all.find(b => { const h = b.type === 'trak' && find(v, b, 'mdia/hdlr'); return h && v.getUint32(h.at + 8) === 0x76696465 }) // "vide"
    return { fps: trak ? fpsFromTimestamps(frameTimes(v, trak)) : null, date: filmDate(v, all) }
  } catch { return null } // ficheiro estragado: mede-se por reprodução
}
