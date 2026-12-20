'use client'

import { toPersona, track } from '@/lib/analytics'
import type { Audience } from '@/lib/audience'
import type { Challenge } from '@/sanity/types'

/** Whether the Challenge shows at all: "Show" in Studio, off hides it in both layouts. */
export const showChallenge = (data?: Challenge): data is Challenge => !!data && data.show !== false

/**
 * Where the Challenge is, for the `challenge_clicked` event (round 23): `band` in the classic layout, `list` in the
 * Parents games-first list, `moments` after the Teachers moments.
 */
type Surface = 'band' | 'list' | 'moments'

/**
 * The age (or grade) buttons from Studio. Each opens the Challenge site in a new tab and sends `challenge_clicked`.
 * `audience` is the page they are on (round 14).
 */
function ChallengeButtons({ data, audience, surface, className }: { data: Challenge; audience: Audience; surface: Surface; className: string }) {
  return (
    <>
      {data.buttons?.map((b) => (
        <a
          key={b.label}
          className={className}
          href={b.url}
          target="_blank"
          rel="noopener"
          onClick={() => track('challenge_clicked', { band: b.label, persona: toPersona(audience), external_url: b.url, surface })}
        >
          {b.label}
        </a>
      ))}
    </>
  )
}

/** The classic layout: the dark band above the brands strip, on both pages. */
export function ChallengeBanner({ data, audience }: { data?: Challenge; audience: Audience }) {
  if (!showChallenge(data)) return null

  return (
    <section className="challenge" aria-labelledby="challenge-title">
      <div className="challenge-copy">
        {data.eyebrow && <div className="eyebrow">{data.eyebrow}</div>}
        <h2 id="challenge-title" className="challenge-title">
          {data.title}
        </h2>
        {data.text && <p>{data.text}</p>}
      </div>
      <div className="challenge-actions">
        <ChallengeButtons data={data} audience={audience} surface="band" className="challenge-age" />
      </div>
    </section>
  )
}

/**
 * Round 23, Parents, games first: one card in the grid of games, with the game card's frame in orange. It is not a
 * game: no "+ My list", no `card_clicked`, and not counted in the games. The eyebrow comes after the title in the markup
 * and shows above it (as "On PBS KIDS" on a game card), so the title is the first thing a screen reader meets.
 */
export function ChallengeCard({ data, audience }: { data: Challenge; audience: Audience }) {
  return (
    <article className="card challenge-card" aria-labelledby="challenge-title">
      <div className="card-top">
        <div className="thumb">
          <img src="/brand/mascot-tgi.svg" alt="" width={120} height={120} />
        </div>
        <div className="card-text">
          <h3 id="challenge-title">{data.title}</h3>
          {data.eyebrow && <p className="challenge-eyebrow">{data.eyebrow}</p>}
          {data.text && <p className="card-tagline">{data.text}</p>}
        </div>
      </div>
      {!!data.buttons?.length && (
        <div className="challenge-pills">
          <ChallengeButtons data={data} audience={audience} surface="list" className="challenge-pill" />
        </div>
      )}
    </article>
  )
}

/**
 * Round 23, Teachers, games first: the last row after the moments, with a moment's frame in orange. Not a moment: it
 * does not open or close and has no game count. The buttons sit on the right (under the text up to 640px).
 */
export function ChallengeRow({ data, audience }: { data: Challenge; audience: Audience }) {
  return (
    <section className="challenge-row" aria-labelledby="challenge-title">
      <div className="challenge-row-copy">
        <h3 id="challenge-title" className="moment-title">
          {data.title}
        </h3>
        {data.eyebrow && <p className="challenge-eyebrow">{data.eyebrow}</p>}
        {data.text && <p className="moment-blurb">{data.text}</p>}
      </div>
      {!!data.buttons?.length && (
        <div className="challenge-pills">
          <ChallengeButtons data={data} audience={audience} surface="moments" className="challenge-pill" />
        </div>
      )}
    </section>
  )
}
