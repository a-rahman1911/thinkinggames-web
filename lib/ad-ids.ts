// Advertising tags (round 21): the IDs of the "Tracking and cookie banner" document and the shape each must have.
// Round 23 added the two "engaged" conversions (`googleParentEngaged`, `googleTeacherEngaged`).
//
// Used by Studio (sanity/schemas.ts checks each field against its shape, so a typing mistake is caught there), by the
// server that reads them (components/consent/load.ts) and by lib/ads.ts. Nothing here loads anything: the code that
// talks to Google and Meta is lib/ads.ts, which only lib/analytics.ts imports. These IDs are public values.

export type AdIds = {
  /** The Google tag: GTM-…, GT-…, AW-… or G-…. Empty: the Google tag is not loaded. */
  googleTagId?: string
  /** A Google Ads conversion's "send to" value, AW-…/…: a parent opens a game. Empty: that conversion is not sent. */
  googleParentConversion?: string
  /** The same, a teacher opens a game. */
  googleTeacherConversion?: string
  /**
   * Round 23: a Google Ads conversion's "send to" value, AW-…/…: a parent engaged (once per visit; lib/analytics.ts).
   * Empty: the Google tag's `engaged_parent` event is still sent, with no conversion.
   */
  googleParentEngaged?: string
  /** The same, a teacher engaged. */
  googleTeacherEngaged?: string
  /** The Meta Pixel: digits only. Empty: the Pixel is not loaded. */
  metaPixelId?: string
}

export type AdIdField = keyof AdIds

/** The shape of each field. Upper-case, as Google and Meta show them. */
export const AD_ID_SHAPES: Record<AdIdField, RegExp> = {
  googleTagId: /^(GTM|GT|AW|G)-[A-Z0-9]+$/,
  googleParentConversion: /^AW-\d+\/[A-Za-z0-9_-]+$/,
  googleTeacherConversion: /^AW-\d+\/[A-Za-z0-9_-]+$/,
  googleParentEngaged: /^AW-\d+\/[A-Za-z0-9_-]+$/,
  googleTeacherEngaged: /^AW-\d+\/[A-Za-z0-9_-]+$/,
  metaPixelId: /^\d+$/,
}

/** What Studio says when a value does not have its shape. */
export const AD_ID_HINTS: Record<AdIdField, string> = {
  googleTagId: 'A Google tag ID looks like GTM-M3DNQW3T, GT-…, AW-123456789 or G-…: capital letters and digits, no spaces.',
  googleParentConversion: 'A conversion\'s "send to" value looks like AW-123456789/AbCdEfGhIjK: AW-, digits, a slash, then the label.',
  googleTeacherConversion: 'A conversion\'s "send to" value looks like AW-123456789/AbCdEfGhIjK: AW-, digits, a slash, then the label.',
  googleParentEngaged: 'A conversion\'s "send to" value looks like AW-123456789/AbCdEfGhIjK: AW-, digits, a slash, then the label.',
  googleTeacherEngaged: 'A conversion\'s "send to" value looks like AW-123456789/AbCdEfGhIjK: AW-, digits, a slash, then the label.',
  metaPixelId: 'A Meta Pixel ID is digits only, like 1599321374478691.',
}

export const AD_ID_FIELDS = Object.keys(AD_ID_SHAPES) as AdIdField[]

/** For Studio: true when the value is empty (off) or has its shape (spaces around it are ignored). */
export const isAdIdValue = (field: AdIdField, value: unknown): boolean =>
  value === undefined || value === null || (typeof value === 'string' && (!value.trim() || AD_ID_SHAPES[field].test(value.trim())))

/**
 * The IDs as the site uses them: trimmed, and only those with their shape. Empty, missing or the wrong shape all mean
 * that tag or conversion is off (Studio does not let a wrong shape be published; this covers a value written another way).
 */
export function adIds(doc?: Partial<Record<AdIdField, string | null>> | null): AdIds {
  const out: AdIds = {}
  for (const field of AD_ID_FIELDS) {
    const v = doc?.[field]?.trim()
    if (v && AD_ID_SHAPES[field].test(v)) out[field] = v
  }
  return out
}

/** Whether any tag would load. */
export const hasAdTags = (ids: AdIds) => !!(ids.googleTagId || ids.metaPixelId)

/**
 * The review mode (`?analytics=debug`) uses these instead of the real IDs, whatever Studio holds, so every call can be
 * seen on a preview before the real values are entered. Neither script is loaded there.
 */
export const TEST_AD_IDS: Required<AdIds> = {
  googleTagId: 'GTM-TEST000',
  googleParentConversion: 'AW-000000000/TestParent',
  googleTeacherConversion: 'AW-000000000/TestTeacher',
  googleParentEngaged: 'AW-000000000/TestParentEngaged',
  googleTeacherEngaged: 'AW-000000000/TestTeacherEngaged',
  metaPixelId: '000000000000000',
}
