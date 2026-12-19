import type { Disc, PairHint } from './disc'
import type { PairObs } from './pair'
import type { Box } from './frontDisc'
import type { GrayFrame, StepResult, TrackSample } from './manager'

/** Mensagens entre a interface e o worker de seguimento. Cada pedido tem um id; a resposta repete-o. */
/** Pista do utilizador para a procura do disco: um ponto do rebordo, ou o centro (com a distância a que o centro pode estar). */
export interface DiscHint { through?: { x: number; y: number }; center?: { x: number; y: number; maxDist: number } }

export type Req =
  | { id: number; type: 'findDisc'; frame: GrayFrame; rMin: number; rMax: number; hint?: DiscHint }
  | { id: number; type: 'start'; frame: GrayFrame; x: number; y: number; t: number; templateRadius?: number; discRadius?: number; pair?: PairHint | null }
  | { id: number; type: 'pairAt'; frame: GrayFrame; x: number; y: number; r: number }
  | { id: number; type: 'findFront'; frame: GrayFrame; hMin: number; hMax: number; tap?: { x: number; y: number } }
  | { id: number; type: 'startFront'; frame: GrayFrame; l: Box; r: Box; t: number; diameterM: number; opts?: { slow: number; vMax: number } }
  | { id: number; type: 'step'; frame: GrayFrame; t: number }
  | { id: number; type: 'resume'; frame: GrayFrame; x: number; y: number; t: number }

export interface ValueMap {
  findDisc: Disc | null
  /** Observação do par num frame (ver `pairObservation`). */
  pairAt: { front: Disc; obs: PairObs | null } | null
  /** Os dois discos de frente (sem `tap`) ou o disco tocado (com `tap`: `left` é a caixa e `right` null). */
  findFront: { left: Box; right: Box | null } | null
  startFront: TrackSample | null
  /** Primeiro ponto seguido (o centro pode ser ajustado ao círculo), ou null se o alvo não couber. */
  start: TrackSample | null
  step: StepResult
  resume: boolean
}

export type Res = { id: number; value: unknown } | { id: number; error: string }
