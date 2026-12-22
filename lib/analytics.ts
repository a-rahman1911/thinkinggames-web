// Analytics (round 14): the consent rules, the one `track()` function, and what each event carries.
//
// Nothing here runs until the cookie banner (components/consent) allows it for a visitor on the production domain:
// an "accepted" choice while "Ask with a cookie banner first" is on (as it ships), or (round 22) no "declined" choice
// once that switch is off. Global Privacy Control always counts as declined. Until then `track()` does nothing,
// PostHog's code is not downloaded (it is a separate file, fetched only by `startAnalytics`), and no request goes to
// a PostHog address or to the site's relay path for it (`POSTHOG_RELAY`).
// Components call `track()`. None of them imports PostHog; this file is the only one that does.
//
// The top half touches nothing in the browser, so it is unit-tested directly (lib/analytics.test.mts).
//
// Round 21: the Google tag and the Meta Pixel run behind the same consent, from lib/ads.ts, which only this file
// imports. They start in `startAnalytics` and stop in `stopAnalytics`, next to PostHog; `track()` hands them each
// event and they keep only a game opened (`card_clicked`) and (round 23) the engaged events. See docs/STATUS.md.
//
// Round 23: every event sent from the Parents page (and `/`) or the Teachers page carries `layout` (lib/page-layout.ts),
// and the first time in a visit that a visitor there opens a game, saves one, clicks a brand or a Challenge button,
// `parent_engaged` or `teacher_engaged` follows (once per persona per visit, `engagedEvent` and `engagedOnce`).
// Round 27: with the steps on in "Games first", events from that page also carry `steps: true` (`stepsAt`).

import type { AdIds } from './ad-ids.ts'
import { ENGAGED, adsPageShown, adsTrack, isAdStorageName, startAds, stopAds } from './ads.ts'
import { AUDIENCE_COOKIE, isAudience, type Audience } from './audience.ts'
import { layoutProp, pageAudience, type LayoutProp, type PageLayout } from './page-layout.ts'
import { POSTHOG_RELAY } from './relay.ts'
import { siteName } from './site.ts'

// ---------------------------------------------------------------------------------------------------
// Consent
// ---------------------------------------------------------------------------------------------------

export const CONSENT_COOKIE = 'tg_consent'
/** 12 months, in seconds. */
export const CONSENT_MAX_AGE = 31536000
export type Choice = 'accepted' | 'declined'

/** PostHog runs on these hosts and nowhere else: not on *.vercel.app, previews or localhost. */
export const PRODUCTION_HOSTS = ['thinkinggames.com', 'www.thinkinggames.com']

/** Shown while the matching field of the "Tracking and cookie banner" document is empty. */
export const TRACKING_DEFAULTS = {
  text: 'We use cookies to see how this site is used and to measure our advertising. You can change your choice at any time.',
  acceptLabel: 'Accept',
  declineLabel: 'Decline',
  gpcText: 'Your browser asks websites not to track you (Global Privacy Control), so tracking is off.',
}
export type TrackingTexts = typeof TRACKING_DEFAULTS

/** Round 22: "Banner design" in Studio. `card` (empty, or anything else) is the card in the corner, as before. */
export type BannerStyle = 'card' | 'bar'

/**
 * Round 22: the three settings of the banner itself, from the "Tracking and cookie banner" document.
 * - `askFirst`: "Ask with a cookie banner first". **On unless it is set to off**: a document with no value for it
 *   (every document before this round) asks first, exactly as before.
 * - `style`: "Banner design". Only `bar` changes anything.
 * - `count`: "Count how the cookie banner is answered". Off unless it is set to on.
 */
export type BannerSetup = { askFirst: boolean; style: BannerStyle; count: boolean }
export const bannerSetup = (doc?: { askFirst?: boolean | null; bannerStyle?: string | null; countBanner?: boolean | null } | null): BannerSetup => ({
  askFirst: doc?.askFirst !== false,
  style: doc?.bannerStyle === 'bar' ? 'bar' : 'card',
  count: doc?.countBanner === true,
})

