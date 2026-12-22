'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GameImage } from '../GameBits'
import { GameLink } from '../GameLink'
import { useMedia } from '../useMedia'
import type { SavedGame } from './load'
import { readSaved, useSaved, writeSaved } from './store'
import { track, whenTracking } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import {
  LIST_PARAM,
  MAX_LINK,
  SHARE_TITLE,
  countLabel,
  emailHref,
  knownIds,
  listUrl,
  mergeIds,
  parseListParam,
  shareText,
  type SavedAudience,
  type ShareMethod,
} from '@/lib/saved'

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])'
const ACCENT = {
  teachers: { '--accent': 'var(--teacher)', '--accent-light': 'var(--teacher-light)' },
  parents: { '--accent': 'var(--parent)', '--accent-light': 'var(--parent-light)' },
} as Record<SavedAudience, React.CSSProperties>

/**
 * Round 25: "Share list" opens the share sheet on touch devices that have one (`navigator.share` and a coarse
 * pointer), the same rule as since round 8. Everywhere else it copies the link, and "Email this list" shows under it.
 */
const hasShareSheet = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches

/** An arrow up out of a tray. */
const ShareIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
)

const MailIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
  </svg>
)

/**
 * Saved list (test, round 8): the tray at the bottom of the screen and the drawer it opens. Mounted once per
 * page, and only when the feature is on. `games` are the games as the current page shows them; `all` are
 * every game's shared values, for a saved game this page does not list.
 *
 * The drawer has two modes. "mine" is the visitor's own list. "shared" is a list from a link
 * (/teachers?list=… or /parents?list=…): it opens by itself and leaves the visitor's own list alone
 * until they press "Add all to my list".
 *
 * Round 25: the footer of "mine" has "Share list" and, on computers, "Email this list" (it was "Copy link to this
 * list" and "Copy as text").
 *
 * Round 26, `send` (the quiet layout, and since round 27 "Games first" with the steps on): the tray also has "Send to
 * yourself", which is the drawer's share sheet where there is one and its email everywhere else. On phones the count is
 * the button that opens the drawer.
 */
