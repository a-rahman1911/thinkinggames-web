import { Highlight } from '../Highlight'
import { QUIET_DEFAULTS, quietTexts, stepTicks, type QuietFields, type Visit } from '@/lib/quiet'
import type { Audience } from '@/lib/audience'

/**
 * The top of the quiet layout: the headline, and three steps on the same line from 1100px. The steps are instructions,
 * not buttons: plain text, nothing to press. They are left out (`steps` false) when the saved list is off or the browser
 * cannot keep one.
 */
export function QuietTop({ audience, page, steps, visit, listed }: { audience: Audience; page?: QuietFields | null; steps: boolean; visit: Visit; listed: number }) {
  const texts = quietTexts(audience, page)
  // The default highlight is only for the default headline: "kid" would mark part of "kids" in another one.
  const highlight = page?.quietHeadline?.trim() && !page.quietHighlight?.trim() && !new RegExp(`\\b${QUIET_DEFAULTS[audience].quietHighlight}\\b`).test(texts.headline) ? undefined : texts.highlight
  const ticks = stepTicks(audience, visit, listed)
  return (
    <section className="wrap q-top">
      <h1>
        <Highlight text={texts.headline} highlight={highlight} />
      </h1>
      {steps && (
        // role="list": Safari drops list semantics from a list styled with list-style:none.
        <ol className={`q-steps${listed ? ' q-ready' : ''}`} role="list">
          {texts.steps.map((text, i) => (
            <li key={i}>
              <span className={`q-num${ticks[i] ? ' done' : ''}`}>{ticks[i] ? <Tick /> : i + 1}</span>
              <span>
                {text}
                {ticks[i] && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 13 4.5 4.5L19 7" />
  </svg>
)
