import type { openRepo } from './repo'
import { findWeek } from '../analysis/testWeeks'
import { isObj, recordProblem } from './check'
import { localDay } from './dates'
import type { Athlete, Dated, DropRecord, Series, Session, SprintRecord, TestWeek } from './model'

type Repo = Awaited<ReturnType<typeof openRepo>>

export const BACKUP_FORMAT = 'velo-backup'
/** v2: + semanas de testes (`weeks`). Cópias v1 abrem-se na mesma (sem semanas). */
export const BACKUP_VERSION = 2

export interface BackupData { athletes: Athlete[]; sessions: Session[]; series: Series[]; sprints: SprintRecord[]; drops: DropRecord[]; weeks: TestWeek[] }
export interface Backup { formato: typeof BACKUP_FORMAT; versao: number; exportadoEm: string; appVersao: string; dados: BackupData }

const KEYS = ['athletes', 'sessions', 'series', 'sprints', 'drops', 'weeks'] as const
const NAMES: Record<(typeof KEYS)[number], string> = { athletes: 'o atleta', sessions: 'a sessão', series: 'a série', sprints: 'o sprint', drops: 'o teste de queda', weeks: 'a semana de testes' }

/** Tudo o que está no dispositivo, num objeto que se guarda como JSON. Os vídeos nunca são guardados (não ficam na app). */
export async function exportBackup(repo: Repo, appVersao: string, now = new Date()): Promise<Backup> {
  const [athletes, sessions, series, sprints, drops, weeks] = await Promise.all(KEYS.map(k => repo.all(k))) as [Athlete[], Session[], Series[], SprintRecord[], DropRecord[], TestWeek[]]
  return { formato: BACKUP_FORMAT, versao: BACKUP_VERSION, exportadoEm: now.toISOString(), appVersao, dados: { athletes, sessions, series, sprints, drops, weeks } }
}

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
      const bad = recordProblem(k, it)
      if (bad?.startsWith('tem um exercício')) throw new Error(`Não importei nada: a análise #${i + 1} da cópia ${bad}. Atualiza a app e tenta outra vez.`)
      if (bad) throw new Error(`A cópia está danificada: ${NAMES[k]} #${i + 1} ${bad}.`)
    })
    out[k] = list
  }
  return { formato: BACKUP_FORMAT, versao: j.versao, exportadoEm: String(j.exportadoEm ?? ''), appVersao: String(j.appVersao ?? ''), dados: out as unknown as BackupData }
}

/** `mantidos`: o mesmo id já cá está com uma versão mais recente, que fica. */
export interface ImportCount { novos: number; substituidos: number; mantidos: number }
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

type Rec = Dated & { id: string; guardadaEm?: string; versaoAlgoritmo?: number }
/** Data da última alteração; sem ela (0.6.0 ou anterior) vale a hora da análise, e sem nenhuma o registo é o mais antigo. */
const changedAt = (r: Rec) => Date.parse(r.alteradaEm ?? r.guardadaEm ?? '') || 0

/**
 * O que acontece a um registo da cópia: com o mesmo id fica a versão alterada mais recentemente. Com a mesma data fica a da cópia, a não ser
 * que a de cá já esteja recalculada com um algoritmo mais novo (recalcular não é uma alteração do utilizador e não muda a data).
 */
function fate(inc: Rec, cur: Rec | undefined): keyof ImportCount {
  if (!cur) return 'novos'
  const d = changedAt(inc) - changedAt(cur)
  return d > 0 || (d === 0 && (inc.versaoAlgoritmo ?? 0) >= (cur.versaoAlgoritmo ?? 0)) ? 'substituidos' : 'mantidos'
}

/** O que a restauração vai escrever, e a contagem. Não escreve nada. */
async function plan(repo: Repo, b: Backup): Promise<{ write: BackupData; rep: ImportReport }> {
  const d = await prepare(repo, b)
  const rep = {} as ImportReport, write = {} as Record<string, Rec[]>
  for (const k of KEYS) {
    const have = new Map((await repo.all(k) as Rec[]).map(x => [x.id, x]))
    rep[k] = { novos: 0, substituidos: 0, mantidos: 0 }
    write[k] = (d[k] as Rec[]).filter(x => { const f = fate(x, have.get(x.id)); rep[k][f]++; return f !== 'mantidos' })
  }
  return { write: write as unknown as BackupData, rep }
}

