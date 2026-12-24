// Pure functions that turn a game's facts (age range, minutes, players, cost, ...) into
// everything the site shows: filter membership, badges and sort order.
//
// A game carries shared facts plus a `teachers` and a `parents` object. Each audience object has a
// `show` switch, its own filter data (grades for teachers, when for parents) and optional overrides
// of the shared values. resolve(game, audience) folds the overrides in; the views use only resolved
// games, so every filter, badge and sort rule below works on the effective values for that audience.
//
// Nothing here touches Sanity or React, so it is unit-tested directly (lib/derive.test.mts).

export const PLAYERS = ['Solo', 'Pairs', 'Small group', 'Whole class'] as const
/** Minutes per round. Stored as these strings; each is also a Minutes filter option. */
export const MINUTES = ['10', '20', '30+'] as const
export const COSTS = ['Free', 'Free with account', 'Paid'] as const
export const PLATFORMS = ['Web', 'iOS', 'Android', 'Print', 'Physical game'] as const
export const FEELS = ['A game', 'Math'] as const
export const GRADES = ['K-1', '2-3', '4-5'] as const
export const BADGE_KINDS = ['Cost', 'Players', 'Minutes', 'Offline', 'No reading needed'] as const
export const AUDIENCES = ['teachers', 'parents'] as const

export type Player = (typeof PLAYERS)[number]
export type Minutes = (typeof MINUTES)[number]
export type Cost = (typeof COSTS)[number]
export type Platform = (typeof PLATFORMS)[number]
export type Feel = (typeof FEELS)[number]
export type Grade = (typeof GRADES)[number]
export type BadgeKind = (typeof BADGE_KINDS)[number]
export type Audience = (typeof AUDIENCES)[number]

/** A skill as a game carries it. `_id` is there on games read from the CMS; the filter falls back to the title. */
export type Skill = { _id?: string; title: string }
export type WhenRef = { _id: string }

/** The per-audience values that may replace a shared value. Unset (null/undefined) means "use the shared value". */
export type Overrides<Img = unknown> = {
  url?: string | null
  subtitle?: string | null
  image?: Img | null
  icon?: Img | null
  minutes?: string | null
  skills?: Skill[] | null
  feelsLike?: string | null
  /** Which badge kinds to show (BADGE_KINDS). Empty or unset = all. */
  badges?: string[] | null
  featured?: boolean | null
}

export type TeachersSettings<Img = unknown> = Overrides<Img> & { show?: boolean | null; grades?: string[] | null }
export type ParentsSettings<Img = unknown> = Overrides<Img> & { show?: boolean | null; when?: WhenRef[] | null }

/** The facts a game document carries. Everything else is derived from these. */
export type GameFacts<Img = unknown> = {
  name: string
  subtitle?: string | null
  url?: string | null
  /** Where the game lives ("PBS KIDS"). Optional: lib/site.ts works it out from the URL when empty. */
  site?: string | null
  image?: Img | null
  icon?: Img | null
  ageFrom: number
  ageTo: number
  /** One of MINUTES. */
  minutes: string
  players?: string[] | null
  cost?: string | null
  offline?: boolean | null
  noReading?: boolean | null
  feelsLike?: string | null
  hidden?: boolean | null
  skills?: Skill[] | null
  teachers?: TeachersSettings<Img> | null
  parents?: ParentsSettings<Img> | null
}

/** A game seen by one audience: the shared values with that audience's overrides folded in. */
export type Resolved<T extends GameFacts> = Omit<T, 'teachers' | 'parents'> & {
  audience: Audience
  featured: boolean
  /** Badge kinds to show, or null for all. */
  badgeKinds: string[] | null
  /** Teachers "Grade" filter values, set by hand. Empty for parents. */
  grades: string[]
  /** Parents "When" references. Empty for teachers. */
  when: WhenRef[]
}

const pick = <V>(override: V | null | undefined, shared: V): V => (override === null || override === undefined ? shared : override)

/** Fold one audience's overrides into the shared values. Each override is used if set, the shared value otherwise. */
export function resolve<T extends GameFacts>(g: T, audience: Audience): Resolved<T> {
  const { teachers, parents, ...shared } = g
  const a: Overrides<unknown> = (audience === 'teachers' ? teachers : parents) || {}
  return {
    ...(shared as Omit<T, 'teachers' | 'parents'>),
    audience,
    url: pick(a.url, g.url),
    subtitle: pick(a.subtitle, g.subtitle),
    image: pick(a.image, g.image),
    icon: pick(a.icon, g.icon),
    minutes: pick(a.minutes, g.minutes),
    skills: a.skills?.length ? a.skills : g.skills,
    feelsLike: pick(a.feelsLike, g.feelsLike),
    featured: !!a.featured,
    badgeKinds: a.badges?.length ? a.badges : null,
    grades: audience === 'teachers' ? teachers?.grades || [] : [],
    when: audience === 'parents' ? parents?.when || [] : [],
  }
}

