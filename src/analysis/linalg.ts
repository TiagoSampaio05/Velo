/** Resolve o sistema 3×3 M·c = R por eliminação de Gauss-Jordan com pivô parcial. */
export function solve3(M: number[][], R: number[]): [number, number, number] {
  const A = M.map((r, i) => [...r, R[i]!])
  for (let c = 0; c < 3; c++) {
    let p = c
    for (let r = c + 1; r < 3; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r
    ;[A[c], A[p]] = [A[p]!, A[c]!]
    for (let r = 0; r < 3; r++) {
      if (r === c) continue
      const f = A[r]![c]! / A[c]![c]!
      for (let k = c; k < 4; k++) A[r]![k]! -= f * A[c]![k]!
    }
  }
  return [A[0]![3]! / A[0]![0]!, A[1]![3]! / A[1]![1]!, A[2]![3]! / A[2]![2]!]
}
