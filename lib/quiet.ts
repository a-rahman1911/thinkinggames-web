// "Quiet line" (round 26), the third Page layout: its texts, the steps, a card's small line, the nudge's rules and the
// fit of the Teachers tabs on a phone. Pure functions only; unit-tested in lib/quiet.test.mts. What shows is in
// components/quiet, and what the browser remembers during a visit is in components/quiet/visit.ts.

import type { Audience } from './audience.ts'
import { siteName } from './site.ts'

// ---- Texts ----

/** The Studio fields. An empty one means the default below. */
export type QuietFields = {
  quietHeadline?: string | null
  quietHighlight?: string | null
  quietStep1?: string | null
  quietStep2?: string | null
  quietStep3?: string | null
}

export const QUIET_DEFAULTS: Record<Audience, Record<keyof QuietFields, string>> = {
  parents: {
    quietHeadline: 'Thinking games for your kid',
    quietHighlight: 'kid',
    quietStep1: 'Find a game',
    quietStep2: 'Add it to your list',
    quietStep3: 'Send the list to yourself',
  },
  teachers: {
    quietHeadline: 'Thinking games for your class',
    quietHighlight: 'class',
    quietStep1: 'Pick a moment',
    quietStep2: 'Add to your list',
    quietStep3: 'Send the list to yourself',
  },
}

/** The page's texts, with the default wherever Studio has nothing (or only spaces). */
export function quietTexts(audience: Audience, page?: QuietFields | null) {
  const text = (key: keyof QuietFields) => page?.[key]?.trim() || QUIET_DEFAULTS[audience][key]
  return { headline: text('quietHeadline'), highlight: text('quietHighlight'), steps: [text('quietStep1'), text('quietStep2'), text('quietStep3')] }
}

/**
 * Which steps show a tick. The first: a game was opened in this visit, or there is one on the list; on Teachers ("Pick a
 * moment") also when a moment's tab was picked in this visit. The second: there is a game on the list. The third never does.
 */
export const stepTicks = (audience: Audience, visit: Pick<Visit, 'opened' | 'picked'>, listed: number): [boolean, boolean, false] => [
  visit.opened || (audience === 'teachers' && visit.picked) || listed > 0,
  listed > 0,
  false,
]

// ---- Cards ----

type LineFacts = { site?: string | null; url?: string | null; ageFrom?: number | null; ageTo?: number | null; minutes?: string | null; cost?: string | null }

/**
 * The small line of a card: the site, the ages (Parents) or the minutes (Teachers), and the cost in the words of today's
 * tag. The cost is there even when a game's badge list in Studio leaves it out, so a paid game always says so.
 */
export function cardLine(g: LineFacts, audience: Audience): string {
  const ages = g.ageFrom == null || g.ageTo == null ? null : g.ageFrom === g.ageTo ? `Age ${g.ageFrom}` : `Ages ${g.ageFrom}-${g.ageTo}`
  const minutes = g.minutes ? `${g.minutes} min` : null
  return [siteName(g), audience === 'parents' ? ages : minutes, g.cost].filter(Boolean).join(' · ')
}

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
  /** The card a game was opened from, until the visitor comes back. */
  pending: Card | null
  /** They left the tab since. */
  left: boolean
  /** The nudge was shown: once per visit. */
  nudged: boolean
  /** The card showing it now. Not kept over a reload. */
  showing: Card | null
}
export const NEW_VISIT: Visit = { opened: false, picked: false, pending: null, left: false, nudged: false, showing: null }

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

/** As stored (nothing about the nudge until there is something), and read back. Anything this site did not write is a new visit. */
export const visitValue = ({ opened, picked, pending, left, nudged }: Visit): string =>
  JSON.stringify({ opened, picked, pending: pending || undefined, left: left || undefined, nudged: nudged || undefined })
export function parseVisit(raw: string | null | undefined): Visit {
  try {
    const v = JSON.parse(raw || 'null') as Partial<Visit> | null
    if (!v || typeof v !== 'object') return NEW_VISIT
    const p = v.pending
    const pending = p && typeof p.card === 'string' && typeof p.game === 'string' ? { card: p.card, game: p.game } : null
    return { opened: v.opened === true, picked: v.picked === true, pending, left: !!pending && v.left === true, nudged: v.nudged === true, showing: null }
  } catch {
    return NEW_VISIT
  }
}