/** The banner's texts, with the default wherever Studio has nothing (or only spaces). */
export const trackingTexts = (doc?: Partial<Record<keyof TrackingTexts, string | null>> | null): TrackingTexts => ({
  text: doc?.text?.trim() || TRACKING_DEFAULTS.text,
  acceptLabel: doc?.acceptLabel?.trim() || TRACKING_DEFAULTS.acceptLabel,
  declineLabel: doc?.declineLabel?.trim() || TRACKING_DEFAULTS.declineLabel,
  gpcText: doc?.gpcText?.trim() || TRACKING_DEFAULTS.gpcText,
})

/** One cookie's value from a `document.cookie` string, or null. */
export function cookieValue(cookies: string | null | undefined, name: string): string | null {
  for (const part of (cookies || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return null
}

export const isChoice = (v: unknown): v is Choice => v === 'accepted' || v === 'declined'

/** The `tg_consent` cookie as it is written: 12 months, whole site, SameSite=Lax. */
export const consentCookie = (choice: Choice) => `${CONSENT_COOKIE}=${choice}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax`

export const isProductionHost = (host: string | null | undefined) => PRODUCTION_HOSTS.includes((host || '').toLowerCase().replace(/\.$/, ''))

/**
 * The review switch in the address: `?analytics=debug` (banner shown, events written to the console, nothing sent),
 * `?analytics=debug-gpc` (the same, as a browser that sends Global Privacy Control) and `?analytics=off` (leave it).
 * Anything else, or no parameter, gives null.
 */
export type DebugFlag = 'debug' | 'debug-gpc' | 'off'
export function debugFlag(search: string | null | undefined): DebugFlag | null {
  const v = new URLSearchParams(search || '').get('analytics')
  return v === 'debug' || v === 'debug-gpc' || v === 'off' ? v : null
}

/**
 * `off`: the feature does not exist for this visitor (no banner, no "Cookie settings", nothing captured).
 * `live`: the production domain. `debug`: the review switch, on any other host; events go to the console only.
 */
export type Mode = 'off' | 'live' | 'debug'

export type Consent = {
  mode: Mode
  /** "Ask with a cookie banner first" (round 22). On: tracking waits for Accept. Off: it runs unless the visitor declines. */
  askFirst: boolean
  /** The browser sends Global Privacy Control: the visitor counts as having declined. */
  gpc: boolean
  /** What the `tg_consent` cookie holds. */
  choice: Choice | null
  /** The banner shows by itself: the banner asks first, no choice yet, and no Global Privacy Control. */
  banner: boolean
  /**
   * Events may be captured (and the advertising tags run). No Global Privacy Control, and: the visitor accepted, or
   * (round 22) the banner does not ask first and the visitor has not declined.
   */
  capture: boolean
}

export const NO_CONSENT: Consent = { mode: 'off', askFirst: true, gpc: false, choice: null, banner: false, capture: false }

/**
 * Everything the banner and `track()` need to know, from five facts: the CMS switch, whether the banner asks first
 * (round 22; true when left out, as before), the host, the browser's Global Privacy Control signal and the cookies.
 * `debug` is the review switch; it is ignored on the production domain, where tracking is real.
 */
export function consentState(input: {
  enabled: boolean
  askFirst?: boolean
  host: string
  gpc?: unknown
  cookies?: string | null
  debug?: boolean
}): Consent {
  if (!input.enabled) return NO_CONSENT
  const mode: Mode = isProductionHost(input.host) ? 'live' : input.debug ? 'debug' : 'off'
  if (mode === 'off') return NO_CONSENT
  const askFirst = input.askFirst !== false
  const gpc = input.gpc === true
  const stored = cookieValue(input.cookies, CONSENT_COOKIE)
  const choice = isChoice(stored) ? stored : null
  return {
    mode,
    askFirst,
    gpc,
    choice,
    banner: askFirst && !gpc && choice === null,
    capture: !gpc && (choice === 'accepted' || (!askFirst && choice !== 'declined')),
  }
}

// ---------------------------------------------------------------------------------------------------
// What each event carries
// ---------------------------------------------------------------------------------------------------

export type Persona = 'teacher' | 'parent'
export const toPersona = (audience: Audience): Persona => (audience === 'teachers' ? 'teacher' : 'parent')

/** The persona from the `tg_audience` cookie, or null when the visitor has not chosen. */
export function personaFromCookies(cookies: string | null | undefined): Persona | null {
  const v = cookieValue(cookies, AUDIENCE_COOKIE)
  return v === 'teachers' || v === 'parents' ? toPersona(v) : null
}

export type Props = Record<string, string | number | boolean | null | undefined>
export type Sent = Record<string, string | number | boolean>

/** A property with no value is left out, not sent empty. `false` and 0 are values. */
export function clean(props: Props): Sent {
  const out: Sent = {}
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || (typeof v === 'number' && Number.isNaN(v))) continue
    if (typeof v === 'string' && !v.trim()) continue
    out[k] = v
  }
  return out
}

