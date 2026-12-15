// Advertising tags (round 21): the Google tag and the Meta Pixel, behind the same consent as PostHog.
//
// Only lib/analytics.ts imports this file. Components keep calling `track()`; nothing else in the site knows about
// Google or Meta. lib/analytics.ts starts these tags in `startAnalytics` (a visitor who accepted, on the production
// domain, with no Global Privacy Control), stops them in `stopAnalytics`, hands them each event, and tells them
// when a page is shown. Before any of that, nothing here runs: no script, no request, no cookie.
// They send on a game opened (`card_clicked`) and (round 23) the two "engaged" events; every other event stays in PostHog.
//
// The top half touches nothing in the browser and is unit-tested (lib/ads.test.mts).

import { TEST_AD_IDS, type AdIds } from './ad-ids.ts'

// ---------------------------------------------------------------------------------------------------
// What is sent
// ---------------------------------------------------------------------------------------------------

export type Platform = 'google' | 'meta'
/** One call, with its arguments exactly as they are passed to `gtag(…)` (google) or `fbq(…)` (meta). */
export type AdCall = { platform: Platform; args: unknown[] }

type Value = string | number | boolean
type Props = Record<string, Value | null | undefined>

/** A property with no value is left out, not sent empty (as `clean` in lib/analytics.ts). */
function present(props: Props): Record<string, Value> {
  const out: Record<string, Value> = {}
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && !(typeof v === 'string' && !v.trim())) out[k] = v
  return out
}

/** The names the owner builds campaigns on. Exactly these. */
export const GAME_OPENED = {
  parent: { meta: 'GameOpenedParent', google: 'game_opened_parent', conversion: 'googleParentConversion' },
  teacher: { meta: 'GameOpenedTeacher', google: 'game_opened_teacher', conversion: 'googleTeacherConversion' },
} as const

/**
 * A game was opened (`card_clicked`, with the properties it was sent to PostHog with): the calls to Google and Meta.
 * The persona is the page's audience, as `card_clicked` carries it. Every call carries `content_name` (the game),
 * `content_category` (the site name, "PBS KIDS") and `persona`; no value or currency.
 *
 * Meta: `ViewContent` (standard; what the old site sent), then `GameOpenedParent` / `GameOpenedTeacher` (custom).
 * Google: `game_opened_parent` / `game_opened_teacher`, then the Google Ads conversion when its "send to" value is set.
 * A platform whose tag ID is empty gets nothing; with no persona nothing is sent.
 */
export function gameOpenedCalls(card: Props, ids: AdIds): AdCall[] {
  const persona = card.persona
  if (persona !== 'parent' && persona !== 'teacher') return []
  const names = GAME_OPENED[persona]
  const props = present({ content_name: card.game, content_category: card.program, persona })
  const calls: AdCall[] = []
  if (ids.metaPixelId) {
    calls.push({ platform: 'meta', args: ['track', 'ViewContent', props] })
    calls.push({ platform: 'meta', args: ['trackCustom', names.meta, props] })
  }
  if (ids.googleTagId) {
    calls.push({ platform: 'google', args: ['event', names.google, props] })
    const sendTo = ids[names.conversion]
    if (sendTo) calls.push({ platform: 'google', args: ['event', 'conversion', { send_to: sendTo, ...props }] })
  }
  return calls
}

/**
 * Round 23: a visitor engaged, once per persona per visit (lib/analytics.ts decides when). `posthog` is the site event,
 * the others are the names the owner builds on, exactly these. `conversion` is the Studio field of its Google Ads
 * conversion.
 */
export const ENGAGED = {
  parent: { posthog: 'parent_engaged', meta: 'EngagedParent', google: 'engaged_parent', conversion: 'googleParentEngaged' },
  teacher: { posthog: 'teacher_engaged', meta: 'EngagedTeacher', google: 'engaged_teacher', conversion: 'googleTeacherEngaged' },
} as const

