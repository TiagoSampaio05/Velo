import { athleteLabels } from './athletes'
import type { Athlete, Session, Series, TestWeek } from './model'

/** Escapa um campo CSV (separador ';'). */
const esc = (v: string) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
/** Decimais com vírgula, para o Excel em português abrir os números como números. */
const num = (n: number, d = 3) => (Number.isFinite(n) ? n.toFixed(d).replace('.', ',') : '')

const HEADER = ['atleta', 'data', 'exercicio', 'carga_kg', 'repeticao', 'vm_ms', 'vmp_ms', 'pico_ms', 'deslocamento_m', 'descida_m', 'forca_media_n', 'forca_pico_n', 'potencia_media_w', 'potencia_pico_w', 'versao_algoritmo', 'vista', 'inclinacao_max_cm', 'sem_video']

/** Uma linha por repetição (um resultado sem vídeo leva uma só linha, sem métricas, com `sem_video` = sim). Separador ';', decimais com vírgula, BOM no início para o Excel ler UTF-8. */
export function seriesToCsv(series: Series[], athletes: Athlete[], sessions: Session[]): string {
  const nome = athleteLabels(athletes)
  const data = new Map(sessions.map(s => [s.id, s.data]))
  const rows = [HEADER.join(';')]
  for (const s of series) {
    if (s.semVideo) { rows.push([esc(nome.get(s.atletaId) ?? ''), data.get(s.sessaoId) ?? '', s.exercicio, num(s.cargaKg, 1), ...Array(13).fill(''), 'sim'].join(';')); continue }
    s.reps.forEach((r, i) => rows.push([
      esc(nome.get(s.atletaId) ?? ''), data.get(s.sessaoId) ?? '', s.exercicio, num(s.cargaKg, 1), String(i + 1),
      num(r.mv), num(r.mpv), num(r.pv), num(r.disp), num(r.desc ?? NaN), num(r.fm, 0), num(r.fp, 0), num(r.pm, 0), num(r.pp, 0), String(s.versaoAlgoritmo), s.vista, r.incl === undefined ? '' : num(r.incl, 1), 'nao',
    ].join(';')))
  }
  return '﻿' + rows.join('\r\n') + '\r\n'
}

const WEEK_HEADER = ['semana', 'mes', 'atleta', 'data', 'exercicio', 'carga_kg', 'tentativa', 'repeticao_maxima', 'repeticao', 'vm_ms', 'vmp_ms', 'pico_ms', 'deslocamento_m', 'descida_m', 'forca_media_n', 'forca_pico_n', 'potencia_media_w', 'potencia_pico_w', 'a_verificar', 'versao_algoritmo', 'vista', 'inclinacao_max_cm', 'sem_video', '1rm_estimado']

/**
 * CSV de uma semana de testes: uma linha por repetição das séries da semana (as tentativas falhadas sem repetições levam uma
 * linha vazia, para aparecerem). `tentativa` = valida ou falhada; `repeticao_maxima` = sim na melhor repetição da carga máxima válida.
 * `1rm_estimado` = o 1RM estimado da semana com a margem, igual em todas as linhas (`rm`, como se mostra no Histórico).
 * Mesmo formato do CSV geral (';', decimais com vírgula, BOM).
 */
export function weekToCsv(week: TestWeek, series: Series[], athletes: Athlete[], sessions: Session[], maxRep: { seriesId: string; repIndex: number | null } | null, rm = ''): string {
  const nome = athleteLabels(athletes)
  const data = new Map(sessions.map(s => [s.id, s.data]))
  const rows = [WEEK_HEADER.join(';')]
  for (const s of [...series].sort((a, b) => (nome.get(a.atletaId) ?? '').localeCompare(nome.get(b.atletaId) ?? '', 'pt') || a.exercicio.localeCompare(b.exercicio) || a.cargaKg - b.cargaKg)) {
    const falhada = s.falhada || (s.reps.length === 0 && !s.semVideo)
    const head = [esc(week.nome), week.mes, esc(nome.get(s.atletaId) ?? ''), data.get(s.sessaoId) ?? '', s.exercicio, num(s.cargaKg, 1), falhada ? 'falhada' : 'valida']
    const tail = (incl?: number) => [s.verificar?.length ? esc(s.verificar.join(' | ')) : '', String(s.versaoAlgoritmo), s.vista, incl === undefined ? '' : num(incl, 1), s.semVideo ? 'sim' : 'nao', esc(rm)]
    if (s.semVideo) { rows.push([...head, maxRep && maxRep.seriesId === s.id ? 'sim' : 'nao', '', ...Array(9).fill(''), '', '', '', '', 'sim', esc(rm)].join(';')); continue }
    if (!s.reps.length) { rows.push([...head, 'nao', '', ...Array(9).fill(''), ...tail()].join(';')); continue } // (antes levava uma coluna a mais e desalinhava a_verificar e a versão)
    s.reps.forEach((r, i) => rows.push([...head, maxRep && maxRep.seriesId === s.id && maxRep.repIndex === i ? 'sim' : 'nao', String(i + 1),
      num(r.mv), num(r.mpv), num(r.pv), num(r.disp), num(r.desc ?? NaN), num(r.fm, 0), num(r.fp, 0), num(r.pm, 0), num(r.pp, 0), ...tail(r.incl)].join(';')))
  }
  return '\ufeff' + rows.join('\r\n') + '\r\n'
}
