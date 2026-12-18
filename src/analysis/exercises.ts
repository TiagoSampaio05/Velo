export const G = 9.81

export type LiftKey = 'agach' | 'meioAgach' | 'supino' | 'arranque' | 'metida' | 'arremesso'

export interface LiftConfig {
  nome: string
  /** Deslocamento mínimo de uma subida, em metros. */
  minD: number
  /** Duração mínima de uma subida, em s: abaixo disto é ruído do seguimento, não uma repetição. Valores a afinar com vídeos reais. */
  minDur: number
  /** Corte do filtro, em Hz. */
  fc: number
  /** 'slow' = séries com VMP e perda de velocidade; 'oly' = só pico e trajetória. */
  kind: 'slow' | 'oly'
  /** Velocidade mínima para estimar o 1RM, em m/s. */
  mvt?: number
}

export const LIFTS: Record<LiftKey, LiftConfig> = {
  agach: { nome: 'Agachamento', minD: 0.12, minDur: 0.35, fc: 6, kind: 'slow', mvt: 0.31 },
  // meio agachamento: 1RM com VMP 0,33 ± 0,05 m/s (Conceição et al. 2016; no completo 0,29). Aproximado, a afinar por atleta; minD e minDur são palpites
  meioAgach: { nome: 'Meio agachamento', minD: 0.1, minDur: 0.3, fc: 6, kind: 'slow', mvt: 0.33 },
  supino: { nome: 'Supino', minD: 0.08, minDur: 0.25, fc: 6, kind: 'slow', mvt: 0.17 },
  arranque: { nome: 'Arranque', minD: 0.25, minDur: 0.25, fc: 8, kind: 'oly' },
  metida: { nome: 'Metida', minD: 0.2, minDur: 0.2, fc: 8, kind: 'oly' },
  arremesso: { nome: 'Arremesso', minD: 0.1, minDur: 0.15, fc: 8, kind: 'oly' },
}

/** Subidas separadas por menos de isto (s), sem descerem de facto, contam como uma só: o ruído não parte uma repetição em duas. */
export const MERGE_GAP_S = 0.2

/** Corte do filtro no teste de queda, em Hz. */
export const DROP_FC = 10

/** Teste de queda livre: validação da escala e do fator de câmara lenta. Não é um levantamento. */
export const DROP = 'queda' as const
export type ExerciseKey = LiftKey | typeof DROP
export const exerciseName = (k: ExerciseKey) => (k === DROP ? 'Teste de queda' : LIFTS[k].nome)
