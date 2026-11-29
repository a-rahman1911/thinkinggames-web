import { drawSharePicture } from '@/lib/share-picture'
import { SHARE_KINDS, isShareKind } from '@/lib/seo'
import { sanityFetch } from '@/sanity/client'
import { shareTextsQuery } from '@/sanity/queries'
import type { ShareTextsData } from '@/sanity/types'

// Round 19: the share pictures at stable addresses, /og/teachers.png, /og/parents.png and /og/site.png.
// Drawn at build time and kept; the words come from Studio with the 'sanity' tag, so a publish redraws them
// (Sanity webhook → /api/revalidate → revalidateTag('sanity')), as it refreshes the pages. Any other name is 404.

export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = () => SHARE_KINDS.map((kind) => ({ name: `${kind}.png` }))

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const kind = (await params).name.replace(/\.png$/, '')
  if (!isShareKind(kind)) return new Response('Not found', { status: 404 })
  const texts = await sanityFetch<ShareTextsData>(shareTextsQuery)
  const picture = await drawSharePicture(kind, texts?.[kind])
  // next/og marks every picture "immutable" for a year, which would keep an old picture in browsers after an edit.
  // Like the pages: kept by the CDN until the next publish, checked again by browsers.
  picture.headers.set('Cache-Control', 'public, max-age=0, s-maxage=31536000, must-revalidate')
  return picture
}
