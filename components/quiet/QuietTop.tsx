import { Highlight } from '../Highlight'
import { Steps } from './Steps'
import { QUIET_DEFAULTS, quietTexts, type QuietFields, type Visit } from '@/lib/quiet'
import type { Audience } from '@/lib/audience'

/**
 * The top of the quiet layout: the headline, and three steps (./Steps.tsx) on the same line from 1100px. They are left out
 * (`steps` false) when the saved list is off or the browser cannot keep one.
 */
export function QuietTop({ audience, page, steps, visit, listed }: { audience: Audience; page?: QuietFields | null; steps: boolean; visit: Visit; listed: number }) {
  const texts = quietTexts(audience, page)
  // The default highlight is only for the default headline: "kid" would mark part of "kids" in another one.
  const highlight = page?.quietHeadline?.trim() && !page.quietHighlight?.trim() && !new RegExp(`\\b${QUIET_DEFAULTS[audience].quietHighlight}\\b`).test(texts.headline) ? undefined : texts.highlight
  return (
    <section className="wrap q-top">
      <h1>
        <Highlight text={texts.headline} highlight={highlight} />
      </h1>
      {steps && <Steps audience={audience} page={page} visit={visit} listed={listed} />}
    </section>
  )
}
