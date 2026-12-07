/**
 * The audience a visitor last chose, kept in the `tg_audience` cookie so a visit to `/` goes straight to
 * their page (see middleware.ts). It holds "teachers" or "parents" and nothing else, and identifies nobody.
 */
export const AUDIENCE_COOKIE = 'tg_audience'
export type Audience = 'teachers' | 'parents'

export const isAudience = (v: unknown): v is Audience => v === 'teachers' || v === 'parents'

/** Browser only. One year, whole site, SameSite=Lax. */
export function rememberAudience(audience: Audience) {
  document.cookie = `${AUDIENCE_COOKIE}=${audience}; Max-Age=31536000; Path=/; SameSite=Lax`
}

/**
 * Where a visitor who chose `audience` goes from `/`, with the address's query string kept (round 21): an ad that
 * lands on `/` carries `utm_…`, `gclid` or `fbclid`, and the Google tag and the Meta Pixel read them from the address
 * once the visitor accepts cookies. Used by the redirect for returning visitors (middleware.ts) and the welcome pop-up.
 * `search` is the address's query string with or without its "?" ("" or "?" for none).
 */
export function audiencePath(audience: Audience, search?: string | null): string {
  const q = (search || '').replace(/^\?/, '')
  return q ? `/${audience}?${q}` : `/${audience}`
}
