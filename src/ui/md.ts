import { esc } from './dom'

/** Markdown mínimo dos ficheiros de docs/guia: `#`/`##` títulos, parágrafos, listas com `-` e **negrito**. Escapa o HTML. */
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

export function mdToHtml(md: string): string {
  const out: string[] = []
  let list: string[] = [], para: string[] = []
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
    if (list.length) out.push(`<ul>${list.map(i => `<li>${inline(i)}</li>`).join('')}</ul>`)
    para = []; list = []
  }
  for (const line of md.split(/\r?\n/)) {
    const h = /^(#{1,3})\s+(.*)$/.exec(line)
    if (h) { flush(); out.push(`<h${h[1]!.length}>${inline(h[2]!)}</h${h[1]!.length}>`) }
    else if (/^\s*-\s+/.test(line)) { if (para.length) flush(); list.push(line.replace(/^\s*-\s+/, '')) }
    else if (!line.trim()) flush()
    else { if (list.length) flush(); para.push(line.trim()) }
  }
  flush()
  return out.join('')
}

/** Divide um ficheiro em título (`# …`), introdução e secções `## Nome` → corpo em markdown. */
export function mdSections(md: string): { title: string; intro: string; sections: Map<string, string> } {
  const lines = md.split(/\r?\n/)
  let title = '', cur: string | null = null
  const intro: string[] = [], sections = new Map<string, string[]>()
  for (const l of lines) {
    const t = /^#\s+(.*)$/.exec(l), s = /^##\s+(.*)$/.exec(l)
    if (t && !title) title = t[1]!.trim()
    else if (s) { cur = s[1]!.trim(); sections.set(cur, []) }
    else (cur ? sections.get(cur)! : intro).push(l)
  }
  return { title, intro: intro.join('\n').trim(), sections: new Map([...sections].map(([k, v]) => [k, v.join('\n').trim()])) }
}