export function SavedList({ audience, games, all, send = false }: { audience: SavedAudience; games: SavedGame[]; all: SavedGame[]; send?: boolean }) {
  const { ids, available } = useSaved()
  // The page's own values win over the shared ones.
  const byId = useMemo(() => new Map([...all, ...games].map((g) => [g._id, g])), [all, games])
  // Ids that no longer match a game are dropped: never shown, never counted, and gone at the next change.
  const mine = useMemo(() => knownIds(ids, (id) => byId.has(id)), [ids, byId])

  const [mode, setMode] = useState<'mine' | 'shared' | null>(null)
  const [shared, setShared] = useState<string[]>([])
  // "Link copied ✓" is showing; the link the browser would not copy, shown in a field to copy by hand.
  const [done, setDone] = useState(false)
  const [blocked, setBlocked] = useState<string | null>(null)
  // Share sheet or not, decided in the browser each time the drawer opens, so both buttons agree. Null until then.
  // (With `send`: also when the page loads, for the tray.)
  const [sheet, setSheet] = useState<boolean | null>(null)
  const [announce, setAnnounce] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const trayRef = useRef<HTMLButtonElement>(null)
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  const dropParam = () => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has(LIST_PARAM)) return
    url.searchParams.delete(LIST_PARAM)
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }

  const close = () => {
    setMode(null)
    setBlocked(null)
    setDone(false)
    dropParam()
    // The tray comes back with the next render; return focus to its button if it is there.
    requestAnimationFrame(() => trayRef.current?.focus({ preventScroll: true }))
  }

  // A shared link opens the drawer in "shared" mode. Only on /teachers and /parents: `/` is the welcome page.
  const checkedLink = useRef(false)
  useEffect(() => {
    if (checkedLink.current || !available) return
    checkedLink.current = true
    if (window.location.pathname.replace(/\/+$/, '') !== `/${audience}`) return
    const list = knownIds(parseListParam(new URLSearchParams(window.location.search).get(LIST_PARAM)), (id) => byId.has(id))
    if (list.length) {
      setShared(list)
      setMode('shared')
    } else dropParam()
  }, [available, audience, byId])

  // `saved_list_shared_opened` (round 14): once, while the shared view shows. A visitor who has not chosen about
  // cookies yet is counted at the moment they accept, if the shared view is still showing.
  const sharedSent = useRef(false)
  useEffect(() => {
    if (mode !== 'shared') return
    return whenTracking(() => {
      if (sharedSent.current) return
      sharedSent.current = true
      track('saved_list_shared_opened', { count: shared.length })
    })
  }, [mode, shared.length])

  // While the drawer is open: focus moves in and is trapped, Esc closes it, and the page behind is inert.
  // (That it does not scroll is CSS: body:has(.saved-backdrop).) Same approach as WelcomeDialog.
  const open = mode !== null
  // Before the drawer is painted, so "Email this list" does not flash on phones. The drawer only renders in the
  // browser (it opens on a click or from the address), so the server never has to guess.
  useLayoutEffect(() => {
    if (open || send) setSheet(hasShareSheet())
  }, [open, send])
  const wide = useMedia(ABOVE_PHONE, true)
  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.focus({ preventScroll: true })
    const behind = [...document.querySelectorAll<HTMLElement>('.page, .ftr')].filter((el) => !el.inert)
    behind.forEach((el) => (el.inert = true))
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab') return
      const list = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (!list.length) return
      const i = list.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey && i <= 0) {
        e.preventDefault()
        list[list.length - 1].focus()
      } else if (!e.shiftKey && (i === -1 || i === list.length - 1)) {
        e.preventDefault()
        list[0].focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      behind.forEach((el) => (el.inert = false))
    }
  }, [open])

  // The count is announced politely when it changes, but not when the page loads with a list already saved.
  const count = mine.length
  const settled = useRef<number | null>(null)
  useEffect(() => {
    const t = setTimeout(() => (settled.current = knownIds(readSaved(), (id) => byId.has(id)).length), 0)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (settled.current === null || settled.current === count) return
    settled.current = count
    setAnnounce(count ? `${countLabel(count)} on your list` : 'Your list is empty')
  }, [count])

  // "Link copied ✓" goes back to "Share list" after 1.6 seconds.
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(false), 1600)
    return () => clearTimeout(t)
  }, [done])

  // The clipboard was blocked: the link is shown in a field, selected and ready to copy by hand.
  useEffect(() => {
    if (!blocked) return
    fieldRef.current?.focus()
    fieldRef.current?.select()
  }, [blocked])

  if (!available) return null

  const rows = (mode === 'shared' ? shared : mine).map((id) => byId.get(id)).filter((g): g is SavedGame => !!g)
  const allSaved = shared.every((id) => mine.includes(id))

  // The games the link holds (the first MAX_LINK), for the share message and the email.
  const linked = rows.slice(0, MAX_LINK)
  const url = mode !== 'shared' && mine.length ? listUrl(window.location.origin, audience, mine) : ''
  // `from` (round 26): the drawer's buttons or the tray's.
  const sent = (method: ShareMethod) => track('saved_list_link_copied', { count: mine.length, method, from: open ? 'drawer' : 'bar' })

  const share = async () => {
    // The share sheet; closing it sends nothing. Any other failure copies the link instead.
    if (sheet) {
      try {
        await navigator.share({ title: SHARE_TITLE, text: shareText(linked.map((g) => g.name)), url })
        sent('share')
        return
      } catch (e) {
        if ((e as { name?: string } | null)?.name === 'AbortError') return
      }
    }
    // Counted whether the browser copies it or shows it in the field below to be copied by hand.
    sent('link')
    try {
      await navigator.clipboard.writeText(url)
      setBlocked(null)
      setDone(true)
    } catch {
      setDone(false)
      setBlocked(url)
      // From the tray: the field to copy from is in the drawer.
      if (!open) setMode('mine')
    }
  }
  const view = () => {
    setMode('mine')
    track('saved_list_opened', { count })
  }

  // After a button removes itself (×, Clear list, Add all), focus goes back to the drawer.
  const refocus = () => dialogRef.current?.focus({ preventScroll: true })
  const remove = (id: string) => {
    writeSaved(mine.filter((x) => x !== id))
    setBlocked(null)
    refocus()
  }
  const clear = () => {
    writeSaved([])
    setBlocked(null)
    refocus()
  }
  const saveAll = () => {
    writeSaved(mergeIds(mine, shared))
    setMode('mine')
    refocus()
  }

  // The shared list's heading is always the count; your own list says when it is empty.
  const title = rows.length || mode === 'shared' ? countLabel(rows.length) : 'Your list is empty'

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>

      {count > 0 && !open && (
        <div className={send ? 'saved-tray saved-tray-quiet' : 'saved-tray'}>
          <div>
            {send && !wide ? (
              <button ref={trayRef} type="button" className="saved-count" aria-haspopup="dialog" onClick={view}>
                {countLabel(count)} on your list
              </button>
            ) : (
              <span>{countLabel(count)} on your list</span>
            )}
            {send && sheet === true && (
              <button type="button" className="saved-send" onClick={share}>
                <ShareIcon />
                <span aria-live="polite">{done ? 'Link copied ✓' : 'Send to yourself'}</span>
              </button>
            )}
            {send && sheet === false && (
              <a className="saved-send" href={emailHref(linked, url)} onClick={() => sent('email')}>
                <ShareIcon />
                <span>Send to yourself</span>
              </a>
            )}
            {(!send || wide) && (
              <button ref={trayRef} type="button" className={send ? 'saved-view' : undefined} aria-haspopup="dialog" onClick={view}>
                View list
              </button>
            )}
          </div>
        </div>
      )}

      {open &&
        createPortal(
          <div className="saved-backdrop" style={ACCENT[audience]} onClick={(e) => e.target === e.currentTarget && close()}>
            <div ref={dialogRef} className="saved-drawer" role="dialog" aria-modal="true" aria-labelledby="saved-title" tabIndex={-1}>
              <div className="saved-head">
                <div>
                  <p className="saved-label">{mode === 'shared' ? 'Shared with you' : 'Your list'}</p>
                  <h2 id="saved-title">{title}</h2>
                </div>
                <button type="button" className="saved-close" aria-label="Close" onClick={close}>
                  <span aria-hidden="true">×</span>
                </button>
              </div>

              <div className="saved-list">
                {rows.length ? (
                  <ul>
                    {rows.map((g, i) => (
                      <li key={g._id} className="saved-row">
                        <GameImage image={g.image} icon={g.icon} w={56} />
                        <div className="saved-row-text">
                          <div className="saved-row-name">{g.name}</div>
                          {g.subtitle && <div className="saved-row-sub">{g.subtitle}</div>}
                        </div>
                        <div className="saved-row-actions">
                          <GameLink
                            game={g}
                            className="saved-row-open"
                            label={audience === 'teachers' ? 'Open' : 'Play'}
                            where={{ audience, surface: 'saved_list', position: i + 1 }}
                          />
                          {mode === 'mine' && (
                            <button type="button" className="saved-remove" aria-label={`Remove ${g.name}`} onClick={() => remove(g._id)}>
                              <span aria-hidden="true">×</span>
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="saved-empty">Use “+ My list” on any game.</p>
                )}
              </div>

              {mode === 'shared' ? (
                <div className="saved-foot">
                  <button type="button" className="saved-primary" disabled={allSaved} onClick={saveAll}>
                    {allSaved ? 'All on your list ✓' : 'Add all to my list'}
                  </button>
                  <p className="saved-note">Someone sent you these games. Adding them keeps them in this browser.</p>
                </div>
              ) : (
                rows.length > 0 && (
                  <div className="saved-foot">
                    <button type="button" className="saved-primary" onClick={share}>
                      <ShareIcon />
                      <span aria-live="polite">{done ? 'Link copied ✓' : 'Share list'}</span>
                    </button>
                    {sheet === false && (
                      <a className="saved-secondary" href={emailHref(linked, url)} onClick={() => sent('email')}>
                        <MailIcon />
                        <span>Email this list</span>
                      </a>
                    )}
                    {blocked && (
                      <label className="saved-field">
                        <span className="saved-note">This browser did not allow copying. Select the link below and copy it.</span>
                        <textarea ref={fieldRef} readOnly rows={3} value={blocked} onFocus={(e) => e.currentTarget.select()} />
                      </label>
                    )}
                    {rows.length > MAX_LINK && <p className="saved-note">The link holds the first {MAX_LINK} games.</p>}
                    <p className="saved-note saved-foot-line">
                      <span>Your list stays in this browser only.</span>
                      <button type="button" className="link-btn" onClick={clear}>
                        Clear list
                      </button>
                    </p>
                  </div>
                )
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
