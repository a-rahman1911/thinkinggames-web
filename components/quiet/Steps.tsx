'use client'

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { ShareIcon } from '../saved/SavedList'
import { ABOVE_PHONE, SIDEBAR } from '@/lib/breakpoints'
import { headerTexts, stepTexts, stepTicks, type StepsLayout, type TopFields, type Visit } from '@/lib/quiet'
import { SAVE_LABEL, SEND_LABEL } from '@/lib/saved'
import type { Audience } from '@/lib/audience'

type Props = { audience: Audience; page?: TopFields | null; visit: Visit; listed: number }

/**
 * The three steps in a row: at the top of "Steps as one line" and "Search in the middle", where a thin line joins each to
 * the next, and in place of the subline in "Games first" while "Show the three steps" is on. They are instructions, not
 * buttons: plain text, nothing to press.
 */
export function Steps({ layout, audience, page, visit, listed }: Props & { layout: StepsLayout }) {
  const ref = useRef<HTMLOListElement>(null)
  const ticks = stepTicks(layout, audience, visit, listed)
  const line = layout !== 'gamesFirst'
  const texts = stepTexts(layout, audience, page)
  useFit(ref, line && texts.join('|'), onOneRow)
  return (
    // role="list": Safari drops list semantics from a list styled with list-style:none.
    <ol ref={ref} className={`q-steps${line ? ' steps-line' : ''}${listed ? ' q-ready' : ''}`} role="list">
      {texts.map((text, i) => (
        <li key={i}>
          <Num n={i + 1} done={ticks[i]} />
          <span>
            {text}
            {ticks[i] && <Done />}
          </span>
        </li>
      ))}
    </ol>
  )
}

/**
 * The top of "Steps are the header" (round 29): a small line, the headline is the caller's, and the steps as three boxes,
 * the second and third with a picture of the button to look for. One box with three rows, and no pictures, on phones and
 * where a box's text would take more than three lines.
 */
export function StepBoxes({ audience, page, visit, listed }: Props) {
  const ref = useRef<HTMLOListElement>(null)
  const ticks = stepTicks('stepsHeader', audience, visit, listed)
  const { steps } = headerTexts(audience, page)
  useFit(ref, steps.map((s) => s.title + s.text).join('|'), shortTexts)
  const pictures = [null, <span className="btn-save">{SAVE_LABEL}</span>, <span className="saved-send"><ShareIcon size={14} />{SEND_LABEL}</span>]
  return (
    <ol ref={ref} className="step-boxes" role="list">
      {steps.map((s, i) => (
        <li key={i}>
          <Num n={i + 1} done={ticks[i]} />
          <strong>
            {s.title}
            {ticks[i] && <Done />}
          </strong>
          <p>{s.text}</p>
          {/* A picture of the real button: not one itself, and nothing for a screen reader. */}
          {pictures[i] && (
            <div className="step-picture" aria-hidden="true">
              {pictures[i]}
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}

const Num = ({ n, done }: { n: number; done: boolean }) => <span className={`q-num${done ? ' done' : ''}`}>{done ? <Tick /> : n}</span>
const Done = () => <span className="sr-only"> (done)</span>

const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 13 4.5 4.5L19 7" />
  </svg>
)

/** All the steps are on one row, each on one line. */
const onOneRow = (list: HTMLElement) => {
  if (!window.matchMedia(ABOVE_PHONE).matches) return false
  const items = [...list.children] as HTMLElement[]
  return items.every((li) => li.offsetTop === items[0].offsetTop && li.offsetHeight === items[0].offsetHeight && (li.lastElementChild as HTMLElement).getClientRects()[0].height < 32)
}

/** From 861px always; below, while every box's text is three lines or fewer. */
const shortTexts = (list: HTMLElement) =>
  window.matchMedia(SIDEBAR).matches || [...list.querySelectorAll('p')].every((p) => p.offsetHeight <= 3.5 * parseFloat(getComputedStyle(p).lineHeight))

/**
 * Whether the texts, which come from Studio, fit the wide form, as `data-fit` "yes" or "no" for app/globals.css. `texts` false: nothing to
 * fit. Measured in the wide form, before the page is painted, and again when the list's width or the font changes. Until then (the
 * server's page) the stylesheet goes by the screen's width alone, which is right for the default texts.
 */
function useFit(ref: RefObject<HTMLElement | null>, texts: string | false, test: (list: HTMLElement) => boolean): void {
  useLayoutEffect(() => {
    const list = ref.current
    if (!list || !texts) return
    const measure = () => {
      list.dataset.fit = 'yes'
      list.dataset.fit = test(list) ? 'yes' : 'no'
    }
    let width = list.clientWidth
    measure()
    const sizes = new ResizeObserver(() => {
      if (list.clientWidth === width) return
      width = list.clientWidth
      measure()
    })
    sizes.observe(list)
    let live = true
    document.fonts?.ready.then(() => live && measure())
    return () => {
      live = false
      sizes.disconnect()
    }
  }, [texts])
}
