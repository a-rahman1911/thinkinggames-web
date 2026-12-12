'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { choose, closeSettings, focusAfterClose, initConsent, useConsent } from './store'
import type { AdIds } from '@/lib/ad-ids'
import { pageShown, type BannerSetup, type Choice, type TrackingTexts } from '@/lib/analytics'

/** Round 22: with asking off, "Cookie settings" says this for a visitor who has not chosen, where it would say "Your choice now: …". */
export const TRACKING_ON_LINE = 'Tracking is on unless you decline.'

/**
 * The cookie banner (round 14). It is on the page only while "Turn on tracking" is switched on in Studio.
 *
 * It shows by itself until the visitor chooses, and again from "Cookie settings" in the footer, where it also says
 * what the choice is now. A browser that sends Global Privacy Control counts as having declined: the banner never
 * shows by itself there, and from "Cookie settings" it explains why and offers no Accept.
 *
 * Round 22, `setup` from Studio:
 * - "Ask with a cookie banner first" off: it never shows by itself. "Cookie settings" still opens it; a visitor who has
 *   not chosen sees `TRACKING_ON_LINE`, with Accept shown as the current choice. Decline stops tracking at once.
 * - "Banner design" `bar`: from 641px up it is a bar across the bottom of the screen, and while it shows by itself
 *   Accept is filled (at every width). Up to 640px it is the card, as before. While the bar is up, the page gets
 *   bottom padding of its height (`--consent-h`), so the end of the footer can still be reached.
 * - "Count how the cookie banner is answered": see lib/banner-tally.ts (the store does the counting).
 *
 * It is not a dialog: it does not dim the page, trap focus or block scrolling. It sits first in the page, so it is
 * the first thing the Tab key reaches, and it stays usable while the welcome pop-up is open (see WelcomeDialog).
 *
 * `ads` (round 21): the Google tag's and the Meta Pixel's IDs from Studio, passed on to lib/analytics. Nothing shows.
 */
export function ConsentBanner({ texts, ads, setup }: { texts: TrackingTexts; ads: AdIds; setup: BannerSetup }) {
  const { consent, settings } = useConsent()
  const ref = useRef<HTMLElement>(null)
  const pathname = usePathname()
  const bar = setup.style === 'bar'
  const visible = consent.mode !== 'off' && (consent.banner || settings)

  // The IDs and the settings are the page's from the server; they do not change while it is open.
  useEffect(() => initConsent(ads, setup), [])

  // Each page shown: one "$pageview" line in the console in the review mode (on the real site PostHog counts pages
  // itself), and (round 21) one page view for the Google tag and the Meta Pixel on a move between pages.
  useEffect(() => pageShown(), [pathname, consent.capture])

  // Opened from "Cookie settings": focus moves to the banner. Opened by itself: focus is left alone.
  useEffect(() => {
    if (settings) ref.current?.focus({ preventScroll: true })
  }, [settings])

  // The bar's height, for the CSS that keeps the page clear of it (app/globals.css, "Cookie banner").
  useLayoutEffect(() => {
    const el = ref.current
    if (!bar || !visible || !el) return
    const root = document.documentElement
    const measure = () => root.style.setProperty('--consent-h', `${Math.ceil(el.getBoundingClientRect().height)}px`)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => {
      watch.disconnect()
      root.style.removeProperty('--consent-h')
    }
  }, [bar, visible])

  if (!visible) return null

  const close = () => {
    closeSettings()
    focusAfterClose()
  }
  const pick = (choice: Choice) => {
    const reopened = settings
    choose(choice)
    if (reopened || document.querySelector('.welcome')) focusAfterClose()
  }
  // In "Cookie settings" the current choice is filled and ticked; pressing it again keeps it and closes the banner.
  // With asking off and no choice yet, Accept is shown as the current choice (tracking is on), and pressing it writes it.
  const current = settings ? consent.choice || (consent.askFirst ? null : 'accepted') : null
  // The bar, showing by itself: Accept is filled (not ticked), Decline stays outlined.
  const primary = bar && consent.banner && !current
  const button = (choice: Choice, label: string, ticked: string) => (
    <button
      type="button"
      className={primary && choice === 'accepted' ? 'consent-primary' : undefined}
      aria-pressed={settings && current ? current === choice : undefined}
      onClick={() => (consent.choice === choice ? close() : pick(choice))}
    >
      {current === choice ? `✓ ${ticked}` : label}
    </button>
  )

  return (
    <section
      ref={ref}
      className={bar ? 'consent consent-wide' : 'consent'}
      aria-label="Cookies"
      tabIndex={-1}
      onKeyDown={(e) => {
        // Esc closes it only when it was opened from "Cookie settings". It never counts as a choice.
        if (e.key !== 'Escape' || !settings) return
        e.stopPropagation()
        close()
      }}
    >
      <div className="consent-copy">
        <p className="consent-text">
          {consent.gpc ? texts.gpcText : texts.text} <Link href="/privacy">Privacy policy</Link>
        </p>
        {!consent.gpc && current && <p className="consent-now">{consent.choice ? `Your choice now: ${consent.choice}.` : TRACKING_ON_LINE}</p>}
      </div>
      {consent.gpc ? (
        <div className="consent-actions">
          <button type="button" className="consent-close" onClick={close}>
            Close
          </button>
        </div>
      ) : (
        <div className="consent-actions">
          {button('accepted', texts.acceptLabel, 'Accepted')}
          {button('declined', texts.declineLabel, 'Declined')}
        </div>
      )}
    </section>
  )
}
