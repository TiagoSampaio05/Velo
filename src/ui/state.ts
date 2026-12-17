import type { LiftKey } from '../analysis/exercises'
import type { TrackSample } from '../tracking/manager'
import { TrackingClient } from '../tracking/client'
import type { VideoSource } from '../video/source'

/** Estado da análise em curso (Nova análise → Calibração → A analisar → Resultados). */
export interface Flow {
  athleteId: string
  athleteName: string
  exercise: LiftKey
  massKg: number
  /** Fator de câmara lenta: fps da gravação ÷ fps do ficheiro (1 = velocidade normal). */
  slow: number
  fileName: string
  src: VideoSource | null
  /** Início e fim da série, em segundos do ficheiro. O seguimento começa em trimStart, onde está o alvo. */
  trimStart: number
  trimEnd: number
  target: { x: number; y: number } | null
  /** Raio do disco em px de trabalho e diâmetro real em cm. */
  discR: number
  diameterCm: number
  mPerPx: number
  samples: TrackSample[]
}

const fresh = (): Flow => ({
  athleteId: localStorage.getItem('velo.athlete') ?? '', athleteName: '', exercise: 'supino', massKg: 60, slow: 1,
  fileName: '', src: null, trimStart: 0, trimEnd: 0, target: null, discR: 0,
  diameterCm: Number(localStorage.getItem('velo.diameter')) || 45, mPerPx: 0, samples: [],
})

export const flow: Flow = fresh()

/** Começa uma análise nova (liberta o vídeo anterior). */
export function resetFlow() {
  flow.src?.dispose()
  Object.assign(flow, fresh())
}

let client: TrackingClient | null = null
/** Worker de seguimento partilhado pelos ecrãs. */
export const tracking = () => (client ??= new TrackingClient())
