import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DEFAULT_DESCRIPTION,
  SHARE_KINDS,
  SHARE_STYLES,
  clampLines,
  hash,
  headlineLines,
  headlineSize,
  highlightRange,
  isShareKind,
  pageDescription,
  pageTitle,
  shareHeadline,
  sharePath,
  sizesFrom,
  type Piece,
} from './seo.ts'

// ---- The title rule ----

test('an SEO title filled in Studio is the whole title, as it is', () => {
  const t = pageTitle('Free classroom math games for grades K-5 · Thinking Games', 'For teachers')
  assert.deepEqual(t.title, { absolute: 'Free classroom math games for grades K-5 · Thinking Games' })
  assert.equal(t.full, 'Free classroom math games for grades K-5 · Thinking Games')
})

test('an empty SEO title gives the title as before: the page name in the template', () => {
  for (const empty of [undefined, null, '', '   ']) {
    const t = pageTitle(empty, 'For teachers')
    assert.equal(t.title, 'For teachers')
    assert.equal(t.full, 'For teachers · Thinking Games Initiative')
  }
})

test('an SEO title is trimmed', () => {
  assert.deepEqual(pageTitle('  Free math games  ', 'For parents').title, { absolute: 'Free math games' })
})

// ---- The description rule ----

test('the SEO description wins, then the page fallbacks in order, then the site default; never empty', () => {
  assert.equal(pageDescription('Own words.', 'Summary.'), 'Own words.')
  assert.equal(pageDescription('', 'Summary.'), 'Summary.')
  assert.equal(pageDescription(null, undefined, '  ', 'Intro.'), 'Intro.')
  assert.equal(pageDescription(undefined), DEFAULT_DESCRIPTION)
  assert.equal(pageDescription(), DEFAULT_DESCRIPTION)
  assert.equal(pageDescription('   '), DEFAULT_DESCRIPTION)
})

test('the default description is the brief’s, within 160 characters', () => {
  assert.equal(
    DEFAULT_DESCRIPTION,
    'A free guide for teachers and parents to hand-picked puzzles and strategy games that build mathematical thinking in children ages 4-11.',
  )
  assert.ok(DEFAULT_DESCRIPTION.length <= 160)
})

// ---- The headline size rule ----

test('headline size by length: up to 34 → 84px, up to 52 → 72px, up to 80 → 60px, longer → 48px', () => {
  const of = (n: number) => 'x'.repeat(n)
  assert.equal(headlineSize(of(1)), 84)
  assert.equal(headlineSize(of(34)), 84)
  assert.equal(headlineSize(of(35)), 72)
  assert.equal(headlineSize(of(52)), 72)
  assert.equal(headlineSize(of(53)), 60)
  assert.equal(headlineSize(of(80)), 60)
  assert.equal(headlineSize(of(81)), 48)
  assert.equal(headlineSize(of(200)), 48)
})

test('the size rule counts what is shown: spaces collapsed, ends trimmed, characters not code units', () => {
  assert.equal(headlineSize(`  ${'x'.repeat(34)}  `), 84)
  assert.equal(headlineSize('a  b'.padEnd(35, 'c')), 84) // 35 typed, 34 shown
  assert.equal(headlineSize('é'.repeat(34)), 84)
  assert.equal(headlineSize('😀'.repeat(34)), 84) // 68 UTF-16 units, 34 characters
})

test('the current headlines get the sizes the rule gives', () => {
  assert.equal(headlineSize('Free activities for your Students.'), 84) // 34
  assert.equal(headlineSize('Every game, one shelf, sorted for your kid.'), 72) // 43
  assert.equal(headlineSize('Find the games that build the mathematical mind.'), 72) // 48
})

test('if a headline needs more than four lines, the smaller sizes are tried, never a larger one', () => {
  assert.deepEqual(sizesFrom('x'.repeat(30)), [84, 72, 60, 48])
  assert.deepEqual(sizesFrom('x'.repeat(60)), [60, 48])
  assert.deepEqual(sizesFrom('x'.repeat(90)), [48])
})

// ---- The highlight ----

test('the highlight is found as the pages find it: exactly, first place', () => {
  assert.deepEqual(highlightRange('Free activities for your Students.', 'Students.'), [25, 34])
  assert.deepEqual(highlightRange('one two one', 'one'), [0, 3])
})

test('no highlight, or one that does not match the headline exactly: no band', () => {
  assert.equal(highlightRange('Every game, one shelf.', undefined), null)
  assert.equal(highlightRange('Every game, one shelf.', ''), null)
  assert.equal(highlightRange('Every game, one shelf.', 'Shelf'), null) // case differs
  assert.equal(highlightRange('Every game, one shelf.', 'bookcase'), null)
  assert.equal(highlightRange('', 'shelf'), null)
  assert.equal(highlightRange(undefined, 'shelf'), null)
})

