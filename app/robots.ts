import type { MetadataRoute } from 'next'
import { POSTHOG_RELAY } from '@/lib/analytics'

export default function robots(): MetadataRoute.Robots {
  // Block indexing on preview/staging deploys; only production is indexed.
  // Round 22: the PostHog relay path is not for crawlers either.
  const isProd = process.env.VERCEL_ENV === 'production'
  return isProd
    ? { rules: { userAgent: '*', allow: '/', disallow: ['/studio', POSTHOG_RELAY] }, sitemap: 'https://thinkinggames.com/sitemap.xml' }
    : { rules: { userAgent: '*', disallow: '/' } }
}
