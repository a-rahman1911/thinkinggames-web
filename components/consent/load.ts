// Cookie banner (round 14): the switch and the banner's texts. Server only (called by the layout and the 404 page).
// Round 21: also the advertising tags' IDs, which the banner hands to lib/analytics.
// Round 22: also whether the banner asks first, its design, and whether its answers are counted (`bannerSetup`).

import { cache } from 'react'
import { adIds, type AdIds } from '@/lib/ad-ids'
import { bannerSetup, trackingTexts, type BannerSetup, type TrackingTexts } from '@/lib/analytics'
import { sanityFetch } from '@/sanity/client'
import { trackingQuery } from '@/sanity/queries'
import type { Tracking } from '@/sanity/types'

export type TrackingSetup = { texts: TrackingTexts; ads: AdIds; setup: BannerSetup }

/**
 * The banner's texts, the advertising IDs and the banner's settings, or null when tracking is off. On when "Turn on
 * tracking" is switched on in Studio ("Tracking and cookie banner"). No document, or the switch not on, means off: no
 * banner, no "Cookie settings" link, no PostHog, no Google tag, no Meta Pixel, and every page exactly as it was before
 * this feature. `ads` holds only the IDs that are filled in with the right shape (round 21); empty means off.
 *
 * `setup` (round 22): "Ask with a cookie banner first" (on unless set to off), "Banner design" and "Count how the
 * cookie banner is answered". With asking off, tracking starts without the banner for every visitor who has not
 * declined and does not send Global Privacy Control; the banner still opens from "Cookie settings".
 *
 * Also on for Vercel preview deployments, so a pull request can be reviewed with `?analytics=debug` before the
 * switch is turned on. PostHog, Google and Meta never run there (lib/analytics: production hosts only), and without
 * that parameter a preview shows nothing of this feature.
 */
export const loadTracking = cache(async (): Promise<TrackingSetup | null> => {
  const doc = await sanityFetch<Tracking>(trackingQuery)
  const on = doc?.enabled === true || process.env.VERCEL_ENV === 'preview'
  return on ? { texts: trackingTexts(doc), ads: adIds(doc), setup: bannerSetup(doc) } : null
})
