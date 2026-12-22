// Page layout (round 23; `quiet` added in round 26): "Page layout" on the Parents and Teachers pages in Studio, and
// where the Thinking Challenge goes in each. Pure functions only; unit-tested in lib/page-layout.test.mts.
//
// - `classic` (empty means this): the dark Challenge band under the headline, as before round 23.
// - `gamesFirst`: the Challenge moves into the list. On Parents it is one
//   card in the grid of games (`challengeSlot`); on Teachers it is a row after the moments.
// - `quiet` (round 26, components/quiet): a one-line top with three steps, then the games. The Challenge is a card in the
//   grid on both pages. Its texts and rules are in lib/quiet.ts.
// - `searchFirst` (round 28, components/quiet too): "Search in the middle", a headline and a big search box, then large
//   pictures of the games. The texts, steps, nudge and Challenge are those of `quiet`.
//
// Every event sent from the Parents page (and `/`) or the Teachers page carries the layout as `layout`
// (`classic`, `games_first`, `quiet` or `search_first`, `layoutProp`); lib/analytics.ts adds it.
// "Games first" with the steps on (round 27) also adds `steps: true`.

import type { Audience } from './audience.ts'

/** Studio's values. */
export type PageLayout = 'classic' | 'gamesFirst' | 'quiet' | 'searchFirst'

export const PAGE_LAYOUTS: { value: PageLayout; title: string }[] = [
  { value: 'classic', title: 'Challenge band above the games (as now)' },
  { value: 'gamesFirst', title: 'Games first: the challenge inside the list' },
  { value: 'quiet', title: 'Quiet line: one-line top, steps, games straight away' },
  { value: 'searchFirst', title: 'Search in the middle: big search box, then large game pictures' },
]

/** The layout a page uses. Empty, or anything Studio does not offer, is `classic`. */
export const pageLayout = (value: unknown): PageLayout => (PAGE_LAYOUTS.some((l) => l.value === value) ? (value as PageLayout) : 'classic')

/** Round 27: the two switches of "Games first", per page. Off unless Studio has them on; in the other layouts they do nothing. */
export type GamesFirstSwitches = { layout?: unknown; showSteps?: unknown; showNudge?: unknown }
type Page = GamesFirstSwitches | null | undefined
/** "Show the three steps": the steps in place of the subline, and "Send to yourself" in the bar. */
export const showsSteps = (page: Page): boolean => pageLayout(page?.layout) === 'gamesFirst' && page?.showSteps === true
/** 'Show the "Liked it?" nudge'. */
export const showsNudge = (page: Page): boolean => pageLayout(page?.layout) === 'gamesFirst' && page?.showNudge === true
/** Studio: whether the Quiet headline and highlight are used, so their fields are shown. */
export const usesQuietTexts = (page: Page): boolean => ['quiet', 'searchFirst'].includes(pageLayout(page?.layout))
/** Studio: whether the texts of the steps are used, so their fields are shown. */
export const usesStepTexts = (page: Page): boolean => usesQuietTexts(page) || showsSteps(page)

/** The layout as events carry it. */
export type LayoutProp = 'classic' | 'games_first' | 'quiet' | 'search_first'
export const layoutProp = (layout: PageLayout): LayoutProp => (layout === 'gamesFirst' ? 'games_first' : layout === 'searchFirst' ? 'search_first' : layout)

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

/** Games first (Parents), quiet and search first (both pages): the Challenge card comes after this many games, from 641px (`wide`) and up to 640px. */
export const CHALLENGE_AFTER = { wide: 6, phone: 4 } as const

/**
 * Games first (Parents), quiet and search first (both pages): how many games come before the Challenge card in the list, or null when it is not shown.
 * `count` is the games the list shows (after the search and the filters). The card is not shown while a search text
 * is entered, nor when no game matches (the empty message stays as it is). With fewer games than its place, it comes
 * after the last one.
 */
export function challengeSlot(count: number, wide: boolean, searching: boolean): number | null {
  if (searching || !(count > 0)) return null
  return Math.min(count, wide ? CHALLENGE_AFTER.wide : CHALLENGE_AFTER.phone)
}
