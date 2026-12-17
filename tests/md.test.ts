import { expect, test } from 'vitest'
import { mdSections, mdToHtml } from '../src/ui/md'

test('markdown: título, parágrafo, lista e negrito, com HTML escapado', () => {
  expect(mdToHtml('# Olá\n\nUm **forte** <b>x</b>\nsegunda linha\n\n- a\n- b\n')).toBe('<h1>Olá</h1><p>Um <strong>forte</strong> &lt;b&gt;x&lt;/b&gt; segunda linha</p><ul><li>a</li><li>b</li></ul>')
})

test('markdown: parágrafo seguido de lista sem linha em branco', () => {
  expect(mdToHtml('Texto\n- a\n- b')).toBe('<p>Texto</p><ul><li>a</li><li>b</li></ul>')
})

test('secções: título, introdução e corpo de cada "## Nome"', () => {
  const r = mdSections('# T\n\nIntro\n\n## A\ncorpo a\n\n## B\ncorpo b\nmais\n')
  expect(r.title).toBe('T')
  expect(r.intro).toBe('Intro')
  expect([...r.sections]).toEqual([['A', 'corpo a'], ['B', 'corpo b\nmais']])
})