/** Quantos registos a restauração acrescenta, quantos substitui e quantos ficam como estão (mesmo id), sem escrever nada. */
export const previewImport = async (repo: Repo, b: Backup): Promise<ImportReport> => (await plan(repo, b)).rep

export interface AthleteImport {
  id: string
  nome: string
  /** O atleta ainda não existe neste dispositivo. */
  novo: boolean
  /** Já existe outro atleta, com outro id, com o mesmo nome: ficam separados. */
  mesmoNomeOutroId: boolean
  novas: number
  substituidas: number
  /** Já cá estão com uma versão mais recente: ficam como estão. */
  mantidas: number
  /** Das análises que entram, quantas são de teste (de uma semana de testes), e as semanas. */
  testes: number
  semanas: string[]
}

/** O que a cópia traz, atleta a atleta (nada é escrito). Serve ao treinador para ver o que entrou de cada telemóvel. */
export async function summarizeImport(repo: Repo, b: Backup): Promise<AthleteImport[]> {
  const d = await prepare(repo, b)
  const [haveA, haveS, haveW] = await Promise.all([repo.all('athletes'), repo.all('series'), repo.all('weeks')])
  const have = new Map(haveS.map(s => [s.id, s])), weekName = new Map([...haveW, ...d.weeks].map(w => [w.id, w.nome]))
  const ids = [...new Set([...d.athletes.map(a => a.id), ...d.series.map(s => s.atletaId)])]
  return ids.map(id => {
    const a = d.athletes.find(x => x.id === id) ?? haveA.find(x => x.id === id)
    const mine = d.series.filter(s => s.atletaId === id)
    const n = (f: keyof ImportCount) => mine.filter(s => fate(s, have.get(s.id)) === f).length
    const nome = a?.nome ?? 'Sem nome'
    return {
      id, nome, novo: !haveA.some(x => x.id === id),
      mesmoNomeOutroId: haveA.some(x => x.id !== id && x.nome.trim().localeCompare(nome.trim(), 'pt', { sensitivity: 'base' }) === 0),
      novas: n('novos'), substituidas: n('substituidos'), mantidas: n('mantidos'),
      testes: mine.filter(s => s.semanaId).length,
      semanas: [...new Set(mine.filter(s => s.semanaId).map(s => weekName.get(s.semanaId!) ?? '?'))],
    }
  }).sort((x, y) => x.nome.localeCompare(y.nome, 'pt'))
}

/** Junta a cópia ao que já existe, numa só transação (ou entra tudo, ou nada): acrescenta o que falta e, com o mesmo id, fica a versão mais recente. Nunca apaga nada. */
export async function importBackup(repo: Repo, b: Backup): Promise<ImportReport> {
  const { write, rep } = await plan(repo, b)
  await repo.putAll(write)
  return rep
}

/** Nome do ficheiro da cópia, por exemplo velo-copia-2026-12-17.json. */
export const backupFileName = (now = new Date()) => `velo-copia-${localDay(now)}.json`

const REMIND_DAYS = 30, FIRST_AFTER = 3
/**
 * Porque é que convém guardar uma cópia, ou null. Só com alterações por copiar, e se nunca houve cópia e já há 3 análises, se passaram
 * 30 dias, ou se se guardou uma semana de testes desde a última. Apagar não conta: não há nada novo a perder.
 */
export function backupDue({ dados }: Backup, last: string | null, now = new Date()): string | null {
  const since = Date.parse(last ?? '') || 0
  const isNew = (r: Rec) => !since || changedAt(r) > since
  if (!KEYS.some(k => (dados[k] as Rec[]).some(isNew))) return null
  if (!since) {
    const n = dados.series.length + dados.drops.length
    return n >= FIRST_AFTER ? `Tens ${n} análises e nenhuma cópia.` : null
  }
  if (dados.series.some(s => s.semanaId && isNew(s))) return 'Guardaste uma semana de testes desde a última cópia.'
  const days = Math.floor((now.getTime() - since) / 86_400_000)
  return days >= REMIND_DAYS ? `A última cópia foi há ${days} dias.` : null
}