/**
 * An engaged event (`parent_engaged` or `teacher_engaged`, with the properties it was sent to PostHog with): the calls
 * to Google and Meta. Each carries exactly `action`, `persona`, `layout` and `content_name`, as PostHog has them.
 *
 * Meta: `EngagedParent` / `EngagedTeacher` (custom). Google: `engaged_parent` / `engaged_teacher`, then the Google Ads
 * conversion when its "send to" value is set in Studio. A platform whose tag ID is empty gets nothing.
 */
export function engagedCalls(persona: keyof typeof ENGAGED, event: Props, ids: AdIds): AdCall[] {
  const names = ENGAGED[persona]
  const props = present({ action: event.action, persona, layout: event.layout, content_name: event.content_name })
  const calls: AdCall[] = []
  if (ids.metaPixelId) calls.push({ platform: 'meta', args: ['trackCustom', names.meta, props] })
  if (ids.googleTagId) {
    calls.push({ platform: 'google', args: ['event', names.google, props] })
    const sendTo = ids[names.conversion]
    if (sendTo) calls.push({ platform: 'google', args: ['event', 'conversion', { send_to: sendTo, ...props }] })
  }
  return calls
}

/**
 * From one site event to the calls it makes. A game opened (`card_clicked`) and (round 23) the two engaged events are
 * sent to Google and Meta; everything else stays in PostHog.
 */
export function adCalls(name: string, props: Props, ids: AdIds): AdCall[] {
  if (name === 'card_clicked') return gameOpenedCalls(props, ids)
  if (name === ENGAGED.parent.posthog) return engagedCalls('parent', props, ids)
  if (name === ENGAGED.teacher.posthog) return engagedCalls('teacher', props, ids)
  return []
}

const CONSENT_KEYS = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'] as const
const consentAll = (v: 'granted' | 'denied') => Object.fromEntries(CONSENT_KEYS.map((k) => [k, v])) as Record<(typeof CONSENT_KEYS)[number], typeof v>
export const GOOGLE_GRANTED = consentAll('granted')
export const GOOGLE_DENIED = consentAll('denied')

/** The Google tag's file. A GTM-… ID is loaded as Google Ads gave it (gtm.js); GT-, AW- and G- IDs with gtag.js. */
export const googleScript = (id: string) =>
  `https://www.googletagmanager.com/${id.startsWith('GTM-') ? 'gtm.js' : 'gtag/js'}?id=${encodeURIComponent(id)}`

/**
 * The Google tag's first calls, before its file is fetched. Consent is granted first: the tag only ever loads for a
 * visitor who accepted. Then `js` (it counts the page it starts on). A GTM-… ID needs nothing more; the others are
 * configured with `config`, as their standard snippet does.
 */
export const googleStartCalls = (id: string, now: Date): unknown[][] => [
  ['consent', 'default', GOOGLE_GRANTED],
  ['js', now],
  ...(id.startsWith('GTM-') ? [] : [['config', id]]),
]

export const META_SCRIPT = 'https://connect.facebook.net/en_US/fbevents.js'

/**
 * The Pixel's first calls. `autoConfig` off before `init`: the Pixel's settings in Meta turn on automatic button-click
 * events and page metadata, and they would send what the site does not mean to send. `init` gets the ID alone: no
 * advanced matching (the site has no email or phone to send). Then the page it starts on.
 */
export const metaStartCalls = (id: string): unknown[][] => [
  ['set', 'autoConfig', false, id],
  ['init', id],
  ['track', 'PageView'],
]

/**
 * Whether a change of address is another page, for the page views sent on a move without a reload. A change of the
 * query or the hash is the same page. `/` shows the Parents page: when "I'm a parent" in the welcome pop-up changes the
 * address from `/` to `/parents`, it is the same page (as PostHog counts it, round 14).
 */
