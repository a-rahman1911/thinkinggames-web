// The banner tally (round 22): how often the cookie banner shows by itself and how it is answered, counted with no
// cookie and no identifier, so the answer rate is known instead of guessed.
//
// On only while "Count how the cookie banner is answered" is switched on in Studio, and only on the production domain.
// The browser sends one small request to `POST /api/banner` (app/api/banner/route.ts) for each row below, with
// `credentials: 'omit'`, so no cookie goes with it. It stores nothing in the browser. The server checks the four
// fields against the fixed lists and sends one event to PostHog from the server: the visitor's IP address, user
// agent and cookies are not passed on, and every event has the same fixed `distinct_id`.
//
// | When                                                                      | answer     |
// |---------------------------------------------------------------------------|------------|
// | The banner shows by itself, once per full page load                       | `shown`    |
// | Accept is pressed on a banner that showed by itself                       | `accepted` |
// | Decline is pressed on a banner that showed by itself                      | `declined` |
// | The page loads in a browser that sends Global Privacy Control, once a load | `gpc`      |
//
// Nothing is sent when the banner is opened from "Cookie settings", nor for a visitor who already chose. In the
// review mode (`?analytics=debug`, not on the production domain) the line is written to the console and nothing is sent.
//
// The top half touches nothing in the browser or the network and is unit-tested (lib/banner-tally.test.mts).

import { POSTHOG_KEY, isProductionHost, type Mode } from './analytics.ts'

// ---------------------------------------------------------------------------------------------------
// The fixed lists, and what a request may carry
// ---------------------------------------------------------------------------------------------------

export const TALLY_ANSWERS = ['shown', 'accepted', 'declined', 'gpc'] as const
export const TALLY_DEVICES = ['phone', 'tablet', 'computer'] as const
export const TALLY_PAGES = ['/', '/parents', '/teachers', 'other'] as const
export type TallyAnswer = (typeof TALLY_ANSWERS)[number]
export type TallyDevice = (typeof TALLY_DEVICES)[number]
export type TallyPage = (typeof TALLY_PAGES)[number]

/** One request's body: exactly these four fields, each from its fixed list. */
export type Tally = { answer: TallyAnswer; device: TallyDevice; page: TallyPage; from_ad: boolean }

/** Where the browser sends it. */
export const TALLY_PATH = '/api/banner'
/** A body longer than this (in bytes) is dropped unread. A real one is under 90. */
export const TALLY_MAX_BYTES = 200

/** The address parameters that mean the visit came from an ad. Only whether one is there is sent, never its value. */
export const AD_PARAMS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'utm_source'] as const

/** `phone` up to 640px wide (the site's phone layout), `tablet` 641 to 1024, `computer` wider. */
export const deviceFor = (width: number): TallyDevice => (width <= 640 ? 'phone' : width <= 1024 ? 'tablet' : 'computer')

/** `/`, `/parents` or `/teachers`; any other page is `other`. */
export const pageFor = (pathname: string): TallyPage => (pathname === '/' || pathname === '/parents' || pathname === '/teachers' ? pathname : 'other')

/** Whether the address has `gclid`, `gbraid`, `wbraid`, `fbclid` or `utm_source`. */
export const fromAd = (search: string | null | undefined): boolean => {
  const params = new URLSearchParams(search || '')
  return AD_PARAMS.some((p) => params.has(p))
}

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v)

/**
 * A request body as the server reads it: a JSON object with exactly `answer`, `device`, `page` and `from_ad`, each
 * from its fixed list. Anything else (another field, a missing one, a value off the list, not JSON) is null.
 */
export function parseTally(raw: string): Tally | null {
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return null
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const keys = Object.keys(o).sort().join(',')
  if (keys !== 'answer,device,from_ad,page') return null
  if (!isIn(TALLY_ANSWERS, o.answer) || !isIn(TALLY_DEVICES, o.device) || !isIn(TALLY_PAGES, o.page) || typeof o.from_ad !== 'boolean') return null
  return { answer: o.answer, device: o.device, page: o.page, from_ad: o.from_ad }
}

/** The review mode's console line: `[tally] shown computer /parents from_ad`. */
export const tallyLine = (t: Tally) => `[tally] ${t.answer} ${t.device} ${t.page}${t.from_ad ? ' from_ad' : ''}`

