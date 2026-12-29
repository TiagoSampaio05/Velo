import { backupDue, backupFileName, exportBackup } from '../storage/backup'
import { localDay } from '../storage/dates'
import { db } from './db'
import { getPref, setPref } from './prefs'
import { fmtWhen } from './saved'

const LAST = 'velo.backup.last', SNOOZE = 'velo.backup.snooze'
const SNOOZE_DAYS = 7

/** "Última cópia: 29 dez 2026.", para as Definições. */
export const lastBackupText = (): string => {
  const at = Date.parse(getPref(LAST) ?? '')
  return at ? `Última cópia: ${fmtWhen(localDay(new Date(at)))}.` : 'Ainda não guardaste nenhuma cópia neste telemóvel.'
}

/** Porque é que convém guardar uma cópia agora, ou null (nada por copiar, ou "Agora não" há menos de 7 dias). */
export async function backupReminder(now = new Date()): Promise<string | null> {
  if (Date.parse(getPref(SNOOZE) ?? '') > now.getTime()) return null
  return backupDue(await exportBackup(await db(), ''), getPref(LAST), now)
}
export const snoozeBackup = (now = new Date()): void => setPref(SNOOZE, new Date(now.getTime() + SNOOZE_DAYS * 86_400_000).toISOString())

/**
 * Guarda a cópia: folha de partilha do telemóvel quando aceita ficheiros, senão download. Só corre com um toque do utilizador.
 * Devolve o texto a mostrar, ou null se a partilha foi cancelada (não conta como cópia).
 */
export async function saveBackup(): Promise<string | null> {
  const repo = await db(), b = await exportBackup(repo, __APP_VERSION__), strange = await repo.strange(), name = backupFileName()
  const file = new File([JSON.stringify(b)], name, { type: 'application/json' })
  let shared = false
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); shared = true } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return null
      // outra falha (por exemplo, o iOS já não reconhecer o toque): fica o download
    }
  }
  if (!shared) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file); a.download = name
    document.body.append(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  }
  setPref(LAST, b.exportadoEm)
  return `Cópia guardada (${name}): ${b.dados.athletes.length} atletas, ${b.dados.series.length} análises, ${b.dados.drops.length} testes de queda.${strange ? ` Ficaram de fora ${strange} ${strange === 1 ? 'registo' : 'registos'} que esta versão da Velo não reconhece.` : ''}`
}
