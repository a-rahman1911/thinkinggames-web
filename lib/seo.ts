// Round 19: what goes in a page's <head> for search and for shared links, and the rules of the share pictures.
//
// Nothing here touches Sanity, Next.js or React, so it is unit-tested directly (lib/seo.test.mts).
// lib/metadata.ts turns these into Next.js metadata; app/og/[name]/route.tsx draws the pictures.

export const SITE_URL = 'https://thinkinggames.com'
export const SITE_HOST = 'thinkinggames.com'
export const SITE_NAME = 'Thinking Games Initiative'
export const SITE_ALT_NAME = 'Thinking Games'

/** The template a page title goes into when the page has no SEO title of its own (app/layout.tsx). */
export const TITLE_TEMPLATE = `%s · ${SITE_NAME}`

/** A page with no SEO description of its own gets this one. */
export const DEFAULT_DESCRIPTION =
  'A free guide for teachers and parents to hand-picked puzzles and strategy games that build mathematical thinking in children ages 4-11.'

/** Studio warns (does not block) above this many characters in an SEO title. */
export const TITLE_MAX = 60
/** Studio does not allow more than this in an SEO description (unchanged from before round 19). */
export const DESCRIPTION_MAX = 160

const filled = (s?: string | null) => s?.trim() || ''

/**
 * The title rule. An SEO title filled in Studio is the whole title, as it is (`absolute`: no template).
 * Otherwise the page's own name goes into the template, as before round 19.
 * `full` is the title as the browser shows it, for og:title.
 */
export function pageTitle(seoTitle: string | null | undefined, fallback: string): { title: string | { absolute: string }; full: string } {
  const own = filled(seoTitle)
  if (own) return { title: { absolute: own }, full: own }
  return { title: fallback, full: TITLE_TEMPLATE.replace('%s', fallback) }
}

/** The description rule: the first of these with text, otherwise the site's default. Never empty. */
export const pageDescription = (...candidates: (string | null | undefined)[]): string =>
  candidates.map(filled).find(Boolean) || DEFAULT_DESCRIPTION

/** An address on the site, absolute. */
export const absolute = (path: string) => SITE_URL + (path.startsWith('/') ? path : `/${path}`)

// ---- The share pictures ----

export const SHARE_KINDS = ['teachers', 'parents', 'site'] as const
export type ShareKind = (typeof SHARE_KINDS)[number]
export const isShareKind = (s: string): s is ShareKind => (SHARE_KINDS as readonly string[]).includes(s)

export const SHARE_WIDTH = 1200
export const SHARE_HEIGHT = 630

export const INK = '#1e1e4e'
export const MUTED = '#4a4d6e'

export const SHARE_STYLES: Record<ShareKind, { accent: string; light: string; label: string }> = {
  teachers: { accent: '#5d96ff', light: '#dfeaff', label: 'For teachers' },
  parents: { accent: '#a8ed62', light: '#dcf8c0', label: 'For parents' },
  site: { accent: '#f27332', light: '#fce3d6', label: 'For teachers and parents' },
}

/** The words of a picture, from Studio. */
export type ShareTexts = { headline?: string | null; highlight?: string | null }

/** Shown on a picture whose headline is empty in Studio (the headlines are required there, so this is a safety net). */
export const FALLBACK_HEADLINE = SITE_NAME

/** Spaces collapsed and the ends trimmed, as a browser shows a headline. */
export const tidy = (s?: string | null) => (s || '').replace(/\s+/g, ' ').trim()

export const shareHeadline = (texts?: ShareTexts | null) => tidy(texts?.headline) || FALLBACK_HEADLINE

/** The headline's size by its length in characters: up to 34, 84px; up to 52, 72px; up to 80, 60px; longer, 48px. */
export function headlineSize(headline: string): number {
  const n = [...tidy(headline)].length
  if (n <= 34) return 84
  if (n <= 52) return 72
  if (n <= 80) return 60
  return 48
}

/** The sizes to try, largest first: the one the rule gives, then the smaller ones, if the text needs more than four lines. */
export const HEADLINE_SIZES = [84, 72, 60, 48] as const
export const sizesFrom = (headline: string) => HEADLINE_SIZES.filter((s) => s <= headlineSize(headline))

/**
 * Where the highlighted words are in the headline (after `tidy`), found as the pages find them
 * (components/Highlight.tsx): the first place the highlight appears, exactly as typed. No highlight, or one that
 * is not in the headline: null, and no band.
 */
export function highlightRange(headline?: string | null, highlight?: string | null): [number, number] | null {
  if (!headline || !highlight || headline.indexOf(highlight) === -1) return null
  const h = tidy(highlight)
  const i = h ? tidy(headline).indexOf(h) : -1
  return i === -1 ? null : [i, i + h.length]
}

