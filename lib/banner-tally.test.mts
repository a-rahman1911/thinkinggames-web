// The banner tally (round 22): the fixed lists, the request body, `POST /api/banner` (answerTally, which the route
// is), and the browser side in a stand-in browser.
//
// `node --test` runs each test file in its own process, so the stand-in browser does not reach the other test files.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { POSTHOG_KEY } from './analytics.ts'
import {
  AD_PARAMS,
  POSTHOG_CAPTURE_URL,
  TALLY_MAX_BYTES,
  answerTally,
  deviceFor,
  fromAd,
  pageFor,
  parseTally,
  postToPostHog,
  readTally,
  tallyEvent,
  tallyLine,
  type Tally,
  type TallyEvent,
} from './banner-tally.ts'

const VALID: Tally = { answer: 'shown', device: 'computer', page: '/parents', from_ad: true }

// ---- The fixed lists ----

test('deviceFor: phone up to 640px, tablet 641 to 1024, computer wider', () => {
  for (const w of [320, 390, 640]) assert.equal(deviceFor(w), 'phone', String(w))
  for (const w of [641, 768, 1024]) assert.equal(deviceFor(w), 'tablet', String(w))
  for (const w of [1025, 1280, 1440, 2560]) assert.equal(deviceFor(w), 'computer', String(w))
})

test('pageFor: the three main pages by name, everything else "other"', () => {
  assert.equal(pageFor('/'), '/')
  assert.equal(pageFor('/parents'), '/parents')
  assert.equal(pageFor('/teachers'), '/teachers')
  for (const p of ['/privacy', '/ideas', '/ideas/some-article', '/parents/x', '/Teachers', '/nope']) assert.equal(pageFor(p), 'other', p)
})

test('fromAd: true when the address has one of the ad parameters; their values are not used', () => {
  for (const p of AD_PARAMS) {
    assert.equal(fromAd(`?${p}=abc`), true, p)
    assert.equal(fromAd(`?x=1&${p}=`), true, `${p} empty`)
  }
  for (const s of ['', '?', '?utm_medium=cpc', '?list=abc', '?analytics=debug', '?gclidx=1', null, undefined]) assert.equal(fromAd(s), false, String(s))
})

test('tallyLine: the review mode\'s console line', () => {
  assert.equal(tallyLine(VALID), '[tally] shown computer /parents from_ad')
  assert.equal(tallyLine({ answer: 'declined', device: 'phone', page: 'other', from_ad: false }), '[tally] declined phone other')
})

// ---- The body ----

test('parseTally: exactly the four fields, each from its list', () => {
  assert.deepEqual(parseTally(JSON.stringify(VALID)), VALID)
  for (const answer of ['shown', 'accepted', 'declined', 'gpc'] as const)
    for (const device of ['phone', 'tablet', 'computer'] as const)
      for (const page of ['/', '/parents', '/teachers', 'other'] as const)
        for (const from_ad of [true, false]) assert.deepEqual(parseTally(JSON.stringify({ answer, device, page, from_ad })), { answer, device, page, from_ad })
})

/** Every way a body can be wrong, one field at a time. */
const INVALID: [string, unknown][] = [
  ['answer off the list', { ...VALID, answer: 'ignored' }],
  ['answer in capitals', { ...VALID, answer: 'Shown' }],
  ['answer missing', { device: 'computer', page: '/parents', from_ad: true }],
  ['device off the list', { ...VALID, device: 'desktop' }],
  ['device a number', { ...VALID, device: 1440 }],
  ['device missing', { answer: 'shown', page: '/parents', from_ad: true }],
  ['page off the list', { ...VALID, page: '/privacy' }],
  ['page a full address', { ...VALID, page: 'https://thinkinggames.com/parents' }],
  ['page missing', { answer: 'shown', device: 'computer', from_ad: true }],
  ['from_ad a string', { ...VALID, from_ad: 'true' }],
  ['from_ad a number', { ...VALID, from_ad: 1 }],
  ['from_ad missing', { answer: 'shown', device: 'computer', page: '/parents' }],
  ['an extra field', { ...VALID, gclid: 'abc' }],
  ['an identifier', { ...VALID, distinct_id: 'someone' }],
  ['an array', [VALID]],
  ['null', null],
  ['a string', 'shown'],
]

test('parseTally: anything else is null', () => {
  for (const [why, body] of INVALID) assert.equal(parseTally(JSON.stringify(body)), null, why)
  for (const raw of ['', 'not json', '{', 'answer=shown&device=computer']) assert.equal(parseTally(raw), null, raw)
})