export type Surface = 'library' | 'moment' | 'search' | 'saved_list' | 'article'

/** Where a game card sits. `position` is its 1-based place in its list. */
export type CardWhere = { audience: Audience; surface: Surface; moment?: string; article?: string; position?: number }

type TrackedGame = { _id: string; name: string; url?: string | null; site?: string | null }

/** `card_clicked`: a game's outbound button. `program` is the site name shown on the card ("PBS KIDS"). */
export const cardClicked = (game: TrackedGame, where: CardWhere): Sent =>
  clean({
    program: siteName(game),
    game: game.name,
    game_id: game._id,
    persona: toPersona(where.audience),
    external_url: game.url,
    surface: where.surface,
    moment: where.moment,
    article: where.article,
    position: where.position,
  })

/** `game_saved`: "+ My list" on a card (adding only). `from` (round 26): `nudge` when the card was showing the nudge. */
export const gameSaved = (game: TrackedGame, where: CardWhere, from?: 'nudge'): Sent =>
  clean({ game: game.name, game_id: game._id, program: siteName(game), persona: toPersona(where.audience), surface: where.surface, from })

/** `nudge_shown` (round 26): "Liked it? Add it to your list." came up on a card. PostHog only, and not an engaging action. */
export const nudgeShown = (game: Pick<TrackedGame, 'name'>, audience: Audience): Sent => clean({ persona: toPersona(audience), game: game.name })

/** `search_performed`: the query as it is sent (trimmed, lower case, 60 characters at most), or null when it is too short to send. */
export function searchQuery(raw: string | null | undefined): string | null {
  const q = (raw || '').trim().toLowerCase().slice(0, 60).trim()
  return q.length >= 2 ? q : null
}

/**
 * These are sent by a click that leaves the site in a new tab. They are sent with the beacon transport, so they are
 * not lost if the page closes. `second_game_opened` is sent by the same click as its `card_clicked`, and (round 23) an
 * engaged event by the same click as its action.
 */
export const OUTBOUND_EVENTS = new Set([
  'card_clicked',
  'challenge_clicked',
  'brand_clicked',
  'second_game_opened',
  ENGAGED.parent.posthog,
  ENGAGED.teacher.posthog,
])

// ---- The second game (round 20) ----
// `second_game_opened` is sent once per browser, right after the `card_clicked` of the second different game it opens
// (different `game_id`; anywhere on the site, across pages and visits). A PostHog survey triggers on it.
// To know which game is the second, the browser remembers the first game's id, then only that the event was sent.

export const SECOND_GAME_EVENT = 'second_game_opened'

/** What is remembered: the first game opened, then (with the first game's id dropped) that the event was sent. */
export type GamesOpened = { first: string } | { sent: true }

/** Where it is kept (localStorage, with PostHog; never a cookie). `clearPostHogStorage` removes it with PostHog's own values. */
export const GAMES_OPENED_KEY = 'tg_games_opened'

export const gamesOpenedValue = (v: GamesOpened): string => JSON.stringify(v)

