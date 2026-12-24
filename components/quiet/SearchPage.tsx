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

/** What "Search in the middle" has around the top and the games (`children`), on both pages: the header, the Ideas strip, the brands and the bar. */
export function SearchPage({
  audience,
  ideas,
  brands,
  savedList,
  games,
  nudged,
  children,
}: {
  audience: Audience
  ideas?: IdeasForPage
  brands: Brand[] | null
  savedList?: SavedListData
  games: AudienceGame[]
  nudged?: { name: string }
  children: React.ReactNode
}) {
  return (
    <div className={`search-first ${audience}`} style={ACCENT[audience]}>
      <Header current={audience} ideasLabel={ideas?.navLabel} />
      {children}
      <NudgeStatus name={nudged?.name} />
      {ideas && <IdeaStrip heading={ideas.heading} cards={ideas.strip} allLink />}
      <BrandsPanel brands={brands} page={audience} />
      {savedList && <SavedList audience={audience} games={games} all={savedList.games} send />}
    </div>
  )
}
