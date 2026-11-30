import { useCallback, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { AdminPlaceDetail, AdminPlaceItem } from '../types/adminPlace.types'

type SelectionOptions = {
  placeDetail: AdminPlaceDetail | null
  detailRequestPlaceId: number | null
  isDetailLoading: boolean
  detailErrorMessage: string
  clearPlaceDetail: () => void
  fetchAdminPlaceDetail: (id: number) => Promise<AdminPlaceDetail | null>
  resetDialogs: () => void
}

export function usePlaceSelection({ placeDetail, detailRequestPlaceId, isDetailLoading, detailErrorMessage, clearPlaceDetail, fetchAdminPlaceDetail, resetDialogs }: SelectionOptions) {
  const [params, setParams] = useSearchParams()
  const param = params.get('placeId')
  const id = Number(param)
  const placeId = Number.isSafeInteger(id) && id > 0 ? id : null
  const currentRequest = placeId !== null && detailRequestPlaceId === placeId
  const detail = currentRequest && placeDetail?.id === placeId ? placeDetail : null
  const loading = placeId !== null && (!currentRequest || isDetailLoading)
  const error = currentRequest ? detailErrorMessage : ''
  const selectedPlace = useMemo<AdminPlaceItem | null>(() => placeId === null ? null
    : detail ?? { id: placeId, name: `장소 #${placeId}`, address: '', latitude: NaN, longitude: NaN, userId: 0 }, [detail, placeId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      resetDialogs()
      if (placeId === null) clearPlaceDetail()
      else void fetchAdminPlaceDetail(placeId)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [clearPlaceDetail, fetchAdminPlaceDetail, placeId, resetDialogs])

  const close = useCallback(() => {
    // Avoid navigating to the current URL; its location key is also used by Pingdom AI.
    if (param === null) return
    clearPlaceDetail()
    setParams(current => { const next = new URLSearchParams(current); next.delete('placeId'); return next }, { replace: true })
  }, [clearPlaceDetail, param, setParams])

  const select = useCallback((nextId: number) => {
    if (nextId === placeId) return
    setParams(current => { const next = new URLSearchParams(current); next.set('placeId', String(nextId)); return next })
  }, [placeId, setParams])

  return {
    selectedPlace, detail, loading, error, select, close,
    retry: (requestedId: number) => { if (requestedId === placeId) void fetchAdminPlaceDetail(requestedId) },
  }
}
