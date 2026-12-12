// The PostHog relay (round 22): the rewrites in next.config.mjs, the trailing-slash redirect kept off them, and the
// relay path that lib/analytics.ts starts PostHog with. The real requests were checked against a production build
// (docs/screenshots/round22/evidence.md).

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import nextConfig from '../next.config.mjs'
import { POSTHOG_RELAY } from './analytics.ts'

const require = createRequire(import.meta.url)
// Next.js's own copy of path-to-regexp, which it matches `source` patterns with.
const { pathToRegexp } = require('next/dist/compiled/path-to-regexp') as { pathToRegexp: (p: string, keys?: unknown[], o?: object) => RegExp }

type Rule = { source: string; destination: string; permanent?: boolean }
const redirects = (await nextConfig.redirects!()) as Rule[]
const rewrites = (await nextConfig.rewrites!()) as Rule[]
const matches = (rule: Rule, path: string) => pathToRegexp(rule.source, [], {}).test(path)

test('the relay path in next.config.mjs is the one PostHog is started with', () => {
  assert.equal(POSTHOG_RELAY, '/relay')
  assert.ok(rewrites.length >= 3)
  for (const r of rewrites) assert.ok(r.source.startsWith(`${POSTHOG_RELAY}/`), r.source)
})

test('rewrites: assets and remote config from the asset host, the rest from the main host, specific rules first', () => {
  assert.deepEqual(rewrites, [
    { source: '/relay/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
    { source: '/relay/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
    { source: '/relay/:path*', destination: 'https://us.i.posthog.com/:path*' },
  ])
  const first = (path: string) => rewrites.find((r) => matches(r, path))?.destination
  assert.equal(first('/relay/static/surveys.js'), rewrites[0].destination)
  assert.equal(first('/relay/array/phc_x/config.js'), rewrites[1].destination)
  for (const p of ['/relay/e/', '/relay/flags/', '/relay/i/v0/e/', '/relay/i/v1/analytics/events', '/relay/api/surveys/']) assert.equal(first(p), rewrites[2].destination, p)
})

test('the trailing-slash redirect still applies everywhere but the relay', () => {
  const slash = redirects.at(-1)!
  assert.equal(slash.permanent, true)
  for (const p of ['/teachers/', '/parents/', '/ideas/some-article/', '/a/b/', '/relayx/', '/relay-things/']) assert.equal(matches(slash, p), true, p)
  for (const p of ['/relay/', '/relay/e/', '/relay/flags/', '/relay/i/v0/e/', '/relay/static/x/', '/relay/api/surveys/']) assert.equal(matches(slash, p), false, p)
  // No other redirect touches the relay either.
  for (const r of redirects) for (const p of ['/relay/e/', '/relay/flags/', '/relay/static/x.js']) assert.equal(matches(r, p), false, `${r.source} ${p}`)
})
