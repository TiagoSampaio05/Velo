import type { openRepo } from './repo'
import type { Athlete, Series } from './model'

type Repo = Awaited<ReturnType<typeof openRepo>>

export interface AthleteSummary { id: string; nome: string; analises: number; /** Nome para mostrar: igual ao nome, ou com uma referência do id quando há outro atleta com o mesmo nome. */ rotulo: string }

const sameName = (a: string, b: string) => a.trim().localeCompare(b.trim(), 'pt', { sensitivity: 'base' }) === 0

/**
 * Nome para mostrar de cada atleta (por id). Dois atletas com o mesmo nome (por exemplo dois "João" vindos de telemóveis diferentes,
 * que se juntam pelo id e nunca pelo nome) distinguem-se por uma referência de 4 letras do id.
 */
export function athleteLabels(athletes: Array<Pick<Athlete, 'id' | 'nome'>>): Map<string, string> {
  return new Map(athletes.map(a => [a.id, athletes.some(o => o.id !== a.id && sameName(o.nome, a.nome)) ? `${a.nome} · ref. ${a.id.replace(/[^a-z0-9]/gi, '').slice(-4)}` : a.nome]))
}

/** Atletas por ordem alfabética, cada um com o nº de análises guardadas. */
export function summarize(athletes: Athlete[], series: Array<Pick<Series, 'atletaId'>>): AthleteSummary[] {
  const n = new Map<string, number>()
  for (const s of series) n.set(s.atletaId, (n.get(s.atletaId) ?? 0) + 1)
  const lab = athleteLabels(athletes)
  return athletes.map(a => ({ id: a.id, nome: a.nome, analises: n.get(a.id) ?? 0, rotulo: lab.get(a.id)! })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
}

/** Valida um nome de atleta: devolve o nome limpo ou lança um Error com a razão. `others` são os nomes dos outros atletas. */
export function checkName(raw: string, others: string[]): string {
  const nome = raw.trim().replace(/\s+/g, ' ')
  if (!nome) throw new Error('Escreve o nome do atleta.')
  if (nome.length > 60) throw new Error('O nome tem de ter no máximo 60 letras.')
  if (others.some(o => o.localeCompare(nome, 'pt', { sensitivity: 'base' }) === 0)) throw new Error(`Já existe um atleta chamado “${nome}”.`)
  return nome
}

export async function addAthlete(repo: Repo, id: string, raw: string): Promise<Athlete> {
  const nome = checkName(raw, (await repo.all('athletes')).map(a => a.nome))
  return repo.put('athletes', { id, nome })
}

export async function renameAthlete(repo: Repo, id: string, raw: string): Promise<Athlete> {
  const all = await repo.all('athletes')
  const a = all.find(x => x.id === id)
  if (!a) throw new Error('O atleta já não existe.')
  const nome = checkName(raw, all.filter(x => x.id !== id).map(x => x.nome))
  return repo.put('athletes', { ...a, nome })
}

/** Apaga o atleta e as suas análises e sprints (os testes de queda não pertencem a atletas). Devolve quantas análises foram apagadas. */
export async function deleteAthlete(repo: Repo, id: string): Promise<number> {
  const series = (await repo.all('series')).filter(s => s.atletaId === id)
  for (const s of series) await repo.remove('series', s.id)
  for (const s of (await repo.all('sprints')).filter(x => x.atletaId === id)) await repo.remove('sprints', s.id)
  await repo.remove('athletes', id)
  return series.length
}