/** The stored value read back. Nothing stored, or anything this site did not write, is null: no game yet. */
export function parseGamesOpened(raw: string | null | undefined): GamesOpened | null {
  if (!raw) return null
  try {
    const v: unknown = JSON.parse(raw)
    if (v && typeof v === 'object') {
      if ((v as { sent?: unknown }).sent === true) return { sent: true }
      const first = (v as { first?: unknown }).first
      if (typeof first === 'string' && first) return { first }
    }
  } catch {
    // Not JSON: treated as nothing stored.
  }
  return null
}

/**
 * The rule. From what is remembered and the id of the game just opened: whether to send `second_game_opened` now,
 * and what to remember from now on (null: keep what is remembered as it is).
 */
export function secondGame(remembered: GamesOpened | null, gameId: string): { send: boolean; next: GamesOpened | null } {
  if (!gameId) return { send: false, next: null }
  if (!remembered) return { send: false, next: { first: gameId } }
  if ('sent' in remembered || remembered.first === gameId) return { send: false, next: null }
  return { send: true, next: { sent: true } }
}

/** `second_game_opened` carries these properties of the second game's `card_clicked`, as that event built them. */
export const secondGameOpened = (card: Props): Sent =>
  clean({ game: card.game, game_id: card.game_id, program: card.program, persona: card.persona, surface: card.surface })

/** On every event: which site this is (the old WordPress site sent none) and the visitor's persona, when they have chosen. */
export const superProps = (cookies: string | null | undefined): Sent => clean({ site_version: 'next', persona: personaFromCookies(cookies) })

// ---- Engaged (round 23) ----
// The first time in a visit that a visitor, on the Parents page (and `/`) or the Teachers page, opens a game, saves
// one, clicks a brand or one of the Challenge's buttons, `parent_engaged` or `teacher_engaged` is sent right after
// that action's own event. Once per persona per visit: a visit is the browser tab's session (sessionStorage).

/** What the visitor did, as the `action` property says it. */
export type EngagedAction = 'game_opened' | 'game_saved' | 'brand_clicked' | 'challenge_clicked'

/** The four actions: the event each already sends, and the `action` it counts as. `game_saved` is only sent when saving. */
export const ENGAGING_EVENTS: Readonly<Record<string, EngagedAction>> = {
  card_clicked: 'game_opened',
  game_saved: 'game_saved',
  brand_clicked: 'brand_clicked',
  challenge_clicked: 'challenge_clicked',
}

/** Where the personas already sent in this visit are kept (sessionStorage). Removed with the other tracking values. */
export const ENGAGED_KEY = 'tg_engaged'

/**
 * The engaged event an action's own event makes (before the once-per-visit rule), or null when it is not one of the
 * four actions or carries no persona.
 * - The persona is the one the action's event carries: `persona` on `card_clicked`, `game_saved` and
 *   `challenge_clicked`; `brand_clicked` carries the page instead (`parents` or `teachers`), which is the same thing.
 * - `content_name`: the game's name, the brand's name or the Challenge button's label.
 * - `layout`: the page's layout (`layoutAt`).
 */
export function engagedEvent(name: string, props: Props, layout?: LayoutProp | null): { persona: Persona; name: string; props: Sent } | null {
  const action = Object.prototype.hasOwnProperty.call(ENGAGING_EVENTS, name) ? ENGAGING_EVENTS[name] : undefined
  if (!action) return null
  const persona = props.persona === 'parent' || props.persona === 'teacher' ? props.persona : isAudience(props.page) ? toPersona(props.page) : null
  if (!persona) return null
  const content = action === 'brand_clicked' ? props.brand : action === 'challenge_clicked' ? props.band : props.game
  return { persona, name: ENGAGED[persona].posthog, props: clean({ action, persona, layout, content_name: content }) }
}

/** The personas already sent in this visit, as stored. Anything this site did not write counts as none. */
export function parseEngaged(raw: string | null | undefined): Persona[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    if (Array.isArray(v)) return (['parent', 'teacher'] as const).filter((p) => v.includes(p))
  } catch {
    // Not JSON: treated as nothing stored.
  }
  return []
}

