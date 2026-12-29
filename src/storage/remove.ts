import type { openRepo } from './repo'
import type { DropRecord, Series, TestWeek } from './model'

type Repo = Awaited<ReturnType<typeof openRepo>>

/** O que apagar: séries e testes de queda por id, e as semanas de testes que o utilizador também quer apagar. */
export interface Removal { seriesIds: string[]; dropIds: string[]; weekIds: string[] }

/** Semanas que ficam sem nenhuma análise depois de tirar `seriesIds` (só as que tinham análises e perdem todas). */
export function emptiedWeeks(series: Series[], weeks: TestWeek[], seriesIds: string[]): TestWeek[] {
  const gone = new Set(seriesIds)
  return weeks.filter(w => {
    const mine = series.filter(s => s.semanaId === w.id)
    return mine.length > 0 && mine.every(s => gone.has(s.id))
  })
}

/** Semanas de testes a que as análises pertencem (para avisar na confirmação). */
export const weeksOf = (series: Series[], weeks: TestWeek[], seriesIds: string[]): TestWeek[] => {
  const ids = new Set(series.filter(s => seriesIds.includes(s.id)).map(s => s.semanaId))
  return weeks.filter(w => ids.has(w.id))
}

/**
 * Apaga de vez do IndexedDB e limpa o que ficaria a apontar para o vazio: as sessões que já nenhuma série ou teste de queda
 * usa. O perfil, o 1RM estimado, a velocidade mínima pessoal e os gráficos não se guardam (calculam-se das séries), por isso
 * recalculam-se sozinhos. O CSV e a cópia de segurança leem das mesmas lojas.
 */
export async function commitRemoval(repo: Repo, r: Removal): Promise<void> {
  const sessions = new Set<string>()
  for (const id of r.seriesIds) { const s: Series | undefined = await repo.get('series', id); if (s) sessions.add(s.sessaoId); await repo.remove('series', id) }
  for (const id of r.dropIds) { const d: DropRecord | undefined = await repo.get('drops', id); if (d) sessions.add(d.sessaoId); await repo.remove('drops', id) }
  for (const id of r.weekIds) await repo.remove('weeks', id)
  await removeUnusedSessions(repo, sessions)
}

/** Apaga, das sessões dadas, as que já nenhuma série, teste de queda ou sprint usa. */
export async function removeUnusedSessions(repo: Repo, sessions: Iterable<string>): Promise<void> {
  const used = new Set([...(await repo.all('series')).map(s => s.sessaoId), ...(await repo.all('drops')).map(d => d.sessaoId), ...(await repo.all('sprints')).map(s => s.sessaoId)])
  for (const id of sessions) if (!used.has(id)) await repo.remove('sessions', id)
}
