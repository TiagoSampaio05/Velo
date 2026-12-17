import { openRepo } from '../storage/repo'

let repo: ReturnType<typeof openRepo> | null = null
/** Repositório local (IndexedDB), aberto uma só vez. */
export const db = () => (repo ??= openRepo())