/**
 * The picture's address, with a version that changes when its words do. The address itself is stable
 * (/og/teachers.png); the `v` makes chat apps and social sites, which keep a picture by its address, fetch the
 * new one after an edit. Bump DRAWING when the drawing changes in code.
 */
const DRAWING = 'r19'
export function sharePath(kind: ShareKind, texts?: ShareTexts | null): string {
  return `/og/${kind}.png?v=${hash([DRAWING, kind, texts?.headline || '', texts?.highlight || ''].join('\n'))}`
}

/** FNV-1a, 32 bits, in base 36. Short and stable; not for security. */
export function hash(s: string): string {
  let h = 0x811c9dc5
  for (const ch of s) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

// ---- The headline's lines ----

/** A run of text on one line, inside the band or not. */
export type Piece = { text: string; hl: boolean }

/**
 * Breaks the headline into lines no wider than `maxWidth`, at spaces only, filling each line as far as it goes.
 * `measure` gives the width of a run of text at the size being tried. `pad` is the band's padding on each side
 * (0.06em), which takes room as it does on the pages. A highlight that runs across a line break is drawn on both
 * lines, each part with its padding, as `box-decoration-break: clone` does on the pages.
 * `fits` is false when it needs more than `maxLines` lines, or a word is wider than a line.
 */
export function headlineLines(
  headline: string,
  range: [number, number] | null,
  maxWidth: number,
  measure: (text: string) => number,
  pad: number,
  maxLines = 4,
): { lines: Piece[][]; widths: number[]; fits: boolean } {
  // `range` is in UTF-16 units of the tidied headline, as String.indexOf gives it.
  let unit = 0
  const chars = [...tidy(headline)].map((c) => {
    const hl = !!range && unit >= range[0] && unit < range[1]
    unit += c.length
    return { c, hl }
  })
  type Ch = { c: string; hl: boolean }
  const words: Ch[][] = [[]]
  const spaces: boolean[] = [] // spaces[i]: is the space after words[i] highlighted
  for (const ch of chars) {
    if (ch.c === ' ') {
      spaces.push(ch.hl)
      words.push([])
    } else words[words.length - 1].push(ch)
  }

  // The pieces of words[from..to], joined by their spaces, with neighbours of the same kind merged.
  const piecesOf = (from: number, to: number): Piece[] => {
    const out: Piece[] = []
    const add = (c: string, hl: boolean) => {
      const last = out[out.length - 1]
      if (last && last.hl === hl) last.text += c
      else out.push({ text: c, hl })
    }
    for (let w = from; w <= to; w++) {
      for (const ch of words[w]) add(ch.c, ch.hl)
      if (w < to) add(' ', spaces[w])
    }
    return out
  }
  const widthOf = (pieces: Piece[]) => pieces.reduce((sum, p) => sum + measure(p.text) + (p.hl ? 2 * pad : 0), 0)

  const lines: Piece[][] = []
  const widths: number[] = []
  let fits = true
  let start = 0
  while (start < words.length) {
    let end = start
    while (end + 1 < words.length && widthOf(piecesOf(start, end + 1)) <= maxWidth) end++
    const pieces = piecesOf(start, end)
    const width = widthOf(pieces)
    if (width > maxWidth) fits = false
    lines.push(pieces)
    widths.push(width)
    start = end + 1
  }
  if (lines.length > maxLines) fits = false
  return { lines, widths, fits }
}

/**
 * For a headline that does not fit in four lines even at the smallest size: the first `maxLines` lines, the last
 * one cut at a word and ended with "…" so that it fits.
 */
export function clampLines(
  lines: Piece[][],
  maxWidth: number,
  measure: (text: string) => number,
  pad: number,
  maxLines = 4,
): Piece[][] {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines).map((l) => l.map((p) => ({ ...p })))
  const last = kept[maxLines - 1]
  const widthOf = (pieces: Piece[]) => pieces.reduce((sum, p) => sum + measure(p.text) + (p.hl ? 2 * pad : 0), 0)
  const withEllipsis = () => {
    const copy = last.map((p) => ({ ...p }))
    const tail = copy[copy.length - 1]
    tail.text = tail.text.replace(/[\s,.;:]+$/, '') + '…'
    return copy
  }
  // Drop the last word until the line and its "…" fit.
  while (widthOf(withEllipsis()) > maxWidth) {
    const tail = last[last.length - 1]
    const cut = tail.text.lastIndexOf(' ')
    if (cut > 0) tail.text = tail.text.slice(0, cut)
    else if (last.length > 1) last.pop()
    else break
  }
  kept[maxLines - 1] = withEllipsis()
  return kept
}
