import { NextResponse, type NextRequest } from 'next/server'
import { AUDIENCE_COOKIE, audiencePath, isAudience } from '@/lib/audience'
import { relayHeaders, relayTarget } from '@/lib/relay'

// Round 22: the PostHog relay (lib/relay.ts). A request to `/relay/…` goes on to PostHog with the browser's headers
// minus its cookies, and PostHog's answer comes back under this site's address.
//
// A visitor who has already chosen Teachers or Parents is sent from `/` straight to that page, before any
// HTML is served, so the welcome pop-up never flashes. Temporary and never cached: the choice can change.
// With no cookie the request falls through to app/(site)/page.tsx, which shows the pop-up.
// Round 21: the query string goes with them (`/?gclid=…` → `/parents?gclid=…`), so an ad's campaign parameters survive.
export function middleware(request: NextRequest) {
  const target = relayTarget(request.nextUrl.pathname, request.nextUrl.search)
  if (target) return NextResponse.rewrite(target, { request: { headers: relayHeaders(request.headers, target.host) } })

  const audience = request.cookies.get(AUDIENCE_COOKIE)?.value
  if (!isAudience(audience)) return NextResponse.next()
  const response = NextResponse.redirect(new URL(audiencePath(audience, request.nextUrl.search), request.url), 307)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

// `/relay/:path*` also matches `/relay` itself. Next.js needs these as written text (it reads them when it builds), so
// the relay path is spelled out here; lib/relay.test.mts checks it against POSTHOG_RELAY.
export const config = { matcher: ['/', '/relay/:path*'] }