test('tallyEvent: the PostHog event, with the fixed distinct_id and nothing about the visitor', () => {
  assert.deepEqual(tallyEvent(VALID), {
    api_key: POSTHOG_KEY,
    event: 'consent_banner',
    distinct_id: 'banner-tally',
    properties: { answer: 'shown', device: 'computer', page: '/parents', from_ad: true, $process_person_profile: false, $geoip_disable: true },
  })
})

// ---- POST /api/banner ----

const post = (body: string, host = 'thinkinggames.com', headers: Record<string, string> = {}) =>
  new Request(`https://${host}/api/banner`, { method: 'POST', headers: { host, 'content-type': 'application/json', ...headers }, body })

/** The route, with PostHog replaced by a list of what would be sent. */
async function route(req: Request) {
  const sent: TallyEvent[] = []
  const res = await answerTally(req, async (e) => void sent.push(e))
  return { res, sent }
}

async function assertEmpty204(res: Response) {
  assert.equal(res.status, 204)
  assert.equal(await res.text(), '')
  assert.equal(res.headers.get('set-cookie'), null)
}

test('route: a valid body on the production domain is sent to PostHog once, and answered 204 with no body or cookie', async () => {
  for (const host of ['thinkinggames.com', 'www.thinkinggames.com', 'thinkinggames.com:443']) {
    const { res, sent } = await route(post(JSON.stringify(VALID), host))
    await assertEmpty204(res)
    assert.deepEqual(sent, [tallyEvent(VALID)], host)
  }
})

test('route: nothing of the request but the four fields reaches PostHog (no IP address, user agent or cookie)', async () => {
  const req = post(JSON.stringify(VALID), 'thinkinggames.com', {
    cookie: 'tg_consent=accepted; tg_audience=parents',
    'user-agent': 'Mozilla/5.0 (Test)',
    'x-forwarded-for': '203.0.113.7',
    'x-real-ip': '203.0.113.7',
  })
  const { sent } = await route(req)
  assert.equal(sent.length, 1)
  const text = JSON.stringify(sent[0])
  for (const leak of ['203.0.113.7', 'Mozilla', 'tg_consent', 'tg_audience']) assert.equal(text.includes(leak), false, leak)
})

test('route: each invalid field is dropped, with the same 204', async () => {
  for (const [why, body] of INVALID) {
    const { res, sent } = await route(post(JSON.stringify(body)))
    await assertEmpty204(res)
    assert.equal(sent.length, 0, why)
  }
  for (const raw of ['', 'not json']) {
    const { res, sent } = await route(post(raw))
    await assertEmpty204(res)
    assert.equal(sent.length, 0, raw)
  }
})

test('route: a body over 200 bytes is dropped, whether its length is declared or not', async () => {
  // Valid JSON with the four fields, padded with spaces past the limit.
  const padded = JSON.stringify(VALID) + ' '.repeat(TALLY_MAX_BYTES)
  assert.ok(new TextEncoder().encode(padded).length > TALLY_MAX_BYTES)
  assert.deepEqual(parseTally(padded), VALID, 'it would be valid but for its size')
  {
    const { res, sent } = await route(post(padded))
    await assertEmpty204(res)
    assert.equal(sent.length, 0, 'declared length')
  }
  {
    // Sent as a stream, with no length given: read up to the limit and no further.
    const bytes = new TextEncoder().encode(padded)
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < bytes.length; i += 50) c.enqueue(bytes.slice(i, i + 50))
        c.close()
      },
    })
    const req = new Request('https://thinkinggames.com/api/banner', { method: 'POST', headers: { host: 'thinkinggames.com' }, body: stream, duplex: 'half' } as RequestInit)
    assert.equal(req.headers.get('content-length'), null)
    const { res, sent } = await route(req)
    await assertEmpty204(res)
    assert.equal(sent.length, 0, 'streamed')
  }
  // Exactly at the limit is still read.
  const atLimit = JSON.stringify(VALID).padEnd(TALLY_MAX_BYTES, ' ')
  assert.equal((await route(post(atLimit))).sent.length, 1)
})

test('route: on any host but the production domain nothing is sent', async () => {
  for (const host of ['thinkinggames-web.vercel.app', 'thinkinggames-web-git-x.vercel.app', 'localhost:3000', '127.0.0.1', 'staging.thinkinggames.com', 'thinkinggames.com.evil.example']) {
    const { res, sent } = await route(post(JSON.stringify(VALID), host))
    await assertEmpty204(res)
    assert.equal(sent.length, 0, host)
  }
  assert.equal(await readTally(post(JSON.stringify(VALID), 'localhost:3000')), null)
})

