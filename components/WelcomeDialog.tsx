'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Highlight } from './Highlight'
import { toPersona, track, whenTracking } from '@/lib/analytics'
import { audiencePath, rememberAudience } from '@/lib/audience'
import type { WelcomePopup } from '@/sanity/types'

const MASCOT = { teachers: 'mascot-teacher.svg', parents: 'mascot-parent.svg' } as const

/**
 * The welcome pop-up on `/`, over the Parents page (its children). It is open in the server-rendered HTML.
 * "I'm a teacher" goes to /teachers; "I'm a parent" closes it and stays, with the URL changed to /parents.
 * Both remember the choice. Closing it any other way remembers nothing, so it is back on the next visit to `/`.
 * While it is open the page behind is inert and does not scroll (the scroll lock is CSS: body:has(.welcome-backdrop)).
 * The cookie banner (round 14) stays usable over it: it is not inert, and the Tab key goes round the pop-up and the banner together.
 * Both choices keep the address's query string (round 21), so an ad's `utm_…`, `gclid` and `fbclid` survive.
 */
export function WelcomeDialog({ popup, children }: { popup: NonNullable<WelcomePopup>; children: React.ReactNode }) {
  const [open, setOpen] = useState(true)
  const dialogRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  // The address's query string, for the Teachers link (round 21). Read after the first render, so the server's HTML
  // and the browser's first render are the same.
  const [search, setSearch] = useState('')
  useEffect(() => setSearch(window.location.search), [])

  // `method` is how it was closed without a choice (×, Esc or the backdrop): the `welcome_popup_dismissed` event.
  const close = (method?: 'close' | 'escape' | 'backdrop') => {
    if (method) track('welcome_popup_dismissed', { method })
    setOpen(false)
    // The page is still inert until the next render, so wait for it before moving focus there.
    requestAnimationFrame(() => pageRef.current?.focus({ preventScroll: true }))
  }

  // `welcome_popup_shown`: once per page load, while it is open and tracking is on. For a visitor who has not
  // chosen about cookies yet, that is the moment they accept, if the pop-up is still open then.
  const shownSent = useRef(false)
  useEffect(() => {
    if (!open) return
    return whenTracking(() => {
      if (shownSent.current) return
      shownSent.current = true
      track('welcome_popup_shown')
    })
  }, [open])

  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.focus({ preventScroll: true })
    // The footer sits outside this component (in the site layout), so it is made inert here.
    const footer = document.querySelector<HTMLElement>('.ftr')
    if (footer) footer.inert = true
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close('escape')
        return
      }
      if (e.key !== 'Tab') return
      // The loop: the pop-up's own links and buttons, then the cookie banner's while it is showing. The banner
      // sits elsewhere in the page, so every step is made here instead of being left to the browser.
      const list = [...dialog.querySelectorAll<HTMLElement>('a[href], button'), ...document.querySelectorAll<HTMLElement>('.consent a[href], .consent button')]
      if (!list.length) return
      e.preventDefault()
      const i = list.indexOf(document.activeElement as HTMLElement)
      const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i === list.length - 1 ? 0 : i + 1
      list[next].focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (footer) footer.inert = false
    }
  }, [open])

  return (
    <>
      <div ref={pageRef} className="welcome-page" tabIndex={-1} inert={open}>
        {children}
      </div>
      {open && (
        <div className="welcome-backdrop" onClick={(e) => e.target === e.currentTarget && close('backdrop')}>
          <div ref={dialogRef} className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title" tabIndex={-1}>
            <button type="button" className="welcome-close" aria-label="Close" onClick={() => close('close')}>
              <span aria-hidden="true">×</span>
            </button>
            <img className="welcome-logo" src="/brand/logo-horizontal.svg" alt="Thinking Games Initiative" />
            {popup.label && <p className="welcome-label">{popup.label}</p>}
            <h2 id="welcome-title">
              <Highlight text={popup.headline} highlight={popup.highlight} />
            </h2>
            {popup.subline && <p className="welcome-intro">{popup.subline}</p>}
            {!!popup.panels?.length && (
              <div className="choices">
                {popup.panels.map((p) => (
                  <Link
                    key={p.persona}
                    href={audiencePath(p.persona, search)}
                    className={`choice ${p.persona}`}
                    onClick={(e) => {
                      rememberAudience(p.persona)
                      track('persona_selected', { persona: toPersona(p.persona), method: 'popup' })
                      if (p.persona !== 'parents') return
                      // Already on the Parents page: stay, and only change the address.
                      e.preventDefault()
                      window.history.replaceState(null, '', audiencePath('parents', window.location.search))
                      close()
                    }}
                  >
                    {p.eyebrow && <span className="choice-label">{p.eyebrow}</span>}
                    {p.title && <span className="choice-title">{p.title}</span>}
                    {p.cta && <span className="choice-cta">{p.cta} →</span>}
                    <img src={`/brand/${MASCOT[p.persona]}`} alt="" className="choice-mascot" />
                  </Link>
                ))}
              </div>
            )}
            {popup.note && <p className="welcome-note">{popup.note}</p>}
          </div>
        </div>
      )}
    </>
  )
}
