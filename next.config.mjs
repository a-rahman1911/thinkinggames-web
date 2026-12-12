// Old WordPress addresses (the domain moved to this site on 2026-11-16).
const OLD_ADDRESSES = [
  ['/privacy-policy', '/privacy'],
  ['/kids', '/parents'],
  ['/our-philosophy', '/'],
  ['/contact', '/'],
]

// Round 22: the PostHog relay. middleware.ts passes `/relay/…` on to PostHog without the site's cookies
// (lib/relay.ts); here it only has to be kept off the trailing-slash redirect. Must be the same text as POSTHOG_RELAY
// in lib/relay.ts (a test checks).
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
      // (`/relay/e/`, `/relay/flags/`), and redirects run before middleware.ts, so a redirect there would break them.
      { source: `/:path((?!${RELAY.slice(1)}/).+)/`, destination: '/:path', permanent: true },
    ]
  },
}

export default nextConfig
