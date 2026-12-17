import type { Athlete, Session, Series } from './model'

/** Escapa um campo CSV (separador ';'). */
const esc = (v: string) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
/** Decimais com vírgula, para o Excel em português abrir os números como números. */
const num = (n: number, d = 3) => (Number.isFinite(n) ? n.toFixed(d).replace('.', ',') : '')

const HEADER = ['atleta', 'data', 'exercicio', 'carga_kg', 'repeticao', 'vm_ms', 'vmp_ms', 'pico_ms', 'deslocamento_m', 'forca_media_n', 'forca_pico_n', 'potencia_media_w', 'potencia_pico_w', 'versao_algoritmo']

/** Uma linha por repetição. Separador ';', decimais com vírgula, BOM no início para o Excel ler UTF-8. */
export function seriesToCsv(series: Series[], athletes: Athlete[], sessions: Session[]): string {
  const nome = new Map(athletes.map(a => [a.id, a.nome]))
  const data = new Map(sessions.map(s => [s.id, s.data]))
  const rows = [HEADER.join(';')]
  for (const s of series)
    s.reps.forEach((r, i) => rows.push([
      esc(nome.get(s.atletaId) ?? ''), data.get(s.sessaoId) ?? '', s.exercicio, num(s.cargaKg, 1), String(i + 1),
      num(r.mv), num(r.mpv), num(r.pv), num(r.disp), num(r.fm, 0), num(r.fp, 0), num(r.pm, 0), num(r.pp, 0), String(s.versaoAlgoritmo),
    ].join(';')))
  return '﻿' + rows.join('\r\n') + '\r\n'
}