test('the highlight is placed in the headline as shown (spaces collapsed)', () => {
  // Typed with two spaces; shown with one. The highlight still matches as typed, then sits after one space.
  assert.deepEqual(highlightRange('Every  game', 'game'), [6, 10])
})

test('an empty headline is drawn as the site name', () => {
  assert.equal(shareHeadline({ headline: '  ' }), 'Thinking Games Initiative')
  assert.equal(shareHeadline(null), 'Thinking Games Initiative')
  assert.equal(shareHeadline({ headline: ' Every  game ' }), 'Every game')
})

// ---- Lines (each character 1 unit wide, so widths are easy to read) ----

const mono = (s: string) => [...s].length
const text = (line: Piece[]) => line.map((p) => p.text).join('')

test('lines fill as far as they go and break at spaces', () => {
  const { lines, widths, fits } = headlineLines('aaa bbb ccc ddd', null, 7, mono, 0)
  assert.deepEqual(lines.map(text), ['aaa bbb', 'ccc ddd'])
  assert.deepEqual(widths, [7, 7])
  assert.equal(fits, true)
})

test('a highlight across a line break is drawn on both lines, each part with its padding', () => {
  // "for your Students." with "your Students." highlighted, 10 units wide, 0.5 padding each side.
  const h = 'for your Students.'
  const { lines, widths } = headlineLines(h, highlightRange(h, 'your Students.'), 10, mono, 0.5)
  assert.deepEqual(lines, [
    [
      { text: 'for ', hl: false },
      { text: 'your', hl: true },
    ],
    [{ text: 'Students.', hl: true }],
  ])
  // The break's space is in neither line; each banded part carries 2 × 0.5.
  assert.deepEqual(widths, [4 + 4 + 1, 9 + 1])
})

test('the band’s padding takes room, as on the pages', () => {
  // "ab cd" fits in 5 without a band; with "cd" banded and 0.5 padding each side it needs 6.
  assert.equal(headlineLines('ab cd', null, 5, mono, 0.5).lines.length, 1)
  assert.equal(headlineLines('ab cd', [3, 5], 5, mono, 0.5).lines.length, 2)
  assert.equal(headlineLines('ab cd', [3, 5], 6, mono, 0.5).lines.length, 1)
})

test('a highlight inside a word bands only those letters', () => {
  const { lines } = headlineLines('your kid.', highlightRange('your kid.', 'kid'), 20, mono, 0)
  assert.deepEqual(lines, [
    [
      { text: 'your ', hl: false },
      { text: 'kid', hl: true },
      { text: '.', hl: false },
    ],
  ])
})

test('more than four lines, or a word wider than a line, does not fit', () => {
  assert.equal(headlineLines('a b c d e', null, 1, mono, 0).fits, false)
  assert.equal(headlineLines('a b c d', null, 1, mono, 0).fits, true)
  assert.equal(headlineLines('abcdefgh', null, 5, mono, 0).fits, false)
})

test('cut to four lines, the last one ends with "…" and fits', () => {
  const { lines } = headlineLines('aaaa bbbb cccc dddd eeee ffff', null, 9, mono, 0)
  assert.equal(lines.length, 3)
  const four = headlineLines('aa bb cc dd ee ff gg hh ii jj', null, 5, mono, 0)
  assert.equal(four.lines.length, 5)
  const cut = clampLines(four.lines, 5, mono, 0)
  assert.deepEqual(cut.map(text), ['aa bb', 'cc dd', 'ee ff', 'gg…'])
  assert.ok(cut.every((l) => mono(text(l)) <= 5))
})

// ---- Pictures ----

test('three pictures with the brief’s colours and labels', () => {
  assert.deepEqual([...SHARE_KINDS], ['teachers', 'parents', 'site'])
  assert.deepEqual(SHARE_STYLES.teachers, { accent: '#5d96ff', light: '#dfeaff', label: 'For teachers' })
  assert.deepEqual(SHARE_STYLES.parents, { accent: '#a8ed62', light: '#dcf8c0', label: 'For parents' })
  assert.deepEqual(SHARE_STYLES.site, { accent: '#f27332', light: '#fce3d6', label: 'For teachers and parents' })
  assert.ok(isShareKind('site'))
  assert.ok(!isShareKind('home'))
})

test('a picture keeps its address; its version changes when its words do, and only then', () => {
  const a = sharePath('teachers', { headline: 'Free activities for your Students.', highlight: 'Students.' })
  assert.match(a, /^\/og\/teachers\.png\?v=[0-9a-z]+$/)
  assert.equal(a, sharePath('teachers', { headline: 'Free activities for your Students.', highlight: 'Students.' }))
  assert.notEqual(a, sharePath('teachers', { headline: 'Free activities for your students.', highlight: 'Students.' }))
  assert.notEqual(a, sharePath('teachers', { headline: 'Free activities for your Students.', highlight: 'your' }))
  assert.notEqual(a, sharePath('parents', { headline: 'Free activities for your Students.', highlight: 'Students.' }))
  assert.equal(hash(''), hash(''))
})
