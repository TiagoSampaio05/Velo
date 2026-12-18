import type { openRepo } from './repo'
import { findWeek } from '../analysis/testWeeks'
import type { Athlete, DropRecord, Series, Session, SprintRecord, TestWeek } from './model'

type Repo = Awaited<ReturnType<typeof openRepo>>

export const BACKUP_FORMAT = 'velo-backup'
/** v2: + semanas de testes (`weeks`). Cópias v1 abrem-se na mesma (sem semanas). */
export const BACKUP_VERSION = 2

export interface BackupData { athletes: Athlete[]; sessions: Session[]; series: Series[]; sprints: SprintRecord[]; drops: DropRecord[]; weeks: TestWeek[] }
export interface Backup { formato: typeof BACKUP_FORMAT; versao: number; exportadoEm: string; appVersao: string; dados: BackupData }

const KEYS = ['athletes', 'sessions', 'series', 'sprints', 'drops', 'weeks'] as const

/** Tudo o que está no dispositivo, num objeto que se guarda como JSON. Os vídeos nunca são guardados (não ficam na app). */
export async function exportBackup(repo: Repo, appVersao: string, now = new Date()): Promise<Backup> {
  const [athletes, sessions, series, sprints, drops, weeks] = await Promise.all(KEYS.map(k => repo.all(k))) as [Athlete[], Session[], Series[], SprintRecord[], DropRecord[], TestWeek[]]
  return { formato: BACKUP_FORMAT, versao: BACKUP_VERSION, exportadoEm: now.toISOString(), appVersao, dados: { athletes, sessions, series, sprints, drops, weeks } }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Lê e valida um ficheiro de cópia. Lança um Error com uma mensagem que diz o que está mal. Nada é escrito aqui. */
export function parseBackup(text: string): Backup {
  let j: unknown
  try { j = JSON.parse(text.replace(/^﻿/, '')) } catch { throw new Error('O ficheiro não é uma cópia da Velo (não é JSON válido).') }
  if (!isObj(j) || j.formato !== BACKUP_FORMAT) throw new Error('O ficheiro não é uma cópia da Velo.')
  if (typeof j.versao !== 'number' || j.versao > BACKUP_VERSION) throw new Error('Esta cópia é de uma versão mais recente da Velo. Atualiza a app antes de restaurar.')
  if (!isObj(j.dados)) throw new Error('A cópia está incompleta (faltam os dados).')
  const d = j.dados
  const out = {} as Record<string, unknown[]>
  for (const k of KEYS) {
    const list = d[k] ?? []
    if (!Array.isArray(list)) throw new Error(`A cópia está danificada: “${k}” devia ser uma lista.`)
    const seen = new Set<string>()
    list.forEach((it, i) => {
      if (!isObj(it) || typeof it.id !== 'string' || !it.id) throw new Error(`A cópia está danificada: “${k}” #${i + 1} não tem id.`)
      if (seen.has(it.id)) throw new Error(`A cópia está danificada: “${k}” tem o id ${it.id} repetido.`)
      seen.add(it.id)
      if (k === 'athletes' && typeof it.nome !== 'string') throw new Error(`A cópia está danificada: o atleta #${i + 1} não tem nome.`)
      if (k === 'series' && (!Array.isArray(it.reps) || !isObj(it.trajetoria) || typeof it.atletaId !== 'string' || typeof it.exercicio !== 'string' || !(typeof it.cargaKg === 'number')))
        throw new Error(`A cópia está danificada: a série #${i + 1} está incompleta.`)
      if (k === 'drops' && !isObj(it.trajetoria)) throw new Error(`A cópia está danificada: o teste de queda #${i + 1} está incompleto.`)
    })
    out[k] = list
  }
  return { formato: BACKUP_FORMAT, versao: j.versao, exportadoEm: String(j.exportadoEm ?? ''), appVersao: String(j.appVersao ?? ''), dados: out as unknown as BackupData }
}

export interface ImportCount { novos: number; substituidos: number }
export type ImportReport = Record<(typeof KEYS)[number], ImportCount>

/**
 * Prepara a cópia para juntar ao que existe. Os atletas juntam-se pelo id, nunca pelo nome. As semanas de testes têm ids
 * aleatórios em cada telemóvel, por isso uma semana com o mesmo nome (ex. "Testes · dezembro 2026") junta-se à que já existe e
 * as séries passam a apontar para ela.
 */
async function prepare(repo: Repo, b: Backup): Promise<BackupData> {
  const have = await repo.all('weeks')
  const remap = new Map<string, string>()
  const weeks: TestWeek[] = []
  for (const w of b.dados.weeks) {
    if (have.some(x => x.id === w.id)) { weeks.push(w); continue }
    const same = findWeek([...have, ...weeks], w.nome)
    if (same) remap.set(w.id, same.id); else weeks.push(w)
  }
  const series = b.dados.series.map(s => (s.semanaId && remap.has(s.semanaId) ? { ...s, semanaId: remap.get(s.semanaId) } : s))
  return { ...b.dados, weeks, series }
}

/** Quantos registos a restauração acrescenta e quantos substitui (mesmo id), sem escrever nada. */
export async function previewImport(repo: Repo, b: Backup): Promise<ImportReport> {
  const d = await prepare(repo, b)
  const rep = {} as ImportReport
  for (const k of KEYS) {
    const have = new Set((await repo.all(k)).map(x => x.id))
    const list = d[k]
    rep[k] = { novos: list.filter(x => !have.has(x.id)).length, substituidos: list.filter(x => have.has(x.id)).length }
  }
  return rep
}

export interface AthleteImport {
  id: string
  nome: string
  /** O atleta ainda não existe neste dispositivo. */
  novo: boolean
  /** Já existe outro atleta, com outro id, com o mesmo nome: ficam separados. */
  mesmoNomeOutroId: boolean
  novas: number
  substituidas: number
  /** Das análises que entram, quantas são de teste (de uma semana de testes), e as semanas. */
  testes: number
  semanas: string[]
}

/** O que a cópia traz, atleta a atleta (nada é escrito). Serve ao treinador para ver o que entrou de cada telemóvel. */
export async function summarizeImport(repo: Repo, b: Backup): Promise<AthleteImport[]> {
  const d = await prepare(repo, b)
  const [haveA, haveS, haveW] = await Promise.all([repo.all('athletes'), repo.all('series'), repo.all('weeks')])
  const haveIds = new Set(haveS.map(s => s.id)), weekName = new Map([...haveW, ...d.weeks].map(w => [w.id, w.nome]))
  const ids = [...new Set([...d.athletes.map(a => a.id), ...d.series.map(s => s.atletaId)])]
  return ids.map(id => {
    const a = d.athletes.find(x => x.id === id) ?? haveA.find(x => x.id === id)
    const mine = d.series.filter(s => s.atletaId === id)
    const nome = a?.nome ?? 'Sem nome'
    return {
      id, nome, novo: !haveA.some(x => x.id === id),
      mesmoNomeOutroId: haveA.some(x => x.id !== id && x.nome.trim().localeCompare(nome.trim(), 'pt', { sensitivity: 'base' }) === 0),
      novas: mine.filter(s => !haveIds.has(s.id)).length, substituidas: mine.filter(s => haveIds.has(s.id)).length,
      testes: mine.filter(s => s.semanaId).length,
      semanas: [...new Set(mine.filter(s => s.semanaId).map(s => weekName.get(s.semanaId!) ?? '?'))],
    }
  }).sort((x, y) => x.nome.localeCompare(y.nome, 'pt'))
}

/** Junta a cópia ao que já existe: o que não existe é acrescentado e o que tem o mesmo id é substituído. Nunca apaga nada. */
export async function importBackup(repo: Repo, b: Backup): Promise<ImportReport> {
  const rep = await previewImport(repo, b)
  const d = await prepare(repo, b)
  for (const k of KEYS) for (const it of d[k]) await repo.put(k, it as never)
  return rep
}

/** Nome do ficheiro da cópia, por exemplo velo-copia-2026-12-17.json. */
export const backupFileName = (now = new Date()) => `velo-copia-${now.toISOString().slice(0, 10)}.json`
