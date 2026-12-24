// The texts and rules of the steps, the search layout, the nudge and the Teachers tabs (rounds 26 to 29; the name is from
// round 26's "Quiet line", which is gone). Pure functions only; unit-tested in lib/quiet.test.mts. What shows is in
// components/quiet, and what the browser remembers during a visit is in components/quiet/visit.ts.

import type { Audience } from './audience.ts'
import { SAVE_LABEL } from './saved.ts'

// ---- Texts ----

/** Texts of Studio's Parents and Teachers pages. Empty, or only spaces, means the default below. The names are from round 26. */
export type StepFields = { quietStep1?: string | null; quietStep2?: string | null; quietStep3?: string | null }
export type SearchFields = { quietHeadline?: string | null; quietHighlight?: string | null }
/** Teachers, "Steps as one line": the moments heading is the page's headline. */
export type MomentsFields = { momentsHeading?: string | null; momentsHighlight?: string | null; stepsLineSub?: string | null }
export const HEADER_KEYS = ['label', 'headline', 'highlight', 'step1Title', 'step1Text', 'step2Title', 'step2Text', 'step3Title', 'step3Text'] as const
export type HeaderKey = (typeof HEADER_KEYS)[number]
/** "Steps are the header": one group of fields. */
export type HeaderFields = { stepsHeader?: Partial<Record<HeaderKey, string | null>> | null }
export type TopFields = StepFields & SearchFields & MomentsFields & HeaderFields

/** The layouts with a row of three steps; each has its own defaults. A step typed in Studio is used in all of them. */
export type StepsLayout = 'stepsLine' | 'searchFirst' | 'gamesFirst'
const TAP = `Tap ${SAVE_LABEL} on games you like`
const SEND = 'Send the list to yourself'
export const STEP_DEFAULTS: Record<StepsLayout, Record<Audience, [string, string, string]>> = {
  stepsLine: { parents: ['Filter by age or skill', TAP, SEND], teachers: ['Open a moment', TAP, SEND] },
  searchFirst: { parents: ['Find a game', TAP, SEND], teachers: ['Pick a moment', TAP, SEND] },
  gamesFirst: { parents: ['Find a game', 'Add it to your list', SEND], teachers: ['Pick a moment', 'Add to your list', SEND] },
}

export const SEARCH_DEFAULTS: Record<Audience, { quietHeadline: string; quietHighlight: string }> = {
  parents: { quietHeadline: 'Thinking games for your kid', quietHighlight: 'kid' },
  teachers: { quietHeadline: 'Thinking games for your class', quietHighlight: 'class' },
}

export const MOMENTS_DEFAULTS = { momentsHeading: "What's the moment?", momentsHighlight: 'moment?', stepsLineSub: 'Free games for every part of the school day.' }

export const HEADER_DEFAULTS: Record<Audience, Record<HeaderKey, string>> = {
  parents: {
    label: 'Every game is free',
    headline: 'Build your kid a game list in three steps.',
    highlight: 'steps.',
    step1Title: 'Pick an age or skill',
    step1Text: 'Use the filters, or search by name.',
    step2Title: 'Keep what fits',
    step2Text: 'Tap the button on any game you like.',
    step3Title: 'Send it to yourself',
    step3Text: 'By email or text, so it’s ready for later.',
  },
  teachers: {
    label: 'Free games for your class',
    headline: 'Build your class a game list in three steps.',
    highlight: 'steps.',
    step1Title: 'Open a moment',
    step1Text: 'Warm-up, early finishers, indoor recess and more.',
    step2Title: 'Keep what fits',
    step2Text: 'Tap the button on any game you want to use.',
    step3Title: 'Send it to yourself',
    step3Text: 'By email or text, so it’s there when class starts.',
  },
}

const typed = (v?: string | null) => v?.trim() || undefined

/** A headline and its highlight. A default highlight is only used with its default headline: "kid" would mark part of "kids" in another. */
function withHighlight(headline: string | null | undefined, highlight: string | null | undefined, d: { headline: string; highlight: string }) {
  const h = typed(headline) || d.headline
  return { headline: h, highlight: typed(highlight) || (h === d.headline ? d.highlight : undefined) }
}

