import { BrandsPanel } from '../BrandsPanel'
import { Header } from '../Header'
import { IdeaStrip } from '../ideas/IdeaStrip'
import type { IdeasForPage } from '../ideas/load'
import type { SavedListData } from '../saved/load'
import { SavedList } from '../saved/SavedList'
import { NudgeStatus } from './Nudge'
import type { Audience } from '@/lib/audience'
import type { AudienceGame, Brand } from '@/sanity/types'

const ACCENT = {
  parents: { '--accent': 'var(--parent)', '--accent-light': 'var(--parent-light)' },
  teachers: { '--accent': 'var(--teacher)', '--accent-light': 'var(--teacher-light)' },
} as Record<Audience, React.CSSProperties>

/**
 * What "Quiet line" and "Search in the middle" have around the top and the games (`children`), on both pages: the header,
 * the Ideas strip, the brands and the bar. `searchFirst` adds the second layout's class.
 */
export function QuietPage({
  audience,
  searchFirst,
  ideas,
  brands,
  savedList,
  games,
  nudged,
  children,
}: {
  audience: Audience
  searchFirst?: boolean
  ideas?: IdeasForPage
  brands: Brand[] | null
  savedList?: SavedListData
  games: AudienceGame[]
  nudged?: { name: string }
  children: React.ReactNode
}) {
  return (
    <div className={searchFirst ? 'quiet search-first' : 'quiet'} style={ACCENT[audience]}>
      <Header current={audience} ideasLabel={ideas?.navLabel} quiet />
      {children}
      <NudgeStatus name={nudged?.name} />
      {ideas && <IdeaStrip heading={ideas.heading} cards={ideas.strip} allLink />}
      <BrandsPanel brands={brands} page={audience} />
      {savedList && <SavedList audience={audience} games={games} all={savedList.games} send />}
    </div>
  )
}