export function isNewPage(prev: string | null, next: string): boolean {
  if (prev === null) return true
  if (prev === next) return false
  return !(prev === '/' && next === '/parents')
}

/**
 * The cookies and stored values the Google tag and the Meta Pixel keep in this browser, removed when a visitor declines
 * (with Global Privacy Control, and on a page load with a "declined" choice, as PostHog's are).
 * Cookies: `_gcl_…` and `_ga…` (Google), `_fbp`, `_fbc` and `_fbleid` (Meta). Stored values (localStorage), as the two
 * scripts were seen to write them in round 21: `_gcl_ls` (Google), `lastExternalReferrer`, `lastExternalReferrerTime`
 * and `multiFbc` (Meta).
 */
const META_NAMES = new Set(['_fbp', '_fbc', '_fbleid', 'lastExternalReferrer', 'lastExternalReferrerTime', 'multiFbc'])
export const isAdStorageName = (name: string) => META_NAMES.has(name) || name.startsWith('_gcl_') || name.startsWith('_ga')

// ---------------------------------------------------------------------------------------------------
// The tags in the browser. Browser only from here on.
// ---------------------------------------------------------------------------------------------------

type Gtag = (...args: unknown[]) => void
type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue: unknown[]
  push: unknown
  loaded: boolean
  version: string
  disablePushState?: boolean
  allowDuplicatePageViews?: boolean
}
type AdWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag; fbq?: Fbq; _fbq?: Fbq }
const w = () => window as AdWindow

type Lib = {
  /** Its file has been asked for (once per page). */
  requested: boolean
  /** Its file has run. */
  ready: boolean
  /** Its first calls have been handed over (and not taken back before its file ran). */
  begun: boolean
}

/** Null until the visitor accepts on this page. */
let state: { mode: 'live' | 'debug'; ids: AdIds; lastPath: string; google: Lib; meta: Lib } | null = null
let on = false

const newLib = (): Lib => ({ requested: false, ready: false, begun: false })

function loadScript(src: string, lib: Lib): void {
  if (lib.requested) return
  lib.requested = true
  const s = document.createElement('script')
  s.async = true
  s.src = src
  s.onload = () => void (lib.ready = true)
  document.head.appendChild(s)
}

function gtag(...args: unknown[]): void {
  if (state?.mode === 'debug') return void console.log('[google]', ...args)
  const win = w()
  win.dataLayer = win.dataLayer || []
  // Google reads the `arguments` object itself, as in its snippet: `function gtag(){dataLayer.push(arguments);}`.
  win.gtag =
    win.gtag ||
    function () {
      win.dataLayer!.push(arguments)
    }
  win.gtag(...args)
}

/** Meta's standard base code, written out: a stand-in `fbq` that queues calls until fbevents.js has loaded. */
function fbqStub(): Fbq {
  const win = w()
  if (win.fbq) return win.fbq
  const n = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args)
    else n.queue.push(args)
  } as Fbq
  n.push = n
  n.loaded = true
  n.version = '2.0'
  n.queue = []
  // The Pixel would count a page view by itself on every change of address, including the pop-up's `/` → `/parents`
  // and a change of the query: off. The site counts each page once (`pageShown`). A second PageView on the same
  // page load (a move without a reload) is then let through.
  n.disablePushState = true
  n.allowDuplicatePageViews = true
  win.fbq = n
  if (!win._fbq) win._fbq = n
  return n
}

function fbq(...args: unknown[]): void {
  if (state?.mode === 'debug') return void console.log('[meta]', ...args)
  fbqStub()(...args)
}

function send(call: AdCall): void {
  if (call.platform === 'google') gtag(...call.args)
  else fbq(...call.args)
}

function beginGoogle(id: string): void {
  const s = state!
  googleStartCalls(id, new Date()).forEach((args) => gtag(...args))
  s.google.begun = true
  if (s.mode === 'debug') console.log(`[google] (review mode: ${googleScript(id)} is not loaded)`)
  else loadScript(googleScript(id), s.google)
}

