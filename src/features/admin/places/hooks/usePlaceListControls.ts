import { useCallback, useEffect, useRef, useState } from 'react'
import type { AdminPlaceCategory, AdminPlaceListRequest, AdminPlaceListSortParam } from '../types/adminPlace.types'
import type { PlaceListLoadResult } from './useAdminPlaces'

const SEARCH_DELAY_MS = 300
const MAX_VISIBLE_PAGES = 3
type Filters = { query: string; sort: AdminPlaceListSortParam; category: AdminPlaceCategory | '' }
type ListControlsOptions = {
  page: number
  totalPages: number
  isLoading: boolean
  isError: boolean
  fetchPlaces: (request: AdminPlaceListRequest) => Promise<PlaceListLoadResult>
  cancelListLoad: () => void
  closeDetail: () => void
}

export function usePlaceListControls({ page, totalPages, isLoading, isError, fetchPlaces, cancelListLoad, closeDetail }: ListControlsOptions) {
  const [filters, setFilters] = useState<Filters>({ query: '', sort: 'LATEST', category: '' })
  const [isSearchPending, setIsSearchPending] = useState(false)
  const [refreshRevision, setRefreshRevision] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | null>(null)
  const scrollFrame = useRef<number | null>(null)
  const intent = useRef(0)
  const lastRequestedPage = useRef(1)
  const pageCount = Math.max(totalPages, 1)
  const visibleCount = Math.min(pageCount, MAX_VISIBLE_PAGES)
  const start = Math.max(1, Math.min(page - Math.floor(visibleCount / 2), pageCount - visibleCount + 1))

  const invalidateEffects = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    if (scrollFrame.current !== null) window.cancelAnimationFrame(scrollFrame.current)
    timer.current = scrollFrame.current = null
    return ++intent.current
  }, [])

  useEffect(() => () => { invalidateEffects() }, [invalidateEffects])

  async function load(next: Filters, targetPage: number, revision: number, effect?: 'scroll' | 'fit') {
    setIsSearchPending(false)
    lastRequestedPage.current = targetPage
    const result = await fetchPlaces({
      page: targetPage, sortParam: next.sort, keyword: next.query.trim(), category: next.category || undefined,
    })
    // These are list-only effects. Selection is closed when the list action starts, never when it settles.
    if (revision !== intent.current || result !== 'applied') return
    if (effect === 'fit') setRefreshRevision(value => value + 1)
    if (effect === 'scroll') {
      scrollFrame.current = window.requestAnimationFrame(() => {
        scrollFrame.current = null
        listRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      })
    }
  }

  function apply(next: Filters, targetPage: number, effect?: 'scroll' | 'fit') {
    const revision = invalidateEffects()
    closeDetail()
    setFilters(next)
    void load(next, targetPage, revision, effect)
  }

  return {
    listRef, filters, isSearchPending, refreshRevision, pageCount,
    visiblePages: Array.from({ length: visibleCount }, (_, index) => start + index),
    hasActiveFilter: Boolean(filters.query.trim() || filters.category),
    search(query: string) {
      const revision = invalidateEffects()
      closeDetail()
      const next = { ...filters, query }
      setFilters(next)
      setIsSearchPending(true)
      cancelListLoad()
      timer.current = window.setTimeout(() => {
        timer.current = null
        void load(next, 1, revision, 'scroll')
      }, SEARCH_DELAY_MS)
    },
    clearSearch: () => apply({ ...filters, query: '' }, 1, 'scroll'),
    resetFilters: () => apply({ ...filters, query: '', category: '' }, 1),
    changeSort: (sort: string) => apply({ ...filters, sort: sort as AdminPlaceListSortParam }, 1, 'scroll'),
    changeCategory: (category: string) => apply({ ...filters, category: category as AdminPlaceCategory | '' }, 1, 'scroll'),
    refresh: () => apply(filters, timer.current !== null ? 1 : isError ? lastRequestedPage.current : page, 'fit'),
    changePage(target: number) {
      const next = Math.min(Math.max(target, 1), pageCount)
      if (isLoading || next === page) return
      apply(filters, timer.current === null ? next : 1, 'scroll')
    },
  }
}
