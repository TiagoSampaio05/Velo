import type { ExerciseKey } from '../analysis/exercises'
import type { TrackSample } from '../tracking/manager'
import type { PairHint } from '../tracking/disc'
import type { Box } from '../tracking/frontDisc'
import type { Series } from '../storage/model'
import { TrackingClient } from '../tracking/client'
import type { VideoSource } from '../video/source'
import { LIFTS } from '../analysis/exercises'
import { getPref } from './prefs'

/** Decisão do utilizador sobre uma subida (identificada pelo índice `s` onde começa): incluída ou excluída. */
export interface Decision { s: number; contada: boolean; rotulo?: string; motivo?: string }

/** Estado da análise em curso (Nova análise → Calibração → A analisar → Resultados). */
export interface Flow {
  athleteId: string
  athleteName: string
  exercise: ExerciseKey
  massKg: number
  /** Fator de câmara lenta: fps da gravação ÷ fps do ficheiro (1 = velocidade normal). */
  slow: number
  /** fps a que a câmara gravou (0 = não foi câmara lenta), como o utilizador respondeu; serve à "Próxima série". */
  recFps: number
  /** true na "Próxima série": atleta, exercício, disco e câmara lenta vêm da série anterior. */
  repeat: boolean
  fileName: string
  src: VideoSource | null
  /** Início e fim da série, em segundos do ficheiro. O seguimento começa em trimStart, onde está o alvo. */
  trimStart: number
  trimEnd: number
  /** Como o corte foi decidido: 'none' = ainda não, 'auto' = proposto automaticamente, 'tried' = o automático não achou movimento, 'manual' = o utilizador mexeu (nunca se muda sozinho). */
  trimMode: 'none' | 'auto' | 'tried' | 'manual'
  target: { x: number; y: number } | null
  /** Raio do disco em px de trabalho e diâmetro real em cm. */
  discR: number
  diameterCm: number
  mPerPx: number
  /** Achatamento do disco (0 = círculo), medido no frame de calibração; null se não deu para medir. Acima de ~10% a câmara está na diagonal. */
  discFlat: number | null
  /** Disco do outro lado da barra, se se viu na calibração: vetor da frente para trás (px) e razão dos raios. */
  pair: PairHint | null
  /** Vista da filmagem: de lado (um disco redondo) ou de frente (dois discos de perfil; agachamento, meio agachamento e supino). */
  view: 'lado' | 'frente'
  /** Vista de frente: os dois discos (esquerda e direita) confirmados na calibração. */
  front: { l: Box; r: Box } | null
  /** Teste de queda: dois pontos de referência (px) e a distância real entre eles (m). */
  refPts: Array<{ x: number; y: number }>
  refDistM: number
  samples: TrackSample[]
  /** Análise guardada aberta no Histórico ou no Início (Resultados com as subidas incluídas/excluídas e "Atualizar"); null numa análise nova. */
  saved: Series | null
  /** Subidas que o utilizador incluiu ou excluiu nos Resultados. */
  decisions: Decision[]
  /** fps do ficheiro de vídeo (guardado com o rascunho, que já não tem o vídeo) e instante em que a análise ficou pronta (ISO). */
  fileFps: number
  analysedAt: string
  /** Tempos da última análise (ms), para saber onde o tempo vai: ler o frame (seek), converter a cinzento e seguir. */
  stats: { frames: number; videoS: number; totalMs: number; seekMs: number; grayMs: number; trackMs: number } | null
}

/** Exercício por defeito da Nova análise (Definições); supino se não houver ou for inválido. */
const defaultExercise = (): ExerciseKey => {
  const k = getPref('velo.exercise')
  return k && k in LIFTS ? (k as ExerciseKey) : 'supino'
}

const fresh = (): Flow => ({
  athleteId: getPref('velo.athlete') ?? '', athleteName: '', exercise: defaultExercise(), massKg: 60, slow: 1, recFps: 0, repeat: false, view: 'lado', front: null,
  fileName: '', src: null, trimStart: 0, trimEnd: 0, trimMode: 'none', target: null, discR: 0, discFlat: null, pair: null,
  diameterCm: Number(getPref('velo.diameter')) || 45, mPerPx: 0,
  refPts: [], refDistM: Number(getPref('velo.refdist')) || 1, samples: [], saved: null, decisions: [], fileFps: 0, analysedAt: '', stats: null,
})

export const flow: Flow = fresh()

/** Começa uma análise nova (liberta o vídeo anterior). */
export function resetFlow() {
  flow.src?.dispose()
  Object.assign(flow, fresh())
}

/** Próxima série: mesmo atleta, exercício, diâmetro do disco e câmara lenta; só falta o vídeo e a carga. */
export function nextSeries() {
  const keep = { view: flow.view, athleteId: flow.athleteId, athleteName: flow.athleteName, exercise: flow.exercise, slow: flow.slow, recFps: flow.recFps, diameterCm: flow.diameterCm, massKg: flow.massKg }
  resetFlow()
  Object.assign(flow, keep, { repeat: true })
}

let client: TrackingClient | null = null
/** Worker de seguimento partilhado pelos ecrãs. */
export const tracking = () => (client ??= new TrackingClient())
