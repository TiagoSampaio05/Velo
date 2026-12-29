import { LIFTS } from '../analysis/exercises'
import type { Draft } from '../storage/model'
import { db } from './db'
import { flow, resetFlow, type Flow } from './state'

/** O que se guarda da análise (tudo menos o vídeo, que não sobrevive a um recarregamento). */
const KEYS = ['athleteId', 'athleteName', 'exercise', 'massKg', 'slow', 'filmDate', 'recFps', 'fileName', 'trimStart', 'trimEnd', 'trimMode', 'target', 'discR', 'diameterCm', 'mPerPx', 'discFlat', 'pair', 'view', 'front', 'samples', 'decisions', 'fileFps', 'analysedAt', 'stats'] as const

/** Guarda o rascunho da análise em curso (substitui o anterior). Nunca falha para o utilizador: sem IndexedDB só não há rascunho. */
export async function saveDraft(): Promise<void> {
  try {
    const dados: Record<string, unknown> = {}
    for (const k of KEYS) dados[k] = flow[k]
    await (await db()).put('drafts', { id: 'current', guardadoEm: new Date().toISOString(), dados })
  } catch { /* shortcut: o rascunho é uma rede de segurança, não se mostra erro; rever se houver queixas de rascunhos que faltam */ }
}

export async function clearDraft(): Promise<void> {
  try { await (await db()).remove('drafts', 'current') } catch { /* idem */ }
}

type Saved = Pick<Flow, (typeof KEYS)[number]>

/** O rascunho, se existir e tiver o formato certo (um rascunho estragado apaga-se). */
export async function loadDraft(): Promise<{ guardadoEm: string; dados: Saved } | null> {
  try {
    const d: Draft | undefined = await (await db()).get('drafts', 'current')
    if (!d) return null
    const x = d.dados as Partial<Saved> | null
    if (x && typeof x.exercise === 'string' && x.exercise in LIFTS && Array.isArray(x.samples) && x.samples.length > 0 && x.mPerPx! > 0 && x.fileFps! > 0) return { guardadoEm: d.guardadoEm, dados: x as Saved }
    await clearDraft()
  } catch { /* sem rascunho */ }
  return null
}

/** Põe o rascunho no estado da análise, pronto para abrir os Resultados. */
export function restoreDraft(d: { dados: Saved }) {
  resetFlow()
  Object.assign(flow, d.dados)
}
