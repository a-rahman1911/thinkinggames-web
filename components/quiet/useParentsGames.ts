'use client'

import { useMemo, useState } from 'react'
import type { SavedListData } from '../saved/load'
import { NO_CARDS, noteFiltered, useListVisit } from './visit'
import { track } from '@/lib/analytics'
import { matchesSelection, optionCount, parentGroups, parentsLibrary, type FacetKey, type Selection } from '@/lib/derive'
import { cardKey } from '@/lib/quiet'
import type { ParentsData } from '@/sanity/types'

/**
 * The Parents games with their search, filters, saved list and nudge, for "Search in the middle". `beforeChange` runs right before each change of the search or a filter.
 */
export function useParentsGames(data: ParentsData, savedList: SavedListData | undefined, beforeChange: () => void = () => {}) {
  const games = useMemo(() => parentsLibrary(data.games), [data.games])
  const groups = useMemo(() => parentGroups(data.skills || [], games), [data.skills, games])
  const [sel, setSel] = useState<Selection>({})
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const named = useMemo(() => (q ? games.filter((g) => g.name.toLowerCase().includes(q)) : games), [games, q])
  const results = useMemo(() => named.filter((g) => matchesSelection(g, groups, sel)), [named, groups, sel])

  const nudgeable = useMemo(() => (q ? NO_CARDS : new Map(results.map((g) => [cardKey('parents', g), g]))), [q, results])
  const list = useListVisit('parents', games, savedList, nudgeable)

  const toggle = (group: FacetKey, value: string) => {
    beforeChange()
    const cur = sel[group] || []
    const selected = !cur.includes(value)
    const next = { ...sel, [group]: selected ? [...cur, value] : cur.filter((x) => x !== value) }
    setSel(next)
    if (list.canSave) noteFiltered()
    const gr = groups.find((g) => g.key === group)
    track('filter_applied', {
      page: 'parents',
      group: gr?.label,
      value: gr?.options.find((o) => o.value === value)?.label,
      selected,
      results_count: named.filter((g) => matchesSelection(g, groups, next)).length,
    })
  }
  const clearAll = () => {
    beforeChange()
    setSel({})
    setQuery('')
  }
  const onQuery = (v: string) => {
    beforeChange()
    setQuery(v)
    if (list.canSave && v.trim()) noteFiltered()
  }
  const filters = { groups, sel, toggle, count: (group: FacetKey, value: string) => optionCount(named, groups, sel, group, value) }
  return { ...list, games, results, q, query, onQuery, filters, clearAll }
}
