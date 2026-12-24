import type { SanityImageSource } from '@sanity/image-url/lib/types/types'
import type { PortableTextBlock } from 'next-sanity'
import type { GameFacts, Resolved } from '@/lib/derive'
import type { IdeaAudience } from '@/lib/ideas'
import type { TopFields } from '@/lib/quiet'

export type Link = { label: string; url: string }
/** The SEO fields of a page (round 19 added the share picture). */
export type Seo = { title?: string; description?: string; image?: SanityImage | null }
export type Titled = { _id: string; title: string; order?: number }
export type SanityImage = SanityImageSource & { alt?: string }

/** A game as the queries return it: shared facts, the teachers{} and parents{} objects, and dereferenced skills and when. */
export type Game = GameFacts<SanityImage> & { _id: string; platforms?: string[] | null }

/** A game seen by one audience, after lib/derive resolve(). The views only ever hold these. */
export type AudienceGame = Resolved<Game>

export type Challenge = {
  show?: boolean
  eyebrow?: string
  title?: string
  text?: string
  buttons?: Link[]
}

type Hero = { headline?: string; highlight?: string; subline?: string; seo?: Seo }

export type Settings = { missionLabel?: string; mission?: string; missionHighlight?: string; showMission?: boolean | null; footerLinks?: Link[] } | null

/** The welcome pop-up on `/` (the "homePage" document). */
export type WelcomePopup = {
  enabled?: boolean
  label?: string
  headline?: string
  highlight?: string
  subline?: string
  panels?: { persona: 'teachers' | 'parents'; eyebrow?: string; title?: string; cta?: string }[]
  note?: string
} | null

export type TeachersPage =
  | (Hero & TopFields & {
      searchPlaceholder?: string
      challenge?: Challenge
      momentsSub?: string
      defaultOpen?: number
      /** Round 23: "Page layout". `classic` (or empty), `stepsLine`, `stepsHeader`, `searchFirst` or `gamesFirst`; lib/page-layout.ts reads it. */
      layout?: string
      /** Round 27: the switches of `gamesFirst` (showsSteps, showsNudge). */
      showSteps?: boolean
      showNudge?: boolean
    })
  | null

/** `layout` (round 23): "Page layout", `classic` (or empty), `stepsLine`, `stepsHeader`, `searchFirst` or `gamesFirst`; `showSteps` and `showNudge` (round 27) are switches of `gamesFirst`. lib/page-layout.ts reads them. */
export type ParentsPage = (Hero & TopFields & { challenge?: Challenge; searchPlaceholder?: string; emptyText?: string; layout?: string; showSteps?: boolean; showNudge?: boolean }) | null

export type Moment = { _id: string; title: string; blurb?: string; games?: Game[] | null }

export type Brand = { _id: string; name: string; url: string; logo?: SanityImage | null }

export type TeachersData = { page: TeachersPage; moments: Moment[] | null; brands: Brand[] | null }
export type ParentsData = { page: ParentsPage; games: Game[] | null; skills: Titled[] | null; brands: Brand[] | null }

// ---- Ideas (round 11) ----
/** The "Ideas section" document: the switch and the texts of /ideas. */
export type IdeasPage = { enabled?: boolean; navLabel?: string; headline?: string; highlight?: string; intro?: string; seo?: Seo } | null

export type GameCardBlock = { _type: 'gameCard'; _key: string; game?: Game | null }
export type TipBlock = { _type: 'tip'; _key: string; label?: string; text?: string }
export type QuoteBlock = { _type: 'quote'; _key: string; text?: string; source?: string }
export type PictureBlock = SanityImage & { _type: 'picture'; _key: string; caption?: string }
export type ArticleBlock = PortableTextBlock | GameCardBlock | TipBlock | QuoteBlock | PictureBlock

/** An article as articlesQuery returns it. */
export type Article = {
  _id: string
  _createdAt: string
  _updatedAt: string
  title: string
  slug: string
  audience: IdeaAudience
  summary?: string
  cover?: SanityImage | null
  author?: string
  publishedAt?: string
  seo?: Seo
  body?: ArticleBlock[] | null
}

// ---- Privacy policy (round 13) ----
/** The "Privacy policy" document: the text of /privacy. */
export type PrivacyPage = { _updatedAt?: string; title?: string; updated?: string; body?: PortableTextBlock[] | null; seo?: Seo } | null

// ---- Search and share (round 19) ----
/** What shareTextsQuery returns: the words of each share picture. */
export type ShareTextsData = Record<'teachers' | 'parents' | 'site', { headline?: string; highlight?: string } | null>

// ---- Tracking and cookie banner (round 14) ----
/**
 * The "Tracking and cookie banner" document: the switch, the banner's texts, (round 21) the advertising tags' IDs,
 * (round 22) whether the banner asks first, its design and the tally, and (round 23) the two "engaged" conversions.
 */
export type Tracking = {
  enabled?: boolean
  askFirst?: boolean
  bannerStyle?: string
  countBanner?: boolean
  text?: string
  acceptLabel?: string
  declineLabel?: string
  gpcText?: string
  googleTagId?: string
  googleParentConversion?: string
  googleTeacherConversion?: string
  googleParentEngaged?: string
  googleTeacherEngaged?: string
  metaPixelId?: string
} | null
