// Page layout (round 23; `quiet` added in round 26): "Page layout" on the Parents and Teachers pages in Studio, and
// where the Thinking Challenge goes in each. Pure functions only; unit-tested in lib/page-layout.test.mts.
//
// - `classic` (empty means this): the dark Challenge band under the headline, as before round 23.
// - `gamesFirst`: the Challenge moves into the list. On Parents it is one card in the grid of games (`challengeSlot`); on
//   Teachers it is a row after the moments. To be removed in a later round.
// - `stepsLine` and `stepsHeader` (round 29): the games-first page with another top: three steps in one row, or as the
//   header. The filters and the search are arranged a little differently on small screens.
// - `searchFirst` (round 28, components/quiet): "Search in the middle", a headline and a big search box, then the games. The
//   Challenge is a card in the grid on both pages.
// "Quiet line" (`quiet`, round 26) was removed in round 29: like any value Studio does not offer, it is `classic`.
//
// Every event sent from the Parents page (and `/`) or the Teachers page carries the layout as `layout` (`layoutProp`);
// lib/analytics.ts adds it. "Games first" with the steps on (round 27) also adds `steps: true`.

import type { Audience } from './audience.ts'

/** Studio's values, in the order Studio lists them. */
export type PageLayout = 'stepsLine' | 'stepsHeader' | 'searchFirst' | 'gamesFirst' | 'classic'

export const PAGE_LAYOUTS: { value: PageLayout; title: string }[] = [
  { value: 'stepsLine', title: 'Steps as one line' },
  { value: 'stepsHeader', title: 'Steps are the header' },
  { value: 'searchFirst', title: 'Search in the middle' },
  { value: 'gamesFirst', title: 'Games first (old, to be removed)' },
  { value: 'classic', title: 'Challenge band above the games' },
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
/** Round 29: the two layouts that are the games-first page with a new top. */
export const isStepsPage = (layout: PageLayout): layout is 'stepsLine' | 'stepsHeader' => layout === 'stepsLine' || layout === 'stepsHeader'

// ---- Which text fields Studio shows ----
/** "Search headline" and "Search highlight". */
export const usesSearchTexts = (page: Page): boolean => pageLayout(page?.layout) === 'searchFirst'
/** "Step 1" to "Step 3". */
export const usesStepTexts = (page: Page): boolean => ['stepsLine', 'searchFirst'].includes(pageLayout(page?.layout)) || showsSteps(page)
/** Teachers: the highlight and the subline that go with the moments heading as the page's headline. */
export const usesMomentsTop = (page: Page): boolean => pageLayout(page?.layout) === 'stepsLine'
/** The group of texts of "Steps are the header". */
export const usesHeaderTexts = (page: Page): boolean => pageLayout(page?.layout) === 'stepsHeader'

/** The layout as events carry it. */
const LAYOUT_PROPS = { stepsLine: 'steps_line', stepsHeader: 'steps_header', searchFirst: 'search_first', gamesFirst: 'games_first', classic: 'classic' } as const
export type LayoutProp = (typeof LAYOUT_PROPS)[PageLayout]
export const layoutProp = (layout: PageLayout): LayoutProp => LAYOUT_PROPS[layout]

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

/** Every layout but classic (on Teachers, only search first): the Challenge card comes after this many games, from 641px (`wide`) and up to 640px. */
export const CHALLENGE_AFTER = { wide: 6, phone: 4 } as const

/**
 * Every layout but classic (on Teachers, only search first): how many games come before the Challenge card in the list, or null when it is not shown.
 * `count` is the games the list shows (after the search and the filters). The card is not shown while a search text
 * is entered, nor when no game matches (the empty message stays as it is). With fewer games than its place, it comes
 * after the last one.
 */
export function challengeSlot(count: number, wide: boolean, searching: boolean): number | null {
  if (searching || !(count > 0)) return null
  return Math.min(count, wide ? CHALLENGE_AFTER.wide : CHALLENGE_AFTER.phone)
}
