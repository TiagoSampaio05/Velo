import type { Disc } from './disc'
import type { GrayFrame, StepResult, TrackSample } from './manager'

/** Mensagens entre a interface e o worker de seguimento. Cada pedido tem um id; a resposta repete-o. */
export type Req =
  | { id: number; type: 'findDisc'; frame: GrayFrame; rMin: number; rMax: number }
  | { id: number; type: 'start'; frame: GrayFrame; x: number; y: number; t: number; templateRadius?: number; discRadius?: number }
  | { id: number; type: 'step'; frame: GrayFrame; t: number }
  | { id: number; type: 'resume'; frame: GrayFrame; x: number; y: number; t: number }

export interface ValueMap {
  findDisc: Disc | null
  /** Primeiro ponto seguido (o centro pode ser ajustado ao círculo), ou null se o alvo não couber. */
  start: TrackSample | null
  step: StepResult
  resume: boolean
}

export type Res = { id: number; value: unknown } | { id: number; error: string }
