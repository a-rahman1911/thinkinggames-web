import { SearchBox } from './QuietFilters'
import { QuietHeadline } from './QuietTop'
import { Steps } from './Steps'
import type { Audience } from '@/lib/audience'
import type { QuietFields, Visit } from '@/lib/quiet'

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
  page?: (QuietFields & { searchPlaceholder?: string }) | null
  steps: boolean
  visit: Visit
  listed: number
  query: string
  onQuery: (q: string) => void
  children?: React.ReactNode
}) {
  return (
    <section className="wrap s-top">
      <QuietHeadline audience={audience} page={page} />
      <SearchBox query={query} onQuery={onQuery} placeholder={page?.searchPlaceholder || 'Search games by name'} />
      {children}
      {steps && <Steps audience={audience} page={page} visit={visit} listed={listed} />}
    </section>
  )
}
