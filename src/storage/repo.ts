import { recordProblem } from './check'
import type { Athlete, Draft, DropRecord, Series, Session, SprintRecord, TestWeek } from './model'

const STORES = ['athletes', 'sessions', 'series', 'sprints', 'drops', 'weeks', 'drafts'] as const
type Store = (typeof STORES)[number]
interface Map_ { athletes: Athlete; sessions: Session; series: Series; sprints: SprintRecord; drops: DropRecord; weeks: TestWeek; drafts: Draft }

const wrap = <T>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) })

/** Repositório local em IndexedDB. Cada objeto tem `id` (chave). */
export async function openRepo(name = 'velo', idb: IDBFactory = indexedDB) {
  // v1: athletes, sessions, series, sprints. v2: + drops. v3: + weeks (semanas de testes). v4: + drafts (rascunho da análise em curso). Só cria as lojas que faltam, para não perder dados.
  const req = idb.open(name, 4)
  req.onupgradeneeded = () => {
    for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' })
  }
  const db = await wrap(req)
  const os = (s: Store, m: IDBTransactionMode) => db.transaction(s, m).objectStore(s)
  return {
    /** Guarda uma alteração feita aqui, com a data de agora. */
    put: <S extends Store>(s: S, v: Map_[S]) => { const w = { ...v, alteradaEm: new Date().toISOString() }; return wrap(os(s, 'readwrite').put(w)).then(() => w) },
    /** Escreve tudo numa só transação (ou entra tudo, ou nada), com as datas de alteração que os registos já trazem. */
    putAll: (d: { [S in Store]?: Map_[S][] }) => new Promise<void>((ok, ko) => {
      const stores = STORES.filter(s => d[s]?.length)
      if (!stores.length) { ok(); return }
      const tx = db.transaction(stores, 'readwrite')
      tx.oncomplete = () => ok()
      tx.onabort = () => ko(tx.error)
      try { for (const s of stores) for (const v of d[s]!) tx.objectStore(s).put(v) } catch (e) { ko(e); tx.abort() }
    }),
    get: <S extends Store>(s: S, id: string) => wrap(os(s, 'readonly').get(id)) as Promise<Map_[S] | undefined>,
    /** Todos os registos que a app sabe mostrar: um estranho (de outra versão, ou estragado) fica guardado mas não chega aos ecrãs. */
    all: async <S extends Store>(s: S) => ((await wrap(os(s, 'readonly').getAll())) as Map_[S][]).filter(v => recordProblem(s, v) === null),
    /** Quantos registos guardados `all` deixa de fora. */
    strange: async () => (await Promise.all(STORES.map(async s => ((await wrap(os(s, 'readonly').getAll())) as unknown[]).filter(v => recordProblem(s, v) !== null).length))).reduce((a, b) => a + b, 0),
    remove: (s: Store, id: string) => wrap(os(s, 'readwrite').delete(id)).then(() => undefined),
    close: () => db.close(),
  }
}

/** Pede armazenamento persistente (o Safari pode apagar dados de sites não instalados). Devolve se foi concedido. */
export async function requestPersistence(): Promise<boolean> {
  // navigator.storage não existe em contextos não seguros (http://192.168.x.x): sem ele, devolve false
  try { return (await navigator.storage?.persist?.()) ?? false } catch { return false }
}