function beginMeta(id: string): void {
  const s = state!
  if (s.mode === 'debug') console.log('[meta] fbq.disablePushState = true; fbq.allowDuplicatePageViews = true')
  metaStartCalls(id).forEach((args) => fbq(...args))
  s.meta.begun = true
  if (s.mode === 'debug') console.log(`[meta] (review mode: ${META_SCRIPT} is not loaded)`)
  else loadScript(META_SCRIPT, s.meta)
}

/**
 * The visitor accepted (or accepted again). The first time on a page: each tag whose ID is set is started and counts
 * this page. Again after declining on the same page: consent is granted again (no second download), and the page is
 * counted if it is not the one it was switched off on. In the review mode the test IDs are used and nothing is loaded.
 */
export function startAds(mode: 'live' | 'debug', ids: AdIds): void {
  if (on) return
  if (!state) {
    const use = mode === 'debug' ? TEST_AD_IDS : ids
    if (!use.googleTagId && !use.metaPixelId) return
    state = { mode, ids: use, lastPath: window.location.pathname, google: newLib(), meta: newLib() }
    if (mode === 'debug') state.google.ready = state.meta.ready = true
    on = true
    if (use.googleTagId) beginGoogle(use.googleTagId)
    if (use.metaPixelId) beginMeta(use.metaPixelId)
    return
  }
  on = true
  const { ids: use, google, meta } = state
  // A tag taken back before its file ran starts afresh (and counts this page); one that was running is switched on again.
  const fresh = { google: !!use.googleTagId && !google.begun, meta: !!use.metaPixelId && !meta.begun }
  if (fresh.google) beginGoogle(use.googleTagId!)
  else if (use.googleTagId) gtag('consent', 'update', GOOGLE_GRANTED)
  if (fresh.meta) beginMeta(use.metaPixelId!)
  else if (use.metaPixelId) fbq('consent', 'grant')
  // A page shown while switched off is counted now, by the tags that were already running.
  if (isNewPage(state.lastPath, window.location.pathname)) countPage({ google: !fresh.google, meta: !fresh.meta })
  state.lastPath = window.location.pathname
}

/**
 * The visitor declined after accepting: each tag is told consent is withdrawn and nothing more is sent. A tag whose
 * file has not run yet gets its queued calls taken back instead, so it never starts. (The cookies are removed by
 * lib/analytics.ts, with PostHog's.)
 */
export function stopAds(): void {
  if (!on || !state) return
  on = false
  const { google, meta, ids } = state
  if (ids.googleTagId) {
    if (google.ready) gtag('consent', 'update', GOOGLE_DENIED)
    else {
      w().dataLayer?.splice(0)
      google.begun = false
    }
  }
  if (ids.metaPixelId) {
    if (meta.ready) fbq('consent', 'revoke')
    else {
      const stub = w().fbq
      if (stub) stub.queue.splice(0)
      meta.begun = false
    }
  }
}

function countPage(which: { google: boolean; meta: boolean }): void {
  const s = state!
  if (which.google && s.ids.googleTagId) gtag('event', 'page_view', { page_location: window.location.href })
  if (which.meta && s.ids.metaPixelId) fbq('track', 'PageView')
}

/**
 * A page was shown (lib/analytics.ts `pageShown`: the first load, or a move between pages without a reload). Each tag
 * counts it once. The page they started on is counted by their first calls, so this only counts the moves.
 */
export function adsPageShown(): void {
  if (!on || !state) return
  const path = window.location.pathname
  if (isNewPage(state.lastPath, path)) countPage({ google: true, meta: true })
  state.lastPath = path
}

/** A site event. Only a game opened (`card_clicked`) and (round 23) the engaged events are sent on (see `adCalls`). */
export function adsTrack(name: string, props: Props): void {
  if (!on || !state) return
  adCalls(name, props, state.ids).forEach(send)
}