/** The three steps of a layout. */
export const stepTexts = (layout: StepsLayout, audience: Audience, page?: StepFields | null): string[] =>
  STEP_DEFAULTS[layout][audience].map((d, i) => typed(page?.[(['quietStep1', 'quietStep2', 'quietStep3'] as const)[i]]) || d)

/** The headline of "Search in the middle". */
export function searchTexts(audience: Audience, page?: SearchFields | null) {
  const d = SEARCH_DEFAULTS[audience]
  return withHighlight(page?.quietHeadline, page?.quietHighlight, { headline: d.quietHeadline, highlight: d.quietHighlight })
}

/** The headline and subline of "Steps as one line" on Teachers. */
export function momentsTexts(page?: MomentsFields | null) {
  const d = MOMENTS_DEFAULTS
  return { ...withHighlight(page?.momentsHeading, page?.momentsHighlight, { headline: d.momentsHeading, highlight: d.momentsHighlight }), subline: typed(page?.stepsLineSub) || d.stepsLineSub }
}

/** The top of "Steps are the header". */
export function headerTexts(audience: Audience, page?: HeaderFields | null) {
  const d = HEADER_DEFAULTS[audience]
  const f = page?.stepsHeader
  const text = (key: HeaderKey) => typed(f?.[key]) || d[key]
  return {
    label: text('label'),
    ...withHighlight(f?.headline, f?.highlight, d),
    steps: ([1, 2, 3] as const).map((n) => ({ title: text(`step${n}Title`), text: text(`step${n}Text`) })),
  }
}

/**
 * Which steps show a tick. The first: a game was opened in this visit, or there is one on the list; on Teachers also when
 * a moment was picked in this visit; on Parents also when a filter or the search was used (round 29), but not in "Games
 * first". The second: there is a game on the list. The third never does.
 */
export const stepTicks = (layout: StepsLayout | 'stepsHeader', audience: Audience, visit: Pick<Visit, 'opened' | 'picked' | 'filtered'>, listed: number): [boolean, boolean, false] => [
  visit.opened || (audience === 'teachers' ? visit.picked : visit.filtered && layout !== 'gamesFirst') || listed > 0,
  listed > 0,
  false,
]

// ---- Teachers tabs ----

/** The tab chosen on arrival, from Studio's "Moment open on load" (1 = first). There is always one: "all closed" (0) is the first. */
export const firstTab = (defaultOpen: number | null | undefined, count: number): number => {
  const i = Math.trunc(defaultOpen ?? 1) - 1
  return i >= 0 && i < count ? i : 0
}

