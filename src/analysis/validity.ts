import type { Rep } from './lift'
import type { Trajectory } from './trajectory'

/**
 * Regras que separam repetições verdadeiras de movimentos que também sobem (tirar a barra dos suportes, passos de
 * saída no agachamento, pousar a barra). Só para supino, agachamento e meio agachamento: nos olímpicos a barra sai do chão e a subida sem
 * descida antes é normal, por isso não se aplicam sem testar com esses exercícios.
 */
export const RULES = {
  /** Deslocamento mínimo (m) para uma subida ser sequer considerada candidata (as abaixo disto são ruído). */
  candidateMinD: 0.03,
  /** A descida imediatamente antes tem de ter pelo menos esta fração da amplitude da subida. */
  descentFrac: 0.6,
  /** Deslocamento horizontal (máx − mín de x durante a subida) no máximo esta fração da amplitude vertical. */
  horizMax: 0.5,
  /** Uma subida que não chega a esta fração da amplitude das outras (mediana das outras válidas) é uma repetição falhada ou parcial. */
  ampFrac: 0.8,
}

export type Label = 'tirar da barra' | 'pousar' | 'ajuste' | 'falhada'

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2 }

/**
 * Marca cada subida como contada ou não, com o motivo. As regras:
 * 1. amplitude (`disp`) de pelo menos `minD` do exercício;
 * 2. uma descida imediatamente antes (desde o fim da subida anterior ou do início do vídeo), de pelo menos 60% da subida;
 * 3. sobretudo vertical: deslocamento horizontal até 50% do vertical;
 * 4. amplitude de pelo menos 80% da mediana das *outras* subidas que cumprem as três regras acima; se não, é uma repetição
 *    falhada ou parcial (rótulo "falhada": aparece no gráfico mas não entra na VMP, na perda de velocidade nem no perfil).
 *    A descida antes pode ter qualquer duração (supino com pausa no peito): conta só a distância descida desde a subida anterior.
 * As restantes não contadas levam um rótulo: a primeira, antes de qualquer contada, é "tirar da barra"; a última, depois de todas
 * as contadas, é "pousar"; as outras são "ajuste".
 */
export function classifyAscents(tr: Pick<Trajectory, 'x' | 'y'>, reps: Rep[], minD: number): Rep[] {
  const fails: string[][] = reps.map(() => []), descents: number[] = []
  const ok1: boolean[] = []
  reps.forEach((r, i) => {
    const lo = i > 0 ? reps[i - 1]!.e : 0
    let top = -Infinity
    for (let k = lo; k <= r.s; k++) top = Math.max(top, tr.y[k]!)
    const descent = descents[i] = Math.max(0, top - tr.y[r.s]!)
    let xmin = Infinity, xmax = -Infinity
    for (let k = r.s; k <= r.e; k++) { xmin = Math.min(xmin, tr.x[k]!); xmax = Math.max(xmax, tr.x[k]!) }
    const f = fails[i]!
    if (r.disp < minD) f.push('subida curta')
    if (descent < RULES.descentFrac * r.disp) f.push(descent < 0.2 * r.disp ? 'sem descida antes' : 'descida antes curta')
    if (xmax - xmin > RULES.horizMax * r.disp) f.push('com movimento horizontal')
    ok1[i] = f.length === 0
  })
  const failed: boolean[] = []
  reps.forEach((r, i) => {
    const others = reps.filter((_, k) => k !== i && ok1[k]).map(o => o.disp)
    failed[i] = !!ok1[i] && others.length > 0 && r.disp < RULES.ampFrac * median(others)
    if (failed[i]) fails[i]!.push(`amplitude de ${Math.round(100 * r.disp / median(others))}% das outras`)
  })
  const counted = reps.map((_, i) => fails[i]!.length === 0)
  const first = counted.indexOf(true), last = counted.lastIndexOf(true)
  return reps.map((rep, i) => {
    const r = { ...rep, desc: descents[i]! }
    if (counted[i]) return r
    const rotulo: Label = failed[i] ? 'falhada' : first < 0 ? 'ajuste' : i < first ? (i === 0 ? 'tirar da barra' : 'ajuste') : i > last ? (i === reps.length - 1 ? 'pousar' : 'ajuste') : 'ajuste'
    const m = fails[i]!.join(', ')
    return { ...r, contada: false, rotulo, motivo: m[0]!.toUpperCase() + m.slice(1) }
  })
}
