/**
 * UUID v4 para os ids guardados. `crypto.randomUUID` só existe em contextos seguros (HTTPS ou localhost): no iPhone,
 * através do servidor de desenvolvimento em http://192.168.x.x, não existe e quebrava o "Continuar". `getRandomValues`
 * existe em qualquer contexto; sem crypto nenhum (não deve acontecer) cai em Math.random, que serve para ids locais.
 */
export function newId(c: Partial<Pick<Crypto, 'randomUUID' | 'getRandomValues'>> | undefined = globalThis.crypto): string {
  if (typeof c?.randomUUID === 'function') return c.randomUUID()
  const b = new Uint8Array(16)
  if (typeof c?.getRandomValues === 'function') c.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6]! & 0x0f) | 0x40 // versão 4
  b[8] = (b[8]! & 0x3f) | 0x80 // variante RFC 4122
  const h = Array.from(b, x => x.toString(16).padStart(2, '0'))
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`
}
