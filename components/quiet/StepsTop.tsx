import { Highlight } from '../Highlight'
import { StepBoxes, Steps } from './Steps'
import type { Audience } from '@/lib/audience'
import { headerTexts, momentsTexts, type TopFields, type Visit } from '@/lib/quiet'

type Page = (TopFields & { headline?: string; highlight?: string; subline?: string }) | null | undefined

/**
 * The top of "Steps as one line" and "Steps are the header" (round 29), on both pages. `steps` is false when the saved list
 * is off or the browser cannot keep one: the first then has no steps, and the second shows the page's normal headline and
 * subline, because its own headline promises steps.
 */
export function StepsTop({ layout, audience, page, steps, visit, listed }: { layout: 'stepsLine' | 'stepsHeader'; audience: Audience; page: Page; steps: boolean; visit: Visit; listed: number }) {
  const boxes = layout === 'stepsHeader' && steps
  const head = boxes ? headerTexts(audience, page) : layout === 'stepsLine' && audience === 'teachers' ? momentsTexts(page) : { headline: page?.headline, highlight: page?.highlight }
  const subline = boxes ? undefined : layout === 'stepsHeader' ? page?.subline : 'subline' in head ? head.subline : undefined
  return (
    <section className={boxes ? 'wrap hero hero-boxes' : 'wrap hero'}>
      {'label' in head && <p className="hero-label">{head.label}</p>}
      <h1>
        <Highlight text={head.headline} highlight={head.highlight} />
      </h1>
      {subline && <p>{subline}</p>}
      {boxes ? (
        <StepBoxes audience={audience} page={page} visit={visit} listed={listed} />
      ) : (
        steps && layout === 'stepsLine' && <Steps layout="stepsLine" audience={audience} page={page} visit={visit} listed={listed} />
      )}
    </section>
  )
}
