import type { LiftKey } from '../analysis/exercises'
import type { Rep } from '../analysis/lift'

export interface Athlete { id: string; nome: string; massaCorporalKg?: number; alturaCm?: number; grupo?: string }
export interface Session { id: string; data: string; local?: string; notas?: string }

/** Trajetória bruta (px de vídeo, t em segundos do ficheiro) guardada para se poder recalcular. */
export interface RawTrajectory { t: number[]; x: number[]; y: number[]; confianca: number[] }

export interface Series {
  id: string
  atletaId: string
  sessaoId: string
  exercicio: LiftKey
  cargaKg: number
  vista: 'lado' | 'frente'
  fpsFicheiro: number
  fatorCamaraLenta: number
  metrosPorPixel: number
  versaoAlgoritmo: number
  trajetoria: RawTrajectory
  reps: Rep[]
}

export interface SprintRecord {
  id: string
  atletaId: string
  sessaoId: string
  distanciasM: number[]
  temposS: number[]
  massaCorporalKg?: number
  fatorCamaraLenta: number
}
