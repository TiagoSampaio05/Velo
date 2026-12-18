/** Apagamento à espera do fim do "Desfazer" (um de cada vez). Fecha-se antes de qualquer ecrã novo ler o IndexedDB. */
let pending: (() => Promise<void>) | null = null
export const setPending = (f: (() => Promise<void>) | null) => { pending = f }
export const hasPending = () => pending !== null
export const flushPending = async () => { await pending?.() }
