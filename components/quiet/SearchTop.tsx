import { Highlight } from '../Highlight'
import { SearchBox } from './FilterPanel'
import { Steps } from './Steps'
import type { Audience } from '@/lib/audience'
import { searchTexts, type TopFields, type Visit } from '@/lib/quiet'

/**
 * The top of "Search in the middle" (round 28): the headline, a big search box, one row of choices (`children`: the ages
 * on Parents, the moments on Teachers) and the steps. Everything that comes and goes is under the box, so it never moves.
 */
export function SearchTop({
  audience,
  page,
  steps,
  visit,
  listed,
  query,
  onQuery,
  children,
}: {
  audience: Audience
  page?: (TopFields & { searchPlaceholder?: string }) | null
  steps: boolean
  visit: Visit
  listed: number
  query: string
  onQuery: (q: string) => void
  children?: React.ReactNode
}) {
  const { headline, highlight } = searchTexts(audience, page)
  return (
    <section className="wrap s-top">
      <h1>
        <Highlight text={headline} highlight={highlight} />
      </h1>
      <SearchBox query={query} onQuery={onQuery} placeholder={page?.searchPlaceholder || 'Search games by name'} />
      {children}
      {steps && <Steps layout="searchFirst" audience={audience} page={page} visit={visit} listed={listed} />}
    </section>
  )
}