test('route: PostHog out of reach is dropped silently, still 204', async () => {
  const res = await answerTally(post(JSON.stringify(VALID)), async () => {
    throw new Error('offline')
  })
  await assertEmpty204(res)
})

test('postToPostHog: one POST of the event to the capture endpoint; a failure does not throw', async () => {
  const calls: [string, RequestInit][] = []
  const ok = (async (url: string, init: RequestInit) => {
    calls.push([url, init])
    return new Response('{"status":1}')
  }) as unknown as typeof fetch
  await postToPostHog(tallyEvent(VALID), ok)
  assert.equal(calls.length, 1)
  const [url, init] = calls[0]
  assert.equal(url, POSTHOG_CAPTURE_URL)
  assert.equal(POSTHOG_CAPTURE_URL, 'https://us.i.posthog.com/i/v0/e/')
  assert.equal(init.method, 'POST')
  assert.deepEqual(JSON.parse(String(init.body)), tallyEvent(VALID))
  // Only the content type: no forwarded address, agent or cookie.
  assert.deepEqual(init.headers, { 'Content-Type': 'application/json' })
  const failing = (async () => {
    throw new TypeError('fetch failed')
  }) as unknown as typeof fetch
  await assert.doesNotReject(postToPostHog(tallyEvent(VALID), failing))
})

// ---- The browser side, in a stand-in browser ----

type Sent = { url: string; init: RequestInit }
const requests: Sent[] = []
const lines: string[] = []
const win = {
  innerWidth: 1440,
  location: { pathname: '/parents', search: '?gclid=abc&utm_source=google' },
}
Object.assign(globalThis, { window: win })
globalThis.fetch = (async (url: string, init: RequestInit) => {
  requests.push({ url, init })
  return new Response(null, { status: 204 })
}) as unknown as typeof fetch
const realLog = console.log
console.log = (...args: unknown[]) => void lines.push(args.join(' '))

let load = 0
/** A new full page load: the module afresh, so its memory of what was sent is empty. */
const freshLoad = () => import(`./banner-tally.ts?load=${++load}`) as Promise<typeof import('./banner-tally.ts')>
const reset = () => {
  requests.length = 0
  lines.length = 0
}

test('countBanner: in the review mode, one console line each and nothing sent', async () => {
  reset()
  const { countBanner } = await freshLoad()
  countBanner('shown', 'debug', true)
  countBanner('accepted', 'debug', true)
  assert.deepEqual(lines, ['[tally] shown computer /parents from_ad', '[tally] accepted computer /parents from_ad'])
  assert.equal(requests.length, 0)
})

test('countBanner: on the production domain, one POST to /api/banner, with no cookie, kept alive', async () => {
  reset()
  const { countBanner } = await freshLoad()
  win.innerWidth = 390
  win.location = { pathname: '/', search: '' }
  countBanner('declined', 'live', true)
  assert.equal(requests.length, 1)
  const [{ url, init }] = requests
  assert.equal(url, '/api/banner')
  assert.equal(init.method, 'POST')
  assert.equal(init.credentials, 'omit')
  assert.equal(init.keepalive, true)
  assert.deepEqual(JSON.parse(String(init.body)), { answer: 'declined', device: 'phone', page: '/', from_ad: false })
  assert.ok(new TextEncoder().encode(String(init.body)).length <= TALLY_MAX_BYTES)
  assert.equal(lines.length, 0)
  win.innerWidth = 1440
  win.location = { pathname: '/parents', search: '?gclid=abc&utm_source=google' }
})

test('countBanner: "shown" and "gpc" at most once per page load; a new load counts again', async () => {
  reset()
  const first = await freshLoad()
  for (let i = 0; i < 3; i++) {
    first.countBanner('shown', 'debug', true)
    first.countBanner('gpc', 'debug', true)
  }
  assert.deepEqual(lines, ['[tally] shown computer /parents from_ad', '[tally] gpc computer /parents from_ad'])
  const second = await freshLoad()
  second.countBanner('shown', 'debug', true)
  assert.equal(lines.length, 3)
})

test('countBanner: nothing with the Studio switch off, or where the banner does not run', async () => {
  reset()
  const { countBanner } = await freshLoad()
  for (const answer of ['shown', 'accepted', 'declined', 'gpc'] as const) {
    countBanner(answer, 'live', false)
    countBanner(answer, 'debug', false)
    countBanner(answer, 'off', true)
  }
  assert.equal(requests.length, 0)
  assert.equal(lines.length, 0)
})

test('the stand-in console is put back', () => {
  console.log = realLog
})
