// The PostHog relay (round 22): where lib/relay.ts sends each path, the headers it passes on (never the site's
// cookies), the middleware matcher that runs it, and the trailing-slash redirect kept off it. The real requests were
// checked against a production build (docs/screenshots/round22/evidence.md).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import nextConfig from '../next.config.mjs'
import { POSTHOG_API_HOST, POSTHOG_ASSET_HOST, POSTHOG_RELAY, isRelayPath, relayHeaders, relayTarget } from './relay.ts'

const require = createRequire(import.meta.url)
// Next.js's own copy of path-to-regexp, which it matches redirect `source` patterns with.
const { pathToRegexp } = require('next/dist/compiled/path-to-regexp') as { pathToRegexp: (p: string, keys?: unknown[], o?: object) => RegExp }
// And the function it turns middleware matchers into regular expressions with.
const { getMiddlewareMatchers } = require('next/dist/build/analysis/get-page-static-info') as {
  getMiddlewareMatchers: (m: string[], c: object) => { regexp: string }[]
}

type Rule = { source: string; destination: string; permanent?: boolean }
const redirects = (await nextConfig.redirects!()) as Rule[]
const matches = (rule: Rule, path: string) => pathToRegexp(rule.source, [], {}).test(path)

const RELAY_PATHS = ['/relay/e/', '/relay/flags/', '/relay/i/v0/e/', '/relay/static/1.450.0/surveys.js', '/relay/array/phc_x/config.js', '/relay/api/surveys/']

test('the relay path: /relay and below, nothing else', () => {
  assert.equal(POSTHOG_RELAY, '/relay')
  for (const p of ['/relay', '/relay/', ...RELAY_PATHS]) assert.equal(isRelayPath(p), true, p)
  for (const p of ['/', '/relayx', '/relayx/e/', '/relay-things', '/teachers', '/api/banner', '/x/relay/e/']) assert.equal(isRelayPath(p), false, p)
})

test('relayTarget: SDK files and the remote config from the asset host, the rest from the main host, path and query kept', () => {
  const at = (path: string, search?: string) => relayTarget(path, search)?.toString()
  assert.equal(at('/relay/static/1.450.0/surveys.js'), `https://${POSTHOG_ASSET_HOST}/static/1.450.0/surveys.js`)
  assert.equal(at('/relay/array/phc_x/config.js'), `https://${POSTHOG_ASSET_HOST}/array/phc_x/config.js`)
  // The trailing slash PostHog's own addresses end in is kept.
  assert.equal(at('/relay/e/', '?ip=0&ver=1.450.0'), `https://${POSTHOG_API_HOST}/e/?ip=0&ver=1.450.0`)
  assert.equal(at('/relay/flags/', '?v=2'), `https://${POSTHOG_API_HOST}/flags/?v=2`)
  assert.equal(at('/relay/i/v0/e/'), `https://${POSTHOG_API_HOST}/i/v0/e/`)
  assert.equal(at('/relay/api/surveys/', '?token=phc_x'), `https://${POSTHOG_API_HOST}/api/surveys/?token=phc_x`)
  assert.equal(at('/relay'), `https://${POSTHOG_API_HOST}/`)
  // "static" or "array" further down the path is not the asset host's.
  assert.equal(at('/relay/e/static/x'), `https://${POSTHOG_API_HOST}/e/static/x`)
  for (const p of ['/', '/teachers', '/relayx/e/']) assert.equal(relayTarget(p, '?a=1'), null, p)
})

test('relayHeaders: everything the browser sent except its cookies, with PostHog as the host', () => {
  const incoming = new Headers({
    host: 'thinkinggames.com',
    cookie: 'tg_consent=accepted; tg_audience=parent; _ga=GA1.1.1; _fbp=fb.1.1; ph_phc_x_posthog=%7B%7D',
    'content-type': 'text/plain',
    'content-encoding': 'gzip',
    'user-agent': 'Mozilla/5.0 test',
    'accept-language': 'en',
    'x-forwarded-for': '203.0.113.7',
    authorization: 'Bearer phc_x',
  })
  const out = relayHeaders(incoming, POSTHOG_API_HOST)
  assert.equal(out.has('cookie'), false)
  assert.equal(out.get('host'), POSTHOG_API_HOST)
  for (const key of ['content-type', 'content-encoding', 'user-agent', 'accept-language', 'x-forwarded-for', 'authorization']) assert.equal(out.get(key), incoming.get(key), key)
  // The browser's own headers are left as they were.
  assert.equal(incoming.get('host'), 'thinkinggames.com')
  assert.ok(incoming.get('cookie'))
  // Any spelling of the name (Headers ignores case).
  assert.equal(relayHeaders(new Headers({ Cookie: 'a=1' }), POSTHOG_ASSET_HOST).has('cookie'), false)
})

test('middleware.ts runs on / and on the relay, as Next.js reads its matcher', () => {
  const source = readFileSync(new URL('../middleware.ts', import.meta.url), 'utf8')
  const literal = source.match(/export const config = \{ matcher: (\[[^\]]*\]) \}/)
  assert.ok(literal, 'the matcher is written as a plain list')
  const matcher = JSON.parse(literal![1].replace(/'/g, '"')) as string[]
  assert.deepEqual(matcher, ['/', `${POSTHOG_RELAY}/:path*`])
  const regexps = getMiddlewareMatchers(matcher, {}).map((m) => new RegExp(m.regexp))
  const runs = (p: string) => regexps.some((r) => r.test(p))
  for (const p of ['/', '/relay', '/relay/', ...RELAY_PATHS]) assert.equal(runs(p), true, p)
  for (const p of ['/teachers', '/parents', '/relayx', '/relayx/e/', '/api/banner']) assert.equal(runs(p), false, p)
  // And it hands relay paths to lib/relay.ts with the cookie-free headers.
  assert.match(source, /NextResponse\.rewrite\(target, \{ request: \{ headers: relayHeaders\(request\.headers, target\.host\) \} \}\)/)
})

test('next.config.mjs has no rewrites: the relay goes through middleware.ts only, so nothing passes cookies around it', () => {
  assert.equal((nextConfig as { rewrites?: unknown }).rewrites, undefined)
})

test('the trailing-slash redirect still applies everywhere but the relay', () => {
  const slash = redirects.at(-1)!
  assert.equal(slash.permanent, true)
  for (const p of ['/teachers/', '/parents/', '/ideas/some-article/', '/a/b/', '/relayx/', '/relay-things/']) assert.equal(matches(slash, p), true, p)
  for (const p of ['/relay/', ...RELAY_PATHS, '/relay/static/x/']) assert.equal(matches(slash, p), false, p)
  // No other redirect touches the relay either.
  for (const r of redirects) for (const p of ['/relay/e/', '/relay/flags/', '/relay/static/x.js']) assert.equal(matches(r, p), false, `${r.source} ${p}`)
})