export const engagedValue = (personas: Persona[]): string => JSON.stringify(personas)

/** The rule: send unless this persona was already sent in this visit; `next` is what to keep from now on. */
export function engagedOnce(sent: Persona[], persona: Persona): { send: boolean; next: Persona[] } {
  return sent.includes(persona) ? { send: false, next: sent } : { send: true, next: [...sent, persona] }
}

// ---------------------------------------------------------------------------------------------------
// track(), and PostHog behind it. Browser only from here on.
// ---------------------------------------------------------------------------------------------------

/** The PostHog project's public key (it is in every page that runs PostHog). Also used by the banner tally (lib/banner-tally.ts). */
export const POSTHOG_KEY = 'phc_LrAZrSULeHwpYvoRLOSNTDsiapKwT5yhy5dGZWVJb7E'

/** Where events go once tracking has started. Null = tracking is off, and `track()` does nothing. */
type Sink = {
  /** Where `trackGameOpened` remembers the games: in the browser (PostHog), or for this page only (the review mode). */
  keep: 'browser' | 'page'
  capture(name: string, props: Sent, beacon: boolean): void
  /** The visitor's persona changed (or is now known). */
  register(props: Sent): void
  /** A page was shown. Only the console sink uses it: PostHog counts pages by itself. */
  page(): void
}
let sink: Sink | null = null
const onStart = new Set<() => void>()

// ---- The page's layout (round 23) ----
// The Parents and Teachers views say which layout they show while they render (`notePageLayout`), before the page's
// first event: PostHog counts the page view of a move between pages once the new page has rendered. Each event then
// gets the layout of the page it is sent from (`layoutAt`): from PostHog's `before_send` (so page views, clicks and
// surveys have it too) and in the review mode's console. Not stored anywhere: on any other page it is absent.
// Round 27: `steps` goes the same way.
const pageLayouts: Partial<Record<Audience, LayoutProp>> = {}
const pageSteps: Partial<Record<Audience, boolean>> = {}

/**
 * Called by components/ParentsView.tsx and TeachersView.tsx as they render. Does nothing on the server.
 * `steps`: "Games first" is showing the three steps.
 */
export function notePageLayout(audience: Audience, layout: PageLayout, steps = false): void {
  if (typeof window === 'undefined') return
  pageLayouts[audience] = layoutProp(layout)
  pageSteps[audience] = steps
}

/** The `layout` an event sent from `pathname` carries, or undefined on any page but Parents (and `/`) and Teachers. */
export function layoutAt(pathname: string | null | undefined): LayoutProp | undefined {
  const audience = pageAudience(pathname)
  return audience ? pageLayouts[audience] : undefined
}

/** The `steps` an event sent from `pathname` carries: true on a "Games first" page showing the steps, otherwise undefined. */
export function stepsAt(pathname: string | null | undefined): true | undefined {
  const audience = pageAudience(pathname)
  return (audience && pageSteps[audience]) || undefined
}

export const isTracking = () => sink !== null

/**
 * Send an event. Does nothing until tracking has started on the production domain (`startAnalytics`: the visitor
 * accepted, or the banner does not ask first and they have not declined), or in the review mode writes to the console
 * and sends nothing.
 * Round 21: then the advertising tags get it too; they send only a game opened (`card_clicked`) on to Google and Meta.
 */
export function track(name: string, props: Props = {}): void {
  const sent = clean(props)
  if (sink) {
    sink.register(superProps(document.cookie))
    sink.capture(name, sent, OUTBOUND_EVENTS.has(name))
  }
  adsTrack(name, sent)
  if (sink) trackEngaged(name, sent)
}

// The personas sent this visit, for this page only: what is left if sessionStorage is blocked. Emptied on Decline.
let engagedOnPage: Persona[] = []

