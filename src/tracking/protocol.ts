import type { Disc } from './disc'
import type { GrayFrame, StepResult } from './manager'

/** Mensagens entre a interface e o worker de seguimento. Cada pedido tem um id; a resposta repete-o. */
export type Req =
  | { id: number; type: 'findDisc'; frame: GrayFrame; rMin: number; rMax: number }
  | { id: number; type: 'start'; frame: GrayFrame; x: number; y: number; t: number }
  | { id: number; type: 'step'; frame: GrayFrame; t: number }
  | { id: number; type: 'resume'; frame: GrayFrame; x: number; y: number; t: number }

export interface ValueMap {
  findDisc: Disc | null
  start: boolean
  step: StepResult
  resume: boolean
}

export type Res = { id: number; value: unknown } | { id: number; error: string }