/** Is the game listed for this audience? (Its `show` switch, and the shared `hidden` switch.) */
export const shownTo = (g: Pick<GameFacts, 'hidden' | 'teachers' | 'parents'>, audience: Audience) =>
  !g.hidden && !!(audience === 'teachers' ? g.teachers?.show : g.parents?.show)

export type Band = { label: string; from: number; to: number }

/** Parents "Age" filter. A game matches every band its age range overlaps. */
export const PARENT_AGE_BANDS: Band[] = [
  { label: 'Ages 4-5', from: 4, to: 5 },
  { label: 'Ages 6-8', from: 6, to: 8 },
  { label: 'Ages 9-11', from: 9, to: 11 },
]

/**
 * Teachers grades expressed as ages. The site no longer derives grades from age: teachers.grades is
 * set by hand. This table is only a starting point, used once by the migration and the seed.
 */
export const TEACHER_GRADE_BANDS: Band[] = [
  { label: 'K-1', from: 5, to: 7 },
  { label: '2-3', from: 7, to: 9 },
  { label: '4-5', from: 9, to: 11 },
]

export const TEACHER_FEELS = ['a game', 'math'] as const
export const ALSO_OPTIONS = ['No reading needed', 'Together'] as const

export const overlaps = (g: Pick<GameFacts, 'ageFrom' | 'ageTo'>, band: Band) => g.ageFrom <= band.to && g.ageTo >= band.from

export const ageBands = (g: Pick<GameFacts, 'ageFrom' | 'ageTo'>, bands: Band[]) =>
  bands.filter((b) => overlaps(g, b)).map((b) => b.label)

export const parentAgeBands = (g: Pick<GameFacts, 'ageFrom' | 'ageTo'>) => ageBands(g, PARENT_AGE_BANDS)

/** A first guess at teachers.grades from the age range. Migration and seed only; the site uses teachers.grades as is. */
export const gradesFromAge = (g: Pick<GameFacts, 'ageFrom' | 'ageTo'>) => ageBands(g, TEACHER_GRADE_BANDS)

/** Teachers show "Feels like" in lower case ("a game", "math"); Parents show it as stored. */
export const teacherFeel = (g: Pick<GameFacts, 'feelsLike'>) => (g.feelsLike || '').toLowerCase()

/** Parents "Also" filter: No reading needed, and Together when anyone other than Solo can play. */
export const alsoTags = (g: Pick<GameFacts, 'noReading' | 'players'>): string[] => [
  ...(g.noReading ? ['No reading needed'] : []),
  ...(g.players?.some((p) => p !== 'Solo') ? ['Together'] : []),
]

type BadgeFacts = Pick<GameFacts, 'cost' | 'players' | 'minutes' | 'offline' | 'noReading'> & { badgeKinds?: string[] | null }

/**
 * Card badges, in the fixed order cost, players, minutes, Offline, No reading needed. The first one is
 * highlighted by the card. `badgeKinds` (from the audience's badges list) keeps only those kinds; null = all.
 */
export const badges = (g: BadgeFacts): string[] => {
  const all: [BadgeKind, string | null | undefined][] = [
    ['Cost', g.cost],
    ['Players', g.players?.length ? g.players.join(' / ') : null],
    ['Minutes', g.minutes ? `${g.minutes} min` : null],
    ['Offline', g.offline ? 'Offline' : null],
    ['No reading needed', g.noReading ? 'No reading needed' : null],
  ]
  const keep = g.badgeKinds?.length ? new Set(g.badgeKinds.map((k) => k.toLowerCase())) : null
  return all.filter(([kind, label]) => !!label && (!keep || keep.has(kind.toLowerCase()))).map(([, label]) => label as string)
}

/** What the Parents "Thinking skill" filter compares: the skill document's id (its title if it has none). */
export const skillValue = (s: Skill) => s._id || s.title

/** Featured games first, then A to Z. Hidden games are dropped. Use on resolved games (featured is per audience). */
export const sortGames = <T extends { name: string; featured?: boolean | null; hidden?: boolean | null }>(games: T[]): T[] =>
  games
    .filter((g) => !g.hidden)
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || a.name.localeCompare(b.name))

/**
 * The Parents library as the page lists it before any filter: the games shown to parents, with their overrides
 * folded in, featured first then A to Z. The page (components/ParentsView.tsx) and its structured data both use it.
 */
export const parentsLibrary = <T extends GameFacts>(games: T[] | null | undefined): Resolved<T>[] =>
  sortGames((games || []).filter((g) => shownTo(g, 'parents')).map((g) => resolve(g, 'parents')))

/**
 * The Teachers moments as the page lists them: each moment's games shown to teachers, with their overrides folded
 * in, in the moment's own order (set by hand in Studio). Used by components/TeachersView.tsx and its structured data.
 */
type MomentGame<M extends { games?: GameFacts[] | null }> = NonNullable<M['games']>[number]
export const teacherMoments = <M extends { games?: GameFacts[] | null }>(
  moments: M[] | null | undefined,
): (Omit<M, 'games'> & { games: Resolved<MomentGame<M>>[] })[] =>
  (moments || []).map((m) => ({
    ...m,
    games: (m.games || []).filter((g) => shownTo(g, 'teachers')).map((g) => resolve(g as MomentGame<M>, 'teachers')),
  }))

