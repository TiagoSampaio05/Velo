import type { LiftKey } from '../analysis/exercises'
import { findWeek, weekNameFor } from '../analysis/testWeeks'
import type { Athlete, Series, Session, TestWeek } from './model'
import { newId } from './id'

/**
 * Resultados sem vídeo: semanas de testes que não foram filmadas (só a carga). Guardam-se como uma `Series` marcada `semVideo`,
 * sem trajetória nem repetições, para entrarem na carga máxima, no 1RM real, na evolução, no CSV e na cópia de segurança sem
 * mais nenhum caminho. Ficam de fora do perfil carga–velocidade, do 1RM estimado e da velocidade mínima pessoal (ver `testWeeks.ts`).
 */

/** Dia (AAAA-MM-DD) das análises sem vídeo de um mês: não há data exata, só o mês da semana de testes. */
export const dayOfMonth = (mes: string) => `${mes}-01`

export interface NoVideoInput { atletaId: string; exercicio: LiftKey; semanaId: string; mes: string; cargaKg: number; falhada: boolean }

/** A série sem vídeo, com os campos de vídeo vazios. */
export function noVideoSeries(i: NoVideoInput, id: string = newId()): Series {
  return {
    id, atletaId: i.atletaId, sessaoId: dayOfMonth(i.mes), exercicio: i.exercicio, cargaKg: i.cargaKg, vista: 'lado', fpsFicheiro: 0, fatorCamaraLenta: 1,
    metrosPorPixel: 0, versaoAlgoritmo: 0, trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: [], semVideo: true, semanaId: i.semanaId, ...(i.falhada ? { falhada: true } : {}),
  }
}

/** Valida a carga escrita à mão (kg): número maior que 0 e até 600. */
export function checkLoad(n: number): number {
  if (!Number.isFinite(n) || n <= 0) throw new Error('Escreve a carga em kg (maior que 0).')
  if (n > 600) throw new Error('A carga parece demais (máximo 600 kg).')
  return Math.round(n * 10) / 10
}

// ---------- importação de CSV ----------

const fold = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')

/** Exercícios como vêm da folha (sem diferenciar maiúsculas nem acentos). */
const EXERCISES: Record<string, LiftKey> = {
  agachamento: 'agach', 'meio agachamento': 'meioAgach', '1/2 agachamento': 'meioAgach', supino: 'supino', arranque: 'arranque',
  arremesso: 'arremesso', metida: 'metida', 'metida ao peito': 'metida',
}
/** Exercícios da folha que a Velo não tem: aparecem como ignorados, não como erro. */
const IGNORED = new Set(['peso morto', '1/4 agachamento', 'pull over', 'multissaltos', 'multilancamentos', 'multi saltos', 'multi lancamentos'])

export interface CsvRow { line: number; atleta: string; exercicio: LiftKey; semana: string; mes: string; cargaKg: number; falhada: boolean }
export interface CsvIssue { line: number; msg: string }
export interface ParsedCsv { rows: CsvRow[]; ignored: Array<{ line: number; exercicio: string }>; errors: CsvIssue[] }

/** Divide o texto em linhas de campos (separador ';', aspas "…" com "" dentro, CRLF ou LF, BOM). */
function splitCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = [], cur = '', q = false
  const t = text.replace(/^﻿/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ';') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); out.push(row); row = []; cur = '' }
    else cur += c
  }
  if (cur !== '' || row.length) { row.push(cur); out.push(row) }
  return out.filter(r => r.some(c => c.trim() !== ''))
}

const COLS = ['atleta', 'exercicio', 'semana', 'mes', 'carga_kg', 'falhada'] as const

/** Lê o CSV (atleta;exercicio;semana;mes;carga_kg;falhada). Os erros vêm por linha (número da linha do ficheiro, a 1.ª é o cabeçalho). */
export function parseResultsCsv(text: string): ParsedCsv {
  const res: ParsedCsv = { rows: [], ignored: [], errors: [] }
  const lines = splitCsv(text)
  if (!lines.length) { res.errors.push({ line: 1, msg: 'O ficheiro está vazio.' }); return res }
  const head = lines[0]!.map(fold)
  const idx = Object.fromEntries(COLS.map(c => [c, head.indexOf(c)])) as Record<(typeof COLS)[number], number>
  const missing = COLS.filter(c => idx[c] < 0)
  if (missing.length) { res.errors.push({ line: 1, msg: `Faltam colunas no cabeçalho: ${missing.join(', ')}. O separador é “;”.` }); return res }
  lines.slice(1).forEach((f, k) => {
    const line = k + 2
    const get = (c: (typeof COLS)[number]) => (f[idx[c]] ?? '').trim()
    const exRaw = get('exercicio'), ex = fold(exRaw)
    if (IGNORED.has(ex)) { res.ignored.push({ line, exercicio: exRaw }); return }
    const errs: string[] = []
    const lift = EXERCISES[ex]
    if (!get('atleta')) errs.push('falta o atleta')
    if (!lift) errs.push(`exercício “${exRaw}” desconhecido`)
    if (!get('semana')) errs.push('falta a semana')
    const mes = get('mes')
    if (mes && !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) errs.push(`mês “${mes}” inválido (AAAA-MM)`)
    const cRaw = get('carga_kg')
    const carga = /^\d+([.,]\d+)?$/.test(cRaw) ? Number(cRaw.replace(',', '.')) : NaN
    if (!(carga > 0 && carga <= 600)) errs.push(`carga “${cRaw}” inválida`)
    const fRaw = fold(get('falhada'))
    const falhada = ['sim', 's', 'true', '1'].includes(fRaw) ? true : ['nao', 'n', 'false', '0', ''].includes(fRaw) ? false : null
    if (falhada === null) errs.push(`falhada “${get('falhada')}” (sim ou não)`)
    if (errs.length) { res.errors.push({ line, msg: errs.join('; ') }); return }
    res.rows.push({ line, atleta: get('atleta').replace(/\s+/g, ' '), exercicio: lift!, semana: get('semana').replace(/\s+/g, ' '), mes, cargaKg: Math.round(carga * 10) / 10, falhada: falhada! })
  })
  return res
}