// ---------------------------------------------------------------------------------------------------
// The server side: one event to PostHog's capture API
// ---------------------------------------------------------------------------------------------------

/** PostHog's capture endpoint (US cloud; the single-event API, which takes the project key in the body). */
export const POSTHOG_CAPTURE_URL = 'https://us.i.posthog.com/i/v0/e/'
export const TALLY_EVENT = 'consent_banner'
/** The same for every request: the tally is a count, not a visitor. */
export const TALLY_DISTINCT_ID = 'banner-tally'

/**
 * The event sent to PostHog. Only the four fields, plus `$process_person_profile: false` (no person profile is made)
 * and `$geoip_disable: true` (PostHog adds no location). No IP address, user agent or cookie of the visitor.
 */
export const tallyEvent = (t: Tally) => ({
  api_key: POSTHOG_KEY,
  event: TALLY_EVENT,
  distinct_id: TALLY_DISTINCT_ID,
  properties: { answer: t.answer, device: t.device, page: t.page, from_ad: t.from_ad, $process_person_profile: false, $geoip_disable: true },
})
export type TallyEvent = ReturnType<typeof tallyEvent>

/** The body, read up to `TALLY_MAX_BYTES` and no further. Null when it is longer (or cannot be read). */
async function readSmallBody(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get('content-length'))
  if (declared > TALLY_MAX_BYTES) return null
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > TALLY_MAX_BYTES) {
        await reader.cancel().catch(() => {})
        return null
      }
      chunks.push(value)
    }
  } catch {
    return null
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.byteLength
  }
  return new TextDecoder().decode(all)
}

/** The host the request was made to, without a port. */
const requestHost = (req: Request) => (req.headers.get('host') || new URL(req.url).host).replace(/:\d+$/, '')

/**
 * What `POST /api/banner` does with a request: the event to send, or null when the request is dropped (not the
 * production domain, a body over 200 bytes, or a body that is not exactly the four fields from their lists).
 */
export async function readTally(req: Request): Promise<TallyEvent | null> {
  if (!isProductionHost(requestHost(req))) return null
  const raw = await readSmallBody(req)
  const t = raw === null ? null : parseTally(raw)
  return t ? tallyEvent(t) : null
}

/** Sends the event to PostHog. Gives up after 3 seconds; a failure is dropped silently. */
export async function postToPostHog(event: TallyEvent, fetcher: typeof fetch = fetch): Promise<void> {
  try {
    await fetcher(POSTHOG_CAPTURE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // PostHog could not be reached: this one is not counted.
  }
}

/**
 * The whole answer of `POST /api/banner`: always `204` with no body and no cookie, whatever was sent. A valid request
 * on the production domain is passed to `send` first (PostHog, or a stand-in in the tests).
 */
export async function answerTally(req: Request, send: (event: TallyEvent) => Promise<void> = postToPostHog): Promise<Response> {
  try {
    const event = await readTally(req)
    if (event) await send(event)
  } catch {
    // Dropped.
  }
  return new Response(null, { status: 204 })
}

// ---------------------------------------------------------------------------------------------------
// The browser side. Browser only from here on.
// ---------------------------------------------------------------------------------------------------

// `shown` and `gpc` are sent at most once per full page load. Kept here, in this page's memory only: not in
// sessionStorage or a cookie, so a reload or a new tab counts again.
const sentThisLoad = new Set<TallyAnswer>()

/**
 * Count one answer. `mode` is the consent mode: `live` (the production domain) sends it, `debug` (the review mode)
 * writes the console line, `off` does nothing. `count` is the Studio switch. The caller decides when (components/consent/store.ts).
 */
export function countBanner(answer: TallyAnswer, mode: Mode, count: boolean): void {
  if (!count || mode === 'off') return
  if (answer === 'shown' || answer === 'gpc') {
    if (sentThisLoad.has(answer)) return
    sentThisLoad.add(answer)
  }
  const t: Tally = { answer, device: deviceFor(window.innerWidth), page: pageFor(window.location.pathname), from_ad: fromAd(window.location.search) }
  if (mode === 'debug') return void console.log(tallyLine(t))
  try {
    void fetch(TALLY_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(t),
      credentials: 'omit',
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Not counted.
  }
}