/** Teachers search results: the moments a game is in, "Good for morning warm-up · early finishers". */
export const goodFor = (moments: { title: string; games: { _id: string }[] }[], g: { _id: string }): string =>
  'Good for ' +
  moments
    .filter((m) => m.games.some((x) => x._id === g._id))
    .map((m) => m.title.toLowerCase())
    .join(' · ')

export type FacetKey = 'grade' | 'minutes' | 'feel' | 'age' | 'skill' | 'when' | 'feelsLike' | 'also'

/** The filter values a resolved game matches for one filter group. The views compare against these. */
export function facetValues(g: Resolved<GameFacts>, key: FacetKey): string[] {
  switch (key) {
    case 'grade':
      return g.grades
    case 'minutes':
      // Each game matches its own value only. String() also covers a number left from before the migration.
      return g.minutes ? [String(g.minutes)] : []
    case 'feel':
      return [teacherFeel(g)]
    case 'age':
      return parentAgeBands(g)
    case 'skill':
      return (g.skills || []).map(skillValue)
    // Not a filter on the site since round 12. Kept, with the data, so "When" is easy to bring back.
    case 'when':
      return g.when.map((w) => w._id)
    case 'feelsLike':
      return g.feelsLike ? [g.feelsLike] : []
    case 'also':
      return alsoTags(g)
  }
}

export type FilterGroup = { key: FacetKey; label: string; options: { value: string; label: string }[] }

/** What is ticked on the Parents page, per group. */
export type Selection = Partial<Record<FacetKey, string[]>>

/**
 * Does the game pass the ticked filters? Any ticked option within a group, every group that has one ticked.
 * `skip` leaves one group out, which is how a group counts its own options.
 */
export const matchesSelection = (g: Resolved<GameFacts>, groups: FilterGroup[], sel: Selection, skip?: FacetKey) =>
  groups.every((gr) => {
    const chosen = sel[gr.key]
    if (gr.key === skip || !chosen?.length) return true
    const values = facetValues(g, gr.key)
    return chosen.some((v) => values.includes(v))
  })

/** The number beside a filter option: the games that have it and pass what is ticked in the other groups. */
export const optionCount = (games: Resolved<GameFacts>[], groups: FilterGroup[], sel: Selection, key: FacetKey, value: string) =>
  games.filter((g) => facetValues(g, key).includes(value) && matchesSelection(g, groups, sel, key)).length

const opts = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }))

/** Teachers filter groups (all derived, nothing from the CMS). */
export const TEACHER_GROUPS: FilterGroup[] = [
  { key: 'grade', label: 'Grade', options: opts(GRADES) },
  { key: 'minutes', label: 'Minutes', options: opts(MINUTES) },
  { key: 'feel', label: 'Feels like', options: opts(TEACHER_FEELS) },
]

/** In the Parents sidebar (round 18), a group with more options than this starts collapsed, with a "Show all" button. */
export const COLLAPSE_OVER = 5

/** How many options a collapsed group shows first. The "Show all" button comes right after them. */
export const COLLAPSED_COUNT = 4

/** Does the group start collapsed in the sidebar? */
export const collapsible = (options: readonly unknown[]) => options.length > COLLAPSE_OVER

/**
 * The options a collapsed group shows: its first four, plus any ticked option beyond them, in the group's own order.
 * A ticked option is never hidden. A group that is not collapsible shows them all.
 */
export const collapsedOptions = <T extends { value: string }>(options: readonly T[], ticked: readonly string[] = []): T[] =>
  collapsible(options) ? options.filter((o, i) => i < COLLAPSED_COUNT || ticked.includes(o.value)) : [...options]

/** What a group's options are called, for the "Show all" button's screen-reader name ("Show all 9 thinking skills"). */
export const optionsNoun = (g: Pick<FilterGroup, 'key' | 'label'>) => (g.key === 'skill' ? 'thinking skills' : `${g.label.toLowerCase()} options`)

/**
 * Parents filter groups: Age, Thinking skill, Feels like, Also. "Thinking skill" lists the skill documents
 * in the order given (the CMS `order`), leaving out a skill that none of `games` has. `games` are the
 * games the Parents page shows, resolved for parents, so a parents-only skills override counts.
 */
export const parentGroups = (skills: { _id: string; title: string }[], games: Pick<GameFacts, 'skills'>[]): FilterGroup[] => {
  const used = new Set(games.flatMap((g) => (g.skills || []).map(skillValue)))
  return [
    { key: 'age' as const, label: 'Age', options: opts(PARENT_AGE_BANDS.map((b) => b.label)) },
    { key: 'skill' as const, label: 'Thinking skill', options: skills.filter((s) => used.has(s._id)).map((s) => ({ value: s._id, label: s.title })) },
    { key: 'feelsLike' as const, label: 'Feels like', options: opts(FEELS) },
    { key: 'also' as const, label: 'Also', options: opts(ALSO_OPTIONS) },
  ].filter((g) => g.options.length > 0)
}
