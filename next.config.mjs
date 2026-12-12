// Old WordPress addresses (the domain moved to this site on 2026-11-16).
const OLD_ADDRESSES = [
  ['/privacy-policy', '/privacy'],
  ['/kids', '/parents'],
  ['/our-philosophy', '/'],
  ['/contact', '/'],
]

// Round 22: PostHog through the site's own address (PostHog's guide "Next.js rewrites reverse proxy", US cloud).
// lib/analytics.ts starts PostHog with `api_host: '/relay'` (its POSTHOG_RELAY, which must be the same text; a test
// checks). Nothing is asked of this path before tracking is allowed to start.
const RELAY = '/relay'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next.js would first send "/kids/" to "/kids" and only then to "/parents": two hops. With its own
  // trailing-slash redirect switched off, the old addresses below go to their new page in one hop, with or
  // without the slash, and the last rule does for every other address what Next.js did ("/teachers/" → "/teachers").
  skipTrailingSlashRedirect: true,
  // Round 19: the same production site also answers on thinkinggames-web.vercel.app (and on preview addresses).
  // Every response on a host other than thinkinggames.com tells search engines not to index it. Nothing else
  // changes there: the Sanity webhook still posts to /api/revalidate on it, and it is not redirected.
  async headers() {
    return [
      {
        source: '/:path*',
        missing: [{ type: 'host', value: 'thinkinggames\\.com' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
    ]
  },
  async redirects() {
    return [
      ...OLD_ADDRESSES.flatMap(([source, destination]) => [
        { source, destination, permanent: true },
        { source: `${source}/`, destination, permanent: true },
      ]),
      // Every address that ends in "/" loses it, except the relay's (round 22): PostHog's own addresses end in "/"
      // (`/relay/e/`, `/relay/flags/`), and redirects run before rewrites, so a redirect there would break them.
      { source: `/:path((?!${RELAY.slice(1)}/).+)/`, destination: '/:path', permanent: true },
    ]
  },
  // Round 22: the relay. Assets and the remote config from PostHog's asset host; everything else (events, flags,
  // surveys) from its main host. The two specific rules must come before the catch-all.
  async rewrites() {
    return [
      { source: `${RELAY}/static/:path*`, destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: `${RELAY}/array/:path*`, destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: `${RELAY}/:path*`, destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
}

export default nextConfig
