// The PostHog relay (round 22): the site's own address for PostHog, so the browser talks to thinkinggames.com only.
// middleware.ts runs it, as in PostHog's guide "Next.js proxy file reverse proxy" (US cloud): rewrites in
// next.config.mjs cannot change the headers they pass on, and the relay must not pass on the site's cookies.
//
// PostHog needs none of them. posthog-js sends the visitor's IDs in each request's body or query, and reads its own
// cookie in the browser; PostHog's proxy guides drop every cookie too. So the browser's request goes on as it came,
// minus its Cookie header. Kept apart from middleware.ts so the tests can run it.

/** The path the browser sends PostHog's requests to. lib/analytics.ts starts PostHog with it; next.config.mjs keeps
 * its trailing-slash redirect off it, and robots.txt disallows it. */
export const POSTHOG_RELAY = '/relay'

/** PostHog's US hosts: the SDK files and the remote config come from the asset host, everything else from the main one. */
export const POSTHOG_ASSET_HOST = 'us-assets.i.posthog.com'
export const POSTHOG_API_HOST = 'us.i.posthog.com'

/** Whether a path is the relay's (`/relay` or below it; not `/relayx`). */
export const isRelayPath = (pathname: string): boolean => pathname === POSTHOG_RELAY || pathname.startsWith(`${POSTHOG_RELAY}/`)

/**
 * Where a relay request goes: the same path without `/relay` (the trailing slash kept), and the same query, on
 * PostHog's asset host for `/static/…` and `/array/…` or its main host for the rest. Null for any other path.
 */
export function relayTarget(pathname: string, search = ''): URL | null {
  if (!isRelayPath(pathname)) return null
  const rest = pathname.slice(POSTHOG_RELAY.length) || '/'
  const host = rest.startsWith('/static/') || rest.startsWith('/array/') ? POSTHOG_ASSET_HOST : POSTHOG_API_HOST
  return new URL(`https://${host}${rest}${search}`)
}

/** The headers passed on to PostHog: the browser's, without Cookie, and with PostHog's host name (PostHog routes on it). */
export function relayHeaders(incoming: Headers, host: string): Headers {
  const headers = new Headers(incoming)
  headers.delete('cookie')
  headers.set('host', host)
  return headers
}
