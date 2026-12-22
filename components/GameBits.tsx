import { GameLink } from './GameLink'
import type { CardWhere } from '@/lib/analytics'
import { badges } from '@/lib/derive'
import { siteName } from '@/lib/site'
import { urlFor } from '@/sanity/client'
import type { AudienceGame, SanityImage } from '@/sanity/types'

const hasAsset = (img?: SanityImage | null): img is SanityImage => !!(img as { asset?: unknown } | null | undefined)?.asset

/**
 * A game's card picture: a square `w` CSS pixels wide, requested at 2x. It is the icon if the game has one,
 * otherwise the 16:10 image cropped to a square around its hotspot.
 */
export function GameImage({ image, icon, w }: { image?: SanityImage | null; icon?: SanityImage | null; w: number }) {
  const picture = hasAsset(icon) ? icon : image
  return (
    <div className="thumb">
      {picture && (
        <img src={urlFor(picture).width(w * 2).height(w * 2).fit('crop').url()} alt={picture.alt || ''} width={w} height={w} loading="lazy" />
      )}
    </div>
  )
}

/** The widths Sanity is asked for: 2x the tile on phones, on computers, and on tablets. */
const LARGE = [360, 560, 760]
/** How wide a tile is, a little rounded up. The grid is in app/globals.css, "Search in the middle". */
const LARGE_SIZES = '(min-width: 1100px) min(21vw, 276px), (min-width: 860px) 29vw, (min-width: 641px) 44vw, 46vw'

/** The same picture as `GameImage`, as big as a tile of "Search in the middle" (round 28). */
export function LargeGameImage({ image, icon, loading }: { image?: SanityImage | null; icon?: SanityImage | null; loading: 'eager' | 'lazy' }) {
  const picture = hasAsset(icon) ? icon : image
  const src = (w: number) => urlFor(picture!).width(w).height(w).fit('crop').url()
  return (
    <div className="thumb">
      {/* `loading` and `sizes` come first: a browser may start the download as soon as it has a source. */}
      {picture && <img loading={loading} sizes={LARGE_SIZES} srcSet={LARGE.map((w) => `${src(w)} ${w}w`).join(', ')} src={src(560)} alt={picture.alt || ''} width={276} height={276} />}
    </div>
  )
}

/** Small tags on a card. The first one is highlighted. */
export function Badges({ badges }: { badges?: string[] }) {
  if (!badges?.length) return null
  return (
    <>
      {badges.map((b, i) => (
        <span key={b} className={`tag${i === 0 ? ' first' : ''}`}>
          {b}
        </span>
      ))}
    </>
  )
}

/**
 * The small capital line above a game's name that says where the game lives: "On PBS KIDS".
 * Put it AFTER the name in the markup: CSS (`order:-1`) moves it above, so the name is still the first
 * thing a screen reader meets in the card. With no site name known it renders nothing.
 */
export function GameSite({ game }: { game: { url?: string | null; site?: string | null } }) {
  const site = siteName(game)
  return site ? <p className="game-site">On {site}</p> : null
}

/**
 * A game's thinking skills, in the game's order, with a round dot between them (drawn in CSS, not typed).
 * A list, so a screen reader announces "Thinking skills" and then each skill. One component for the
 * Parents card and the Teachers row. Renders nothing for a game with no skills.
 */
export function Skills({ skills }: { skills?: { title: string }[] | null }) {
  if (!skills?.length) return null
  return (
    // role="list": Safari drops list semantics from a list styled with list-style:none.
    <ul className="skills" role="list" aria-label="Thinking skills">
      {skills.map((s) => (
        <li key={s.title}>{s.title}</li>
      ))}
    </ul>
  )
}

/**
 * A game as the Parents library shows it. The library and the Game block of an Ideas article both render
 * this one component, so the two cannot drift apart. `save` is the library's Save button, when it has one.
 * `where` is the card's place, for the `card_clicked` event. `card` and `nudge` (round 27) are for the nudge in "Games
 * first": the card's key (lib/quiet.ts), and the nudge itself while this card shows it.
 */
export function ParentGameCard({ game: g, save, where, card, nudge }: { game: AudienceGame; save?: React.ReactNode; where: CardWhere; card?: string; nudge?: React.ReactNode }) {
  const play = <GameLink game={g} className="btn-play" label="Play" where={where} card={card} />
  return (
    <article className="card">
      <div className="card-top">
        <GameImage image={g.image} icon={g.icon} w={120} />
        <div className="card-text">
          <h3>{g.name}</h3>
          <GameSite game={g} />
          {g.subtitle && <p className="card-tagline">{g.subtitle}</p>}
          <Skills skills={g.skills} />
        </div>
      </div>
      {nudge}
      <div className="card-foot">
        <div className="tags">
          <Badges badges={badges(g)} />
        </div>
        {save ? (
          <div className="card-actions">
            {save}
            {play}
          </div>
        ) : (
          play
        )}
      </div>
    </article>
  )
}

/**
 * A game as the Teachers page shows it, in a moment and in search results. Also the Game block of an
 * Ideas article for teachers. `meta` is the "Good for …" line of a search result; `save` is the page's Save
 * button, when it has one. `card` and `nudge` as on the Parents card.
 */
export function TeacherGameRow({
  game,
  meta,
  save,
  where,
  card,
  nudge,
}: {
  game: AudienceGame
  meta?: string
  save?: React.ReactNode
  where: CardWhere
  card?: string
  nudge?: React.ReactNode
}) {
  const open = <GameLink game={game} className="btn-open" label="Open game" where={where} card={card} />
  return (
    <article className="row">
      <div className="row-top">
        <GameImage image={game.image} icon={game.icon} w={112} />
        <div className="row-text">
          <div className="row-name">{game.name}</div>
          <GameSite game={game} />
          {game.subtitle && <div className="row-tagline">{game.subtitle}</div>}
          {meta && <span className="meta">{meta}</span>}
          <Skills skills={game.skills} />
        </div>
      </div>
      {nudge}
      <div className="row-foot">
        <div className="row-badges">
          <Badges badges={badges(game)} />
        </div>
        {save ? (
          <div className="card-actions">
            {save}
            {open}
          </div>
        ) : (
          open
        )}
      </div>
    </article>
  )
}
