// The redirect from `/` and the welcome pop-up keep the address's query string (round 21).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audiencePath } from './audience.ts'

test('audiencePath: no query string', () => {
  assert.equal(audiencePath('parents'), '/parents')
  assert.equal(audiencePath('teachers', ''), '/teachers')
  assert.equal(audiencePath('teachers', '?'), '/teachers')
  assert.equal(audiencePath('parents', null), '/parents')
})

test('audiencePath: an ad\'s campaign parameters are kept, exactly as they came', () => {
  const q = '?utm_source=test&gclid=abc&fbclid=def'
  assert.equal(audiencePath('parents', q), '/parents?utm_source=test&gclid=abc&fbclid=def')
  assert.equal(audiencePath('teachers', q), '/teachers?utm_source=test&gclid=abc&fbclid=def')
  assert.equal(audiencePath('parents', 'utm_source=a%20b&x='), '/parents?utm_source=a%20b&x=')
})

test('the redirect for a returning visitor (middleware.ts): / with a query string → the page with the same one', () => {
  // middleware.ts builds the address as `new URL(audiencePath(audience, request.nextUrl.search), request.url)`.
  const request = new URL('https://thinkinggames.com/?utm_source=test&gclid=abc&fbclid=def')
  assert.equal(new URL(audiencePath('teachers', request.search), request).href, 'https://thinkinggames.com/teachers?utm_source=test&gclid=abc&fbclid=def')
  const plain = new URL('https://thinkinggames.com/')
  assert.equal(new URL(audiencePath('parents', plain.search), plain).href, 'https://thinkinggames.com/parents')
})
