import type { Athlete, Series, Session, SprintRecord } from './model'

const STORES = ['athletes', 'sessions', 'series', 'sprints'] as const
type Store = (typeof STORES)[number]
interface Map_ { athletes: Athlete; sessions: Session; series: Series; sprints: SprintRecord }

const wrap = <T>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) })

/** Repositório local em IndexedDB. Cada objeto tem `id` (chave). */
export async function openRepo(name = 'velo', idb: IDBFactory = indexedDB) {
  const req = idb.open(name, 1)
  req.onupgradeneeded = () => { for (const s of STORES) req.result.createObjectStore(s, { keyPath: 'id' }) }
  const db = await wrap(req)
  const os = (s: Store, m: IDBTransactionMode) => db.transaction(s, m).objectStore(s)
  return {
    put: <S extends Store>(s: S, v: Map_[S]) => wrap(os(s, 'readwrite').put(v)).then(() => v),
    get: <S extends Store>(s: S, id: string) => wrap(os(s, 'readonly').get(id)) as Promise<Map_[S] | undefined>,
    all: <S extends Store>(s: S) => wrap(os(s, 'readonly').getAll()) as Promise<Map_[S][]>,
    remove: (s: Store, id: string) => wrap(os(s, 'readwrite').delete(id)).then(() => undefined),
    close: () => db.close(),
  }
}

/** Pede armazenamento persistente (o Safari pode apagar dados de sites não instalados). Devolve se foi concedido. */
export async function requestPersistence(): Promise<boolean> {
  return (await navigator.storage?.persist?.()) ?? false
}