function recallEngaged(): Persona[] {
  try {
    const stored = window.sessionStorage.getItem(ENGAGED_KEY)
    if (stored !== null) return parseEngaged(stored)
  } catch {
    // Storage is blocked: this page's memory is used.
  }
  return engagedOnPage
}

function rememberEngaged(personas: Persona[]): void {
  engagedOnPage = personas
  try {
    window.sessionStorage.setItem(ENGAGED_KEY, engagedValue(personas))
  } catch {
    // Storage is blocked or full: only this page remembers.
  }
}

/**
 * Round 23. Right after one of the four actions' own event, on the Parents page (and `/`) or the Teachers page: the
 * engaged event, if this persona has not sent one in this visit. Only runs while tracking is on (in the review mode
 * too, which keeps the same value in sessionStorage and sends nothing), so nothing is stored before that.
 */
function trackEngaged(name: string, sent: Sent): void {
  if (!Object.prototype.hasOwnProperty.call(ENGAGING_EVENTS, name)) return
  const path = window.location.pathname
  if (!pageAudience(path)) return
  const engaged = engagedEvent(name, sent, layoutAt(path))
  if (!engaged) return
  const { send, next } = engagedOnce(recallEngaged(), engaged.persona)
  if (!send) return
  rememberEngaged(next)
  track(engaged.name, engaged.props)
}

/**
 * Run `fn` now if tracking is on, and again whenever it is switched on (the visitor accepts cookies).
 * For events about something that is already on screen, such as the welcome pop-up. Returns the way to stop listening.
 */
export function whenTracking(fn: () => void): () => void {
  onStart.add(fn)
  if (sink) fn()
  return () => void onStart.delete(fn)
}

/**
 * A page was shown (first load, or a move between pages). PostHog counts pages by itself, so only the console sink
 * uses it; and (round 21) the advertising tags, which count each move to another page once.
 */
export function pageShown(): void {
  sink?.page()
  adsPageShown()
}

// The games opened, for `second_game_opened`. Kept in localStorage while PostHog runs; also here, for this page only,
// which is all the review mode uses, and what is left if localStorage is blocked. Emptied when the visitor declines.
let gamesOpenedOnPage: GamesOpened | null = null

function recallGamesOpened(): GamesOpened | null {
  if (sink?.keep === 'browser') {
    try {
      const stored = window.localStorage.getItem(GAMES_OPENED_KEY)
      if (stored !== null) return parseGamesOpened(stored)
    } catch {
      // Storage is blocked: this page's memory is used.
    }
  }
  return gamesOpenedOnPage
}

function rememberGamesOpened(v: GamesOpened): void {
  gamesOpenedOnPage = v
  if (sink?.keep !== 'browser') return
  try {
    window.localStorage.setItem(GAMES_OPENED_KEY, gamesOpenedValue(v))
  } catch {
    // Storage is blocked or full: only this page remembers.
  }
}

/**
 * Call right after `card_clicked`, with the properties it was sent with. On the second different game this browser
 * opens, sends `second_game_opened`; never again after that. While tracking is off it does nothing and remembers nothing,
 * so a game opened before the visitor accepts cookies does not count.
 */
export function trackGameOpened(card: Props): void {
  if (!sink || typeof card.game_id !== 'string') return
  const { send, next } = secondGame(recallGamesOpened(), card.game_id)
  if (next) rememberGamesOpened(next)
  if (send) track(SECOND_GAME_EVENT, secondGameOpened(card))
}

// PostHog's own names, and the site's own for `second_game_opened` and (round 23) the engaged events. Removed when a
// visitor declines.
const PH_PREFIXES = ['ph_', '__ph_', 'dmn_chk_', 'seenSurvey_', 'inProgressSurvey_', 'lastSeenSurveyDate', '_postHogToolbarParams']
const isPostHogName = (name: string) => name === GAMES_OPENED_KEY || name === ENGAGED_KEY || PH_PREFIXES.some((p) => name.startsWith(p))
// Round 21: the Google tag's and the Meta Pixel's cookies and stored values (`isAdStorageName` in lib/ads.ts).
const isTrackingName = (name: string) => isPostHogName(name) || isAdStorageName(name)