/** The tab an arrow key (or Home / End) moves to, or null for any other key. It goes round at the ends. */
export function tabForKey(key: string, i: number, count: number): number | null {
  if (key === 'ArrowRight') return (i + 1) % count
  if (key === 'ArrowLeft') return (i - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** The tabs' usual gap and inline padding, in pixels (also in app/globals.css). */
export const TAB_FIT = { gap: 8, pad: 18 } as const

/**
 * On phones the tabs are one row that scrolls sideways, and the last one in view must be visibly cut off, so people see
 * there is more. Whether the edge of the screen falls inside a tab or between two depends on the words and the screen, so
 * this picks the gap and padding closest to the usual ones that cut a tab: at least 24px of it in view, and at least
 * 16px out of it. `labels` are the widths of the texts from the first tab in view on, `room` the width from its left
 * edge to the edge of the screen. The usual ones when every tab fits, or when nothing works.
 */
export function tabFit(labels: number[], room: number): { gap: number; pad: number } {
  const works = (gap: number, pad: number) => {
    let x = 0
    for (const w of labels) {
      const end = x + w + 2 * pad
      if (end > room) return room - x >= 24 && end - room >= 16
      x = end + gap
    }
    return false
  }
  const total = labels.reduce((sum, w) => sum + w + 2 * TAB_FIT.pad + TAB_FIT.gap, -TAB_FIT.gap)
  if (total <= room) return { ...TAB_FIT }
  let best: { gap: number; pad: number } | null = null
  let cost = Infinity
  for (let pad = 13; pad <= 24; pad++)
    for (let gap = 6; gap <= 14; gap++) {
      const c = 2 * Math.abs(pad - TAB_FIT.pad) + Math.abs(gap - TAB_FIT.gap)
      if (c < cost && works(gap, pad)) {
        best = { gap, pad }
        cost = c
      }
    }
  return best || { ...TAB_FIT }
}

// ---- The visit: step 1's tick and the nudge ----

/** A game's card: `card` is its place and the game ("parents/game-1", "moment-2/game-1"), so only that card shows the nudge. */
export type Card = { card: string; game: string }

/** `place` is "parents", or the moment's id: a game in several moments has a card in each. */
export const cardKey = (place: string | undefined, g: { _id: string }): string => `${place}/${g._id}`

/** What is remembered for a visit (the tab's session). */
export type Visit = {
  /** A game was opened. */
  opened: boolean
  /** A moment's tab was picked (Teachers). The one open on arrival does not count. Only for step 1's tick, never the nudge. */
  picked: boolean
  /** A filter or the search was used (Parents, round 29). Only for step 1's tick. Never set by "Games first". */
  filtered: boolean
  /** The card a game was opened from, until the visitor comes back. */
  pending: Card | null
  /** They left the tab since. */
  left: boolean
  /** The nudge was shown: once per visit. */
  nudged: boolean
  /** The card showing it now. Not kept over a reload. */
  showing: Card | null
}
export const NEW_VISIT: Visit = { opened: false, picked: false, filtered: false, pending: null, left: false, nudged: false, showing: null }

/** A game was opened. `card` is null when it was not from a card that can show the nudge (the drawer, a search, an article). */
export const visitOpened = (v: Visit, game: string, card: string | null): Visit => ({
  ...v,
  opened: true,
  pending: card && !v.nudged ? { card, game } : null,
  left: false,
  showing: v.showing?.game === game ? v.showing : null,
})

/** A moment's tab was picked. Everything about the nudge stays as it is. */
export const visitPicked = (v: Visit): Visit => (v.picked ? v : { ...v, picked: true })

/** A filter or the search was used. Everything about the nudge stays as it is. */
export const visitFiltered = (v: Visit): Visit => (v.filtered ? v : { ...v, filtered: true })

/** The tab was left (hidden). */
export const visitLeft = (v: Visit): Visit => (v.pending && !v.left ? { ...v, left: true } : v)

/**
 * The visitor is back. The card shows the nudge if it is on the page now (`onPage`) and its game is not on the list. A
 * game already on the list drops it; a card that is not on the page keeps it for the next time they come back.
 */
export function visitBack(v: Visit, onPage: (card: string) => boolean, listed: (game: string) => boolean): Visit {
  if (!v.pending || !v.left || v.nudged) return v
  if (listed(v.pending.game)) return { ...v, pending: null, left: false }
  if (!onPage(v.pending.card)) return v
  return { ...v, pending: null, left: false, nudged: true, showing: v.pending }
}

/** ×, or the game was added to the list. */
export const visitClosed = (v: Visit): Visit => (v.showing ? { ...v, showing: null } : v)

/** As stored (nothing about filters or the nudge until there is something), and read back. Anything this site did not write is a new visit. */
export const visitValue = ({ opened, picked, filtered, pending, left, nudged }: Visit): string =>
  JSON.stringify({ opened, picked, filtered: filtered || undefined, pending: pending || undefined, left: left || undefined, nudged: nudged || undefined })
export function parseVisit(raw: string | null | undefined): Visit {
  try {
    const v = JSON.parse(raw || 'null') as Partial<Visit> | null
    if (!v || typeof v !== 'object') return NEW_VISIT
    const p = v.pending
    const pending = p && typeof p.card === 'string' && typeof p.game === 'string' ? { card: p.card, game: p.game } : null
    return { opened: v.opened === true, picked: v.picked === true, filtered: v.filtered === true, pending, left: !!pending && v.left === true, nudged: v.nudged === true, showing: null }
  } catch {
    return NEW_VISIT
  }
}
