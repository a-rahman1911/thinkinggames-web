'use client'

import { useMemo, useState } from 'react'
import { useSearchPerformed } from '../library-hooks'
import type { SavedListData } from '../saved/load'
import { NO_CARDS, notePicked, useListVisit } from './visit'
import { track } from '@/lib/analytics'
import { TEACHER_GROUPS, matchesSelection, sortGames, teacherMoments, type FacetKey, type Selection } from '@/lib/derive'
import { cardKey, firstTab } from '@/lib/quiet'
import type { TeachersData } from '@/sanity/types'

/**
 * The Teachers moments with their search, filters, saved list and nudge, for "Quiet line" and "Search in the middle"
 * (taken out of ./QuietTeachers.tsx in round 28).
 */
export function useTeachersGames(data: TeachersData, savedList: SavedListData | undefined) {
  const groups = TEACHER_GROUPS
  const moments = useMemo(() => teacherMoments(data.moments), [data.moments])
  const allGames = useMemo(() => sortGames([...new Map(moments.flatMap((m) => m.games.map((g) => [g._id, g] as const))).values()]), [moments])

  const [open, setOpen] = useState(() => firstTab(data.page?.defaultOpen, moments.length))
  const [query, setQuery] = useState('')
  const [sel, setSel] = useState<Selection>({})

  const q = query.trim().toLowerCase()
  const moment = moments[open]
  const named = useMemo(() => (q ? allGames.filter((g) => g.name.toLowerCase().includes(q)) : []), [allGames, q])
  // While searching: the games that match, from every moment. Otherwise the chosen moment's.
  const shown = useMemo(() => (q ? named : moment?.games || []).filter((g) => matchesSelection(g, groups, sel)), [q, named, moment, groups, sel])
  useSearchPerformed(query, q ? shown.length : 0)

  const nudgeable = useMemo(() => (q ? NO_CARDS : new Map(shown.map((g) => [cardKey(moment?._id, g), g]))), [q, shown, moment])
  const list = useListVisit('teachers', allGames, savedList, nudgeable)

  // One choice per group. `results_count` is counted as in the other layouts: the search results while searching,
  // otherwise every game that is in a moment.
  const toggle = (group: FacetKey, value: string) => {
    const selected = !sel[group]?.includes(value)
    const next = { ...sel, [group]: selected ? [value] : [] }
    setSel(next)
    const gr = groups.find((g) => g.key === group)
    track('filter_applied', {
      page: 'teachers',
      group: gr?.label,
      value: gr?.options.find((o) => o.value === value)?.label,
      selected,
      results_count: (q ? named : allGames).filter((g) => matchesSelection(g, groups, next)).length,
    })
  }
  const pick = (i: number) => {
    if (i === open) return
    setOpen(i)
    notePicked()
    track('moment_opened', { moment: moments[i].title, position: i + 1 })
  }
  return { ...list, moments, open, pick, moment, allGames, named, shown, q, query, setQuery, filters: { groups, sel, toggle }, clear: () => setSel({}) }
}
