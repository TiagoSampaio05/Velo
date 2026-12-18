import { monthOf } from '../analysis/testWeeks'

/** Meses (em PT) para a semana de testes: 18 para trás até ao próximo, com o valor AAAA-MM; o `type=month` do Chrome mostra o mês em inglês. `extra` junta um mês fora desta janela (uma semana antiga). */
export const monthOptions = (extra?: string): string => {
  const now = new Date()
  const ds = Array.from({ length: 20 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + 1 - i, 1))
  if (extra && !ds.some(d => monthOf(d) === extra)) { const [y, m] = extra.split('-').map(Number) as [number, number]; ds.push(new Date(y, m - 1, 1)) }
  return ds.map(d => `<option value="${monthOf(d)}">${d.toLocaleString('pt-PT', { month: 'long' })} ${d.getFullYear()}</option>`).join('')
}
