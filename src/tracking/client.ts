import type { Disc, PairHint } from './disc'
import type { Box } from './frontDisc'
import type { GrayFrame, StepResult, TrackSample } from './manager'
import type { DiscHint, Req, Res, ValueMap } from './protocol'

type Body<T extends Req['type']> = Omit<Extract<Req, { type: T }>, 'id'>

/** Fala com o worker de seguimento. O buffer do frame é transferido (o frame deixa de ser usável aqui). */
export class TrackingClient {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  private n = 0
  private pending = new Map<number, { ok: (v: unknown) => void; ko: (e: Error) => void }>()

  constructor() {
    this.worker.onmessage = (e: MessageEvent<Res>) => {
      const p = this.pending.get(e.data.id)
      if (!p) return
      this.pending.delete(e.data.id)
      if ('error' in e.data) p.ko(new Error(e.data.error))
      else p.ok(e.data.value)
    }
    this.worker.onerror = e => {
      for (const p of this.pending.values()) p.ko(new Error(e.message || 'Erro no worker de seguimento'))
      this.pending.clear()
    }
  }

  private call<T extends Req['type']>(body: Body<T> & { type: T }): Promise<ValueMap[T]> {
    const id = ++this.n
    return new Promise((ok, ko) => {
      this.pending.set(id, { ok: ok as (v: unknown) => void, ko })
      this.worker.postMessage({ ...body, id }, [body.frame.g.buffer, ...(body.frame.c ? [body.frame.c[0].buffer, body.frame.c[1].buffer] : [])])
    })
  }

  /** Com `hint`, procura o círculo que o utilizador indicou (por um ponto do rebordo ou pelo centro). */
  findDisc(frame: GrayFrame, rMin: number, rMax: number, hint?: DiscHint): Promise<Disc | null> {
    return this.call<'findDisc'>({ type: 'findDisc', frame, rMin, rMax, hint })
  }
  /** Uma observação do par de discos neste frame, a partir de onde se espera o da frente (ver `pairObservation`). */
  pairAt(frame: GrayFrame, x: number, y: number, r: number): Promise<ValueMap['pairAt']> {
    return this.call<'pairAt'>({ type: 'pairAt', frame, x, y, r })
  }
  /** Vista de frente: os dois discos (sem `tap`) ou o disco tocado (com `tap`, em `left`). */
  findFront(frame: GrayFrame, hMin: number, hMax: number, tap?: { x: number; y: number }): Promise<{ left: Box; right: Box | null } | null> {
    return this.call<'findFront'>({ type: 'findFront', frame, hMin, hMax, tap })
  }
  startFront(frame: GrayFrame, l: Box, r: Box, t: number, diameterM: number, opts?: { slow: number; vMax: number }): Promise<TrackSample | null> {
    return this.call<'startFront'>({ type: 'startFront', frame, l, r, t, diameterM, ...(opts ? { opts } : {}) })
  }
  /** `discRadius` (px) segue o disco pelo contorno; `templateRadius` segue por modelo (bola, sem disco). */
  start(frame: GrayFrame, x: number, y: number, t: number, opts: { templateRadius?: number; discRadius?: number; pair?: PairHint | null } = {}): Promise<TrackSample | null> {
    return this.call<'start'>({ type: 'start', frame, x, y, t, ...opts })
  }
  step(frame: GrayFrame, t: number): Promise<StepResult> {
    return this.call<'step'>({ type: 'step', frame, t })
  }
  resume(frame: GrayFrame, x: number, y: number, t: number): Promise<boolean> {
    return this.call<'resume'>({ type: 'resume', frame, x, y, t })
  }
  dispose() { this.worker.terminate(); this.pending.clear() }
}
