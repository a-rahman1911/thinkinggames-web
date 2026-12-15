// Page layout (round 23): "Page layout" on the Parents and Teachers pages in Studio, and where the Thinking Challenge
// goes in each. Pure functions only; unit-tested in lib/page-layout.test.mts.
//
// - `classic` (empty means this): the dark Challenge band above the brands strip, as before round 23.
// - `gamesFirst`: the brands strip right under the headline, and the Challenge moves into the list. On Parents it is one
//   card in the grid of games (`challengeSlot`); on Teachers it is a row after the moments.
//
// Every event sent from the Parents page (and `/`) or the Teachers page carries the layout as `layout`
// (`classic` or `games_first`, `layoutProp`); lib/analytics.ts adds it.

import type { Audience } from './audience.ts'

/** Studio's values. */
export type PageLayout = 'classic' | 'gamesFirst'

export const PAGE_LAYOUTS: { value: PageLayout; title: string }[] = [
  { value: 'classic', title: 'Challenge band above the games (as now)' },
  { value: 'gamesFirst', title: 'Games first: the challenge inside the list' },
]

/** The layout a page uses. Empty, or anything Studio does not offer, is `classic`. */
export const pageLayout = (value: unknown): PageLayout => (value === 'gamesFirst' ? 'gamesFirst' : 'classic')

/** The layout as events carry it. */
export type LayoutProp = 'classic' | 'games_first'
export const layoutProp = (layout: PageLayout): LayoutProp => (layout === 'gamesFirst' ? 'games_first' : 'classic')

/**
 * Which of the two pages an address shows: `/` and `/parents` the Parents page, `/teachers` the Teachers page.
 * Any other address (an article, the privacy policy, a 404) is neither: null.
 */
export function pageAudience(pathname: string | null | undefined): Audience | null {
  const path = (pathname || '').replace(/(.)\/+$/, '$1')
  if (path === '/' || path === '/parents') return 'parents'
  if (path === '/teachers') return 'teachers'
  return null
}

/** Parents, games first: the Challenge card comes after this many games, from 641px (`wide`) and up to 640px. */
export const CHALLENGE_AFTER = { wide: 6, phone: 4 } as const

/**
 * Parents, games first: how many games come before the Challenge card in the list, or null when it is not shown.
 * `count` is the games the list shows (after the search and the filters). The card is not shown while a search text
 * is entered, nor when no game matches (the empty message stays as it is). With fewer games than its place, it comes
 * after the last one.
 */
export function challengeSlot(count: number, wide: boolean, searching: boolean): number | null {
  if (searching || !(count > 0)) return null
  return Math.min(count, wide ? CHALLENGE_AFTER.wide : CHALLENGE_AFTER.phone)
}
