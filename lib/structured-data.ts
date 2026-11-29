// Round 19: the structured data (JSON-LD) of the public pages. Nothing else is described: no ratings, reviews,
// FAQ or prices. Articles keep their own `Article` data (app/(site)/ideas/[slug]/page.tsx).
//
// Nothing here touches Sanity or React, so it is unit-tested directly (lib/structured-data.test.mts).

import { SITE_ALT_NAME, SITE_NAME, SITE_URL } from './seo.ts'

const HOME = `${SITE_URL}/`

/** The site, as search engines name it. On every public page. */
export const website = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  alternateName: SITE_ALT_NAME,
  url: HOME,
})

/** Who is behind it. On every public page. */
export const organization = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: HOME,
  logo: `${SITE_URL}/brand/logo-horizontal.svg`,
})

type Listed = { _id: string; name: string; url?: string | null }

/** Each game once, at its first place. (On Teachers a game can sit in several moments.) */
export function distinctGames<T extends Listed>(games: T[]): T[] {
  const seen = new Set<string>()
  return games.filter((g) => !seen.has(g._id) && !!seen.add(g._id))
}

/** The games a page shows, in page order: each a ListItem with its position, name and the game's own address. */
export const itemList = (games: Listed[]) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: distinctGames(games).map((g, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: g.name,
    ...(g.url ? { url: g.url } : {}),
  })),
})

/** The text of a <script type="application/ld+json">: "<" escaped, so no text from Studio can close the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
