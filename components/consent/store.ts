'use client'

// Cookie banner (round 14): the visitor's consent, as the banner, the "Cookie settings" link and lib/analytics see it.
// It is worked out once the banner has loaded in the browser (the server knows neither the host nor the cookie),
// so until then, and whenever the feature is switched off, it is "off" and nothing shows.
// Round 22: "Ask with a cookie banner first" can be switched off in Studio (see `consentState`), and the banner's
// answers can be counted (lib/banner-tally.ts): `initConsent` and `choose` are the only places that count.

import { useSyncExternalStore } from 'react'
import type { AdIds } from '@/lib/ad-ids'
import {
  NO_CONSENT,
  bannerSetup,
  clearTrackingStorage,
  consentCookie,
  consentState,
  debugFlag,
  startAnalytics,
  stopAnalytics,
  type BannerSetup,
  type Choice,
  type Consent,
} from '@/lib/analytics'
import { countBanner } from '@/lib/banner-tally'

/** `settings` is true while the banner is open because the visitor pressed "Cookie settings". */
export type ConsentView = { consent: Consent; settings: boolean }

const OFF: ConsentView = { consent: NO_CONSENT, settings: false }
// The review switch (?analytics=debug) is remembered for the tab, so it survives a move to another page.
const DEBUG_KEY = 'tg_analytics_debug'

let view: ConsentView = OFF
let started = false
// The advertising tags' IDs from Studio (round 21), handed to lib/analytics when tracking starts.
let ads: AdIds = {}
// The banner's settings from Studio (round 22): whether it asks first, and whether its answers are counted.
let setup: BannerSetup = bannerSetup(null)
// The "Cookie settings" button that opened the banner, so focus can go back to it.
let opener: HTMLElement | null = null
const listeners = new Set<() => void>()

function set(next: ConsentView) {
  view = next
  listeners.forEach((fn) => fn())
}

/** `debug`, `debug-gpc` or null. Read from the address first, then from this tab's memory. */
function reviewMode(): 'debug' | 'debug-gpc' | null {
  const flag = debugFlag(window.location.search)
  try {
    if (flag === 'off') window.sessionStorage.removeItem(DEBUG_KEY)
    else if (flag) window.sessionStorage.setItem(DEBUG_KEY, flag)
    const kept = window.sessionStorage.getItem(DEBUG_KEY)
    return kept === 'debug' || kept === 'debug-gpc' ? kept : null
  } catch {
    return flag === 'debug' || flag === 'debug-gpc' ? flag : null
  }
}

function read(): Consent {
  const review = reviewMode()
  return consentState({
    enabled: true,
    askFirst: setup.askFirst,
    host: window.location.hostname,
    gpc: (navigator as { globalPrivacyControl?: unknown }).globalPrivacyControl === true || review === 'debug-gpc',
    cookies: document.cookie,
    debug: review !== null,
  })
}

/**
 * Called by the banner when it loads: only then is the feature on. Starts tracking for a visitor who already accepted,
 * or (round 22) for every visitor who has not declined while the banner does not ask first.
 * `adIds`: the advertising tags' IDs from Studio (round 21); empty ones are not loaded.
 * `banner`: the banner's settings from Studio (round 22).
 */
export function initConsent(adIds: AdIds = {}, banner: BannerSetup = bannerSetup(null)) {
  if (started) return
  started = true
  ads = adIds
  setup = banner
  const consent = read()
  set({ consent, settings: false })
  if (consent.mode === 'off') return
  // The tally (round 22), once per page load: the browser sends Global Privacy Control, or the banner shows by itself.
  if (consent.gpc) countBanner('gpc', consent.mode, setup.count)
  if (consent.banner) countBanner('shown', consent.mode, setup.count)
  if (consent.capture) startAnalytics(consent.mode, ads)
  // Declined, or Global Privacy Control: anything PostHog, the Google tag or the Meta Pixel left in this browser
  // earlier (the old site used all three) goes.
  else if (consent.gpc || consent.choice === 'declined') clearTrackingStorage()
}

/**
 * Accept or Decline. Kept for 12 months in the `tg_consent` cookie. Tracking starts or stops at once, without a reload:
 * Decline stops PostHog, the Google tag and the Meta Pixel together and removes what they keep in the browser.
 */
export function choose(choice: Choice) {
  if (view.consent.mode === 'off' || view.consent.gpc) return
  // The first answer to a banner that showed by itself (no choice yet, and it asks first). From "Cookie settings" over
  // a choice, or with asking off, `banner` is false and nothing is counted.
  const firstAnswer = view.consent.banner
  document.cookie = consentCookie(choice)
  const consent = read()
  set({ consent, settings: false })
  if (firstAnswer) countBanner(choice, consent.mode, setup.count)
  if (consent.mode !== 'off' && consent.capture) startAnalytics(consent.mode, ads)
  else stopAnalytics()
}

/** "Cookie settings" in the footer: the banner opens again, showing the current choice. */
export function openSettings(from?: HTMLElement | null) {
  if (view.consent.mode === 'off') return
  opener = from || null
  set({ ...view, settings: true })
}

export function closeSettings() {
  if (view.settings) set({ ...view, settings: false })
}

/** Where focus goes when the banner closes: back to "Cookie settings", or to the welcome pop-up if it is open. */
export function focusAfterClose() {
  const target = opener?.isConnected ? opener : document.querySelector<HTMLElement>('.welcome')
  opener = null
  requestAnimationFrame(() => target?.focus({ preventScroll: true }))
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** The consent view. On the server and during hydration it is "off". */
export const useConsent = (): ConsentView =>
  useSyncExternalStore(
    subscribe,
    () => view,
    () => OFF,
  )
