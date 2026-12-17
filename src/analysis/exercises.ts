export const G = 9.81

export type LiftKey = 'agach' | 'supino' | 'arranque' | 'metida' | 'arremesso'

export interface LiftConfig {
  nome: string
  /** Deslocamento mínimo de uma subida, em metros. */
  minD: number
  /** Corte do filtro, em Hz. */
  fc: number
  /** 'slow' = séries com VMP e perda de velocidade; 'oly' = só pico e trajetória. */
  kind: 'slow' | 'oly'
  /** Velocidade mínima para estimar o 1RM, em m/s. */
  mvt?: number
}

export const LIFTS: Record<LiftKey, LiftConfig> = {
  agach: { nome: 'Agachamento', minD: 0.12, fc: 6, kind: 'slow', mvt: 0.31 },
  supino: { nome: 'Supino', minD: 0.08, fc: 6, kind: 'slow', mvt: 0.17 },
  arranque: { nome: 'Arranque', minD: 0.25, fc: 8, kind: 'oly' },
  metida: { nome: 'Metida', minD: 0.2, fc: 8, kind: 'oly' },
  arremesso: { nome: 'Arremesso', minD: 0.1, fc: 8, kind: 'oly' },
}

/** Corte do filtro no teste de queda, em Hz. */
export const DROP_FC = 10
