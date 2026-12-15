'use client'

import type { CSSProperties } from 'react'
import { track } from '@/lib/analytics'
import type { Audience } from '@/lib/audience'
import { urlFor } from '@/sanity/client'
import type { Brand } from '@/sanity/types'

/**
 * How big a logo is drawn, in CSS pixels at full size. Every logo gets about the same area (AREA), so a long
 * wordmark and a square badge carry the same weight: the wordmark comes out wide and low, the badge narrow and tall.
 * The height stays between MIN_H and MAX_H. Phones draw them smaller (--brand-scale in app/globals.css).
 */
const AREA = 3600
const MIN_H = 18
const MAX_H = 40

/** The largest picture ever asked for, at 1x: the widest wordmark by the tallest badge. */
const BOX = { w: 200, h: MAX_H }

const hasAsset = (logo: Brand['logo']): logo is NonNullable<Brand['logo']> => !!(logo as { asset?: unknown } | null | undefined)?.asset

/**
 * The logo's drawn size, from the pixel size in its Sanity asset id (image-<hash>-<w>x<h>-<ext>), so its space is
 * reserved before it loads. Null when the id has no size: the logo is then drawn MAX_H tall at most.
 */
function logoSize(logo: NonNullable<Brand['logo']>) {
  const ref = (logo as { asset?: { _ref?: string } }).asset?._ref
  const m = ref?.match(/-(\d+)x(\d+)-/)
  if (!m) return null
  const ratio = Number(m[1]) / Number(m[2])
  if (!(ratio > 0)) return null
  const height = Math.min(MAX_H, Math.max(MIN_H, Math.sqrt(AREA / ratio)))
  const width = Math.min(BOX.w, height * ratio)
  return { width: Math.round(width), height: Math.round(width / ratio) }
}

/**
 * The logo at 2x of BOX, never upscaled. ignoreImageParams() matters: with a width and a height the URL builder
 * otherwise adds a crop rect of the box's shape, which cuts the sides off a logo of any other shape.
 */
const logoUrl = (logo: NonNullable<Brand['logo']>) =>
  urlFor(logo)
    .ignoreImageParams()
    .width(BOX.w * 2)
    .height(BOX.h * 2)
    .fit('max')
    .url()

/**
 * "Brands we support": every brand's logo at once, in a quiet strip on the page's own background. Nothing scrolls
 * sideways and nothing is hidden: five to a row from 761px, and below that as many as fit per row. A brand without
 * a logo shows its name as text. Hidden when the page has no brands.
 */
export function BrandsPanel({ brands, page }: { brands?: Brand[] | null; page: Audience }) {
  if (!brands?.length) return null

  return (
    <section className="brands" aria-labelledby="brands-label">
      <h2 id="brands-label" className="brands-label">
        Brands we support
      </h2>
      <ul className="brands-list">
        {brands.map((b) => {
          const size = hasAsset(b.logo) ? logoSize(b.logo) : null
          return (
            <li key={b._id}>
              <a
                className="brand"
                href={b.url}
                target="_blank"
                rel="noopener"
                aria-label={`${b.name} (opens in new tab)`}
                onClick={() => track('brand_clicked', { brand: b.name, external_url: b.url, page })}
              >
                {hasAsset(b.logo) ? (
                  <img
                    src={logoUrl(b.logo)}
                    alt={b.name}
                    {...(size || {})}
                    style={size ? ({ '--w': size.width } as CSSProperties) : undefined}
                    loading="lazy"
                  />
                ) : (
                  <span className="brand-name">{b.name}</span>
                )}
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