/** The cookie domains PostHog may have used: this host and each parent ("www.thinkinggames.com", ".thinkinggames.com"). */
function cookieDomains(host: string): string[] {
  const parts = host.split('.')
  const out = ['', host]
  for (let i = 0; i < parts.length - 1; i++) out.push('.' + parts.slice(i).join('.'))
  return out
}

/**
 * Remove every cookie and stored value PostHog keeps in this browser, the games remembered for `second_game_opened` and
 * (round 23) the personas remembered for the engaged events.
 */
export const clearPostHogStorage = (): void => clearStorage(isPostHogName)

/**
 * Remove every cookie and stored value of tracking: PostHog's (above) and (round 21) the Google tag's and the Meta
 * Pixel's. Run when a visitor declines, sends Global Privacy Control, or loads a page with a "declined" choice.
 */
export const clearTrackingStorage = (): void => clearStorage(isTrackingName)

function clearStorage(isTheirs: (name: string) => boolean): void {
  try {
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0].trim()
      if (!name || !isTheirs(name)) continue
      for (const domain of cookieDomains(window.location.hostname))
        document.cookie = `${name}=; Max-Age=0; Path=/${domain ? `; Domain=${domain}` : ''}`
    }
  } catch {
    // Cookies are blocked: there is nothing to remove.
  }
  for (const pick of [() => window.localStorage, () => window.sessionStorage]) {
    try {
      const store = pick()
      const names: string[] = []
      for (let i = 0; i < store.length; i++) names.push(store.key(i) || '')
      names.filter(isTheirs).forEach((n) => store.removeItem(n))
    } catch {
      // Storage is blocked: there is nothing to remove.
    }
  }
}

type PostHog = typeof import('posthog-js').default

/** What PostHog hands `before_send`: the event about to be sent (only the parts used here). */
export type OutgoingEvent = { event: string; properties: Record<string, unknown> }

/**
 * PostHog's `before_send`: the last look at each event before it is sent.
 * - One $pageview per page. Choosing "parent" in the welcome pop-up changes the address from / to /parents without
 *   showing another page, and PostHog would count that as a second view. A page that replaces the address is the same
 *   page (dropped); a move to another page adds to the history and is still counted.
 * - Round 23 (`steps` since round 27): every event from the Parents page (and /) or the Teachers page gets the page's `layout`, page views and
 *   PostHog's own events included (an event that already carries one keeps it). It goes with each event and is never
 *   kept as a super property, so it is absent on other pages. The page is the event's own `$pathname`.
 */
export function beforeSend<E extends OutgoingEvent>(event: E | null): E | null {
  if (!event) return null
  const props = event.properties
  if (event.event === '$pageview' && props?.navigation_type === 'replaceState') return null
  if (props) {
    const path = typeof props.$pathname === 'string' ? props.$pathname : window.location.pathname
    const layout = layoutAt(path)
    if (layout && props.layout === undefined) props.layout = layout
    if (stepsAt(path)) props.steps = true
  }
  return event
}
// PostHog's library, once it has been started on this page. It cannot be unloaded, so a visitor who declines
// after accepting gets it switched off (PH_OFF), and switched on again if they accept once more.
let posthog: PostHog | null = null
let stoppedAt: string | null = null

// Switched off: a visitor who has not opted in counts as opted out, and nothing is kept in the browser.
const PH_OFF = { opt_out_capturing_by_default: true, opt_out_persistence_by_default: true, disable_persistence: true }
const PH_ON = { opt_out_capturing_by_default: false, opt_out_persistence_by_default: false, disable_persistence: false }

