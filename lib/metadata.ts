// Round 19: the Next.js metadata of every public page, from one place, so the rules cannot drift between pages.
// The rules themselves (title, description, picture addresses) are in lib/seo.ts, with tests.

import type { Metadata } from 'next'
import { sanityFetch, urlFor } from '@/sanity/client'
import { shareTextsQuery } from '@/sanity/queries'
import type { SanityImage, Seo, ShareTextsData } from '@/sanity/types'
import { SHARE_HEIGHT, SHARE_WIDTH, SITE_NAME, pageDescription, pageTitle, shareHeadline, sharePath, type ShareKind, type ShareTexts } from './seo.ts'

const hasAsset = (img?: SanityImage | null): img is SanityImage => !!(img as { asset?: unknown } | null | undefined)?.asset

/** A Studio image cropped to 1200 × 630 around its hotspot, for a share picture. */
export const shareImageUrl = (img: SanityImage) => urlFor(img).width(SHARE_WIDTH).height(SHARE_HEIGHT).fit('crop').url()

export type SharePicture = { url: string; width: number; height: number; alt: string }

/** The picture the site draws for this page: its address (with a version) and the headline as its alt text. */
export const drawnPicture = (kind: ShareKind, texts?: ShareTexts | null): SharePicture => ({
  url: sharePath(kind, texts),
  width: SHARE_WIDTH,
  height: SHARE_HEIGHT,
  alt: shareHeadline(texts),
})

/**
 * The share picture of a page: the one set in Studio (SEO → Share picture) wins; then `upload` (an article's cover);
 * otherwise the picture the site draws.
 */
export function pickPicture(seo: Seo | null | undefined, drawn: SharePicture, upload?: { image?: SanityImage | null; alt?: string }): SharePicture {
  const studio = seo?.image
  if (hasAsset(studio)) return { url: shareImageUrl(studio), width: SHARE_WIDTH, height: SHARE_HEIGHT, alt: studio.alt?.trim() || drawn.alt }
  if (upload && hasAsset(upload.image))
    return { url: shareImageUrl(upload.image), width: SHARE_WIDTH, height: SHARE_HEIGHT, alt: upload.image.alt?.trim() || upload.alt || drawn.alt }
  return drawn
}

type PageMeta = {
  seo?: Seo | null
  /** The page's own name, put into the title template when there is no SEO title. */
  title: string
  /** Descriptions to use, in order, when there is no SEO description; the site's default comes last. */
  descriptions?: (string | null | undefined)[]
  /** The canonical address, from the site root. */
  path: string
  picture: SharePicture
  /** og:type: website, or article for an Ideas article (with its own fields). */
  article?: { publishedTime?: string; authors?: string[] }
}

/** Title, description, canonical address, Open Graph and the Twitter card of one page. */
export function pageMetadata({ seo, title, descriptions = [], path, picture, article }: PageMeta): Metadata {
  const t = pageTitle(seo?.title, title)
  const description = pageDescription(seo?.description, ...descriptions)
  const images = [{ url: picture.url, width: picture.width, height: picture.height, alt: picture.alt }]
  const og = { siteName: SITE_NAME, title: t.full, description, url: path, images }
  return {
    title: t.title,
    description,
    alternates: { canonical: path },
    openGraph: article ? { ...og, type: 'article', ...article } : { ...og, type: 'website' },
    twitter: { card: 'summary_large_image', title: t.full, description, images },
  }
}

/** The words of the three drawn pictures (the same query the picture route uses, so the versions match). */
export const loadShareTexts = () => sanityFetch<ShareTextsData>(shareTextsQuery)
