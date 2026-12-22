import { quietTexts, stepTicks, type QuietFields, type Visit } from '@/lib/quiet'
import type { Audience } from '@/lib/audience'

/**
 * The three steps: at the top of the quiet layout (round 26), and in place of the subline in "Games first" while "Show
 * the three steps" is on (round 27). They are instructions, not buttons: plain text, nothing to press.
 */
export function Steps({ audience, page, visit, listed }: { audience: Audience; page?: QuietFields | null; visit: Visit; listed: number }) {
  const { steps } = quietTexts(audience, page)
  const ticks = stepTicks(audience, visit, listed)
  return (
    // role="list": Safari drops list semantics from a list styled with list-style:none.
    <ol className={`q-steps${listed ? ' q-ready' : ''}`} role="list">
      {steps.map((text, i) => (
        <li key={i}>
          <span className={`q-num${ticks[i] ? ' done' : ''}`}>{ticks[i] ? <Tick /> : i + 1}</span>
          <span>
            {text}
            {ticks[i] && <span className="sr-only"> (done)</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}

const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 13 4.5 4.5L19 7" />
  </svg>
)
