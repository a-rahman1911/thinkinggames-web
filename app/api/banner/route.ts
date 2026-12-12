import { answerTally } from '@/lib/banner-tally'

// The banner tally (round 22): `POST /api/banner` from the cookie banner, while "Count how the cookie banner is
// answered" is on. Always 204, with no body and no cookie. On the production domain, a body of exactly the four
// fields from their fixed lists becomes one `consent_banner` event in PostHog, sent from here without the visitor's
// IP address, user agent or cookies. Everything else is dropped. See lib/banner-tally.ts.
export const dynamic = 'force-dynamic'

export function POST(req: Request) {
  return answerTally(req)
}
