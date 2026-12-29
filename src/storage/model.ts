import type { LiftKey } from '../analysis/exercises'
import type { Rep } from '../analysis/lift'
import type { SampleState } from '../tracking/manager'

/** Quando o registo foi alterado pela última vez neste ou noutro telemóvel (ISO; põe-no o `put` do repositório). Ausente nos registos da 0.6.0 ou anterior. Ao restaurar uma cópia ganha a alteração mais recente. */
export interface Dated { alteradaEm?: string }

export interface Athlete extends Dated { id: string; nome: string; massaCorporalKg?: number; alturaCm?: number; grupo?: string }
/** Semana de testes (normalmente uma por mês): o conjunto das séries de teste de um mês, para comparar a repetição máxima ao longo do ciclo. */
export interface TestWeek extends Dated { id: string; nome: string; /** Mês, AAAA-MM. */ mes: string }
export interface Session extends Dated { id: string; data: string; local?: string; notas?: string }

/** Trajetória bruta (px de vídeo, t em segundos do ficheiro) guardada para se poder recalcular. */
export interface RawTrajectory {
  t: number[]; x: number[]; y: number[]; confianca: number[]
  /** Estado do seguimento em cada frame (bom, duvidoso, recuperado). Ausente nas análises guardadas até à 0.6.0: não se sabe, e não se assume que foi bom. */
  estado?: SampleState[]
  /** Vista de frente: y é a altura da barra em mm (metrosPorPixel 0,001), x é 0, e aqui vai a inclinação esquerda − direita em mm. */
  inclinacao?: number[]
}

export interface Series extends Dated {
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
  /** Repetições contadas. */
  reps: Rep[]
  /** Subidas detetadas que não contam (tirar e pousar a barra, ajustes, ou excluídas pelo utilizador), com o motivo. */
  naoContadas?: Rep[]
  /** Motivos pelos quais a análise está "a verificar" (valores implausíveis, muitos frames incertos, disco achatado); ausente ou vazio = nada a assinalar. */
  verificar?: string[]
  /** Achatamento do disco na calibração (0 = círculo; null = não deu para medir). Ausente nas análises guardadas até à 0.6.0. */
  achatamento?: number | null
  /** Só de frente: diferença entre as alturas dos dois discos na calibração, em fração. Ausente nas análises guardadas até à 0.6.0. */
  difDiscos?: number
  /** Semana de testes a que a análise pertence (ausente = análise de treino). */
  semanaId?: string
  /** Dia da filmagem (AAAA-MM-DD), confirmado pelo utilizador; é também o dia da sessão. Ausente nas guardadas até à 0.7.0: aí só há o dia da análise. */
  dataFilmagem?: string
  /** Quando a análise foi feita (ISO, com hora). Ausente nas guardadas antes da 0.4.1: aí só há o dia da sessão. */
  guardadaEm?: string
  /** Resultado sem vídeo (só carga, numa semana de testes): sem trajetória nem repetições. Conta para a carga máxima e o 1RM real; nunca para o perfil, o 1RM estimado nem a velocidade mínima. */
  semVideo?: boolean
  /** Tentativa falhada numa semana de testes: aparece, mas nunca conta como carga máxima. */
  falhada?: boolean
}

export interface SprintRecord extends Dated {
  id: string
  atletaId: string
  sessaoId: string
  distanciasM: number[]
  temposS: number[]
  massaCorporalKg?: number
  fatorCamaraLenta: number
}

/** Teste de queda livre guardado no histórico (validação da escala e do fator de câmara lenta). Não pertence a um atleta. */
export interface DropRecord extends Dated {
  id: string
  sessaoId: string
  /** Data e hora do teste (da análise), ISO. */
  data: string
  /** Dia da filmagem (AAAA-MM-DD). Ausente nos guardados até à 0.7.0. */
  dataFilmagem?: string
  distanciaRefM: number
  fatorCamaraLenta: number
  fpsFicheiro: number
  metrosPorPixel: number
  /** Gravidade medida (m/s²), erro face a 9,81 (%), fator sugerido, velocidade no impacto (m/s) e altura da queda (m). */
  gMs2: number
  erroPct: number
  fatorSugerido: number
  vImpactoMs: number
  alturaQuedaM: number
  versaoAlgoritmo: number
  trajetoria: RawTrajectory
}

/** Rascunho da análise em curso (um só, id "current"): resultados por guardar, para sobreviverem a um recarregamento da página. `dados` é o estado da análise, definido em `ui/draft.ts`. */
export interface Draft { id: 'current'; guardadoEm: string; dados: unknown }