function posthogSink(): Sink {
  // Events that arrive while the library is downloading wait here, in order.
  let waiting: ((ph: PostHog) => void)[] | null = []
  const run = (fn: (ph: PostHog) => void) => (waiting ? waiting.push(fn) : fn(posthog!))
  const self: Sink = {
    keep: 'browser',
    capture: (name, props, beacon) => run((ph) => ph.capture(name, props, beacon ? { transport: 'sendBeacon' } : undefined)),
    register: (props) =>
      run((ph) => {
        ph.register(props)
        if (!('persona' in props)) ph.unregister('persona')
      }),
    page: () => {},
  }
  // The only place PostHog's code is asked for. It is its own file, so nothing of it is downloaded before this line runs.
  import('posthog-js').then(
    ({ default: ph }) => {
      // Declined while it was downloading: it is not started.
      if (sink !== self) return
      if (!posthog) {
        ph.init(POSTHOG_KEY, {
          // Round 22: through the site's own address (POSTHOG_RELAY, lib/relay.ts), so blockers that filter PostHog's
          // hosts let it through; middleware.ts passes it on without the site's cookies. Links to PostHog itself (the
          // toolbar) still go to PostHog.
          api_host: POSTHOG_RELAY,
          ui_host: 'https://us.posthog.com',
          defaults: '2026-05-30',
          person_profiles: 'identified_only',
          disable_session_recording: true,
          // Before the first event, so the first $pageview already carries them.
          loaded: (instance) => instance.register(superProps(document.cookie)),
          before_send: beforeSend,
        })
        posthog = ph
      } else {
        // Accepted again after declining on this page.
        ph.set_config(PH_ON)
        ph.register(superProps(document.cookie))
        // PostHog counts pages as the address changes. One it missed while switched off is counted now.
        if (stoppedAt !== null && stoppedAt !== window.location.pathname) ph.capture('$pageview')
      }
      stoppedAt = null
      const queued = waiting || []
      waiting = null
      queued.forEach((fn) => fn(ph))
    },
    () => {
      // The download failed (offline, or blocked by the browser). Tracking stays off on this page.
      if (sink === self) sink = null
    },
  )
  return self
}

/** The review mode: every event is written to the console with what it would carry. Nothing is sent anywhere. */
function consoleSink(): Sink {
  let supers: Sent = superProps(document.cookie)
  // Round 23: with the page's `layout` on the Parents page (and /) and the Teachers page, as PostHog's `before_send` adds it.
  const log = (name: string, props: Sent, note = '') =>
    console.log(`[analytics debug] ${name}${note}`, { ...supers, ...clean({ layout: layoutAt(window.location.pathname), steps: stepsAt(window.location.pathname) }), ...props })
  let lastPath: string | null = null
  const self: Sink = {
    keep: 'page',
    capture: (name, props, beacon) => log(name, props, beacon ? ' (beacon)' : ''),
    register: (props) => void (supers = props),
    page: () => {
      // One per page: a change of the query or the hash is the same page.
      if (window.location.pathname === lastPath) return
      lastPath = window.location.pathname
      log('$pageview', { $pathname: lastPath })
    },
  }
  console.log('[analytics debug] started. Events are written here and nothing is sent to PostHog.')
  return self
}

/**
 * Tracking is allowed (`Consent.capture`): the visitor accepted, or (round 22) the banner does not ask first. PostHog is
 * downloaded and started (or, in the review mode, the console takes its place).
 * Round 21: and the Google tag and the Meta Pixel whose IDs are set in Studio (in the review mode: logged, not loaded).
 */
export function startAnalytics(mode: Exclude<Mode, 'off'>, ads: AdIds = {}): void {
  if (sink) return
  sink = mode === 'live' ? posthogSink() : consoleSink()
  if (mode === 'debug') sink.page()
  startAds(mode, ads)
  onStart.forEach((fn) => fn())
}

/**
 * The visitor declined (or sends Global Privacy Control): capturing stops, the Google tag and the Meta Pixel are told
 * consent is withdrawn, and the cookies and stored values of all three are removed.
 */
export function stopAnalytics(): void {
  const wasOn = sink !== null
  sink = null
  gamesOpenedOnPage = null
  engagedOnPage = []
  if (posthog) {
    if (wasOn) stoppedAt = window.location.pathname
    posthog.set_config(PH_OFF)
  }
  stopAds()
  clearTrackingStorage()
}