/** Semanas do ficheiro (por nome) que ainda não existem e vêm sem mês em todas as linhas: a importação tem de perguntar o mês. */
export function weeksNeedingMonth(rows: CsvRow[], weeks: TestWeek[]): string[] {
  const names = [...new Set(rows.map(r => r.semana))]
  return names.filter(n => !findWeek(weeks, n) && !rows.some(r => r.semana === n && r.mes))
}

export interface ImportPlan {
  athletes: Athlete[]
  weeks: TestWeek[]
  sessions: Session[]
  series: Series[]
  /** Resultados que já existiam (mesmo atleta, exercício, semana e carga) e por isso não se repetem. */
  duplicados: number
  resumo: { atletas: number; atletasNovos: number; semanas: number; semanasNovas: number; resultados: number; ignorados: number }
}

/**
 * O que a importação cria. Atletas e semanas juntam-se pelo nome (sem maiúsculas, acentos nem espaços a mais); as que não existem
 * criam-se. Um resultado já existente (mesmo atleta, exercício, semana e carga) conta como o mesmo e não se repete, nem dentro do
 * ficheiro. `meses` dá o mês das semanas sem mês no ficheiro (ver `weeksNeedingMonth`). Não escreve nada.
 */
export function planImport(p: ParsedCsv, have: { athletes: Athlete[]; weeks: TestWeek[]; series: Series[] }, meses: Record<string, string> = {}, mkId: () => string = newId): ImportPlan {
  const athletes = [...have.athletes], weeks = [...have.weeks]
  const newAthletes: Athlete[] = [], newWeeks: TestWeek[] = [], sessions = new Map<string, Session>()
  const seen = new Set(have.series.filter(s => s.semVideo || s.semanaId).map(s => `${s.atletaId}|${s.exercicio}|${s.semanaId}|${s.cargaKg}`))
  const out: Series[] = []
  let dup = 0
  const usedA = new Set<string>(), usedW = new Set<string>()
  for (const r of p.rows) {
    let a = athletes.find(x => fold(x.nome) === fold(r.atleta))
    if (!a) { a = { id: mkId(), nome: r.atleta }; athletes.push(a); newAthletes.push(a) }
    let w = findWeek(weeks, r.semana)
    if (!w) {
      const mes = r.mes || p.rows.find(x => x.semana === r.semana && x.mes)?.mes || meses[r.semana] || ''
      if (!mes) throw new Error(`Falta o mês da semana “${r.semana}”.`)
      w = { id: mkId(), nome: r.semana, mes }; weeks.push(w); newWeeks.push(w)
    }
    usedA.add(a.id); usedW.add(w.id)
    const key = `${a.id}|${r.exercicio}|${w.id}|${r.cargaKg}`
    if (seen.has(key)) { dup++; continue }
    seen.add(key)
    const s = noVideoSeries({ atletaId: a.id, exercicio: r.exercicio, semanaId: w.id, mes: w.mes, cargaKg: r.cargaKg, falhada: r.falhada }, mkId())
    out.push(s)
    sessions.set(s.sessaoId, { id: s.sessaoId, data: s.sessaoId })
  }
  return {
    athletes: newAthletes, weeks: newWeeks, sessions: [...sessions.values()], series: out, duplicados: dup,
    resumo: { atletas: usedA.size, atletasNovos: newAthletes.length, semanas: usedW.size, semanasNovas: newWeeks.length, resultados: out.length, ignorados: p.ignored.length },
  }
}

export { weekNameFor }

type Repo = Awaited<ReturnType<typeof import('./repo').openRepo>>

/** Escreve o plano (atletas, semanas, sessões que ainda não existem e resultados). */
export async function applyImport(repo: Repo, plan: ImportPlan): Promise<void> {
  for (const a of plan.athletes) await repo.put('athletes', a)
  for (const w of plan.weeks) await repo.put('weeks', w)
  for (const s of plan.sessions) if (!(await repo.get('sessions', s.id))) await repo.put('sessions', s)
  for (const s of plan.series) await repo.put('series', s)
}
