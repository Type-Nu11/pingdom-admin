import { useCallback, useEffect, useRef, useState } from 'react'
import { useAutoDismissMessage } from '../../../../hooks/useAutoDismissMessage'
import { getAdminPlace, getAdminPlaces } from '../api/adminPlaceApi'
import { getAdminPlaceErrorMessage } from '../model/adminPlaceError'
import { useAdminPlaceMutations } from './useAdminPlaceMutations'
import { shouldClearAuth } from '../../../../api/authError'
import { logDebugError } from '../../../../utils/debugLogger'
import { useAuth } from '../../../../hooks/useAuth'
import type {
  AdminPlaceCategory,
  AdminPlaceDetail,
  AdminPlaceItem,
  AdminPlaceListRequest,
  AdminPlaceListSortParam,
} from '../types/adminPlace.types'

const DEFAULT_ADMIN_PLACE_PAGE = 1
const DEFAULT_ADMIN_PLACE_LIMIT = 10
const DEFAULT_ADMIN_PLACE_SORT_PARAM: AdminPlaceListSortParam = 'LATEST'
type LatestAdminPlaceListRequest = {
  page: number
  limit: number
  sortParam: AdminPlaceListSortParam
  keyword: string
  category?: AdminPlaceCategory
}

export type PlaceListLoadResult = 'applied' | 'failed' | 'superseded'

function hasOwnRequestProperty(
  request: AdminPlaceListRequest,
  property: keyof AdminPlaceListRequest
) {
  return Object.prototype.hasOwnProperty.call(request, property)
}

interface UseAdminPlacesOptions {
  initialPage?: number
  limit?: number
  sortParam?: AdminPlaceListSortParam
}

export function useAdminPlaces({
  initialPage = DEFAULT_ADMIN_PLACE_PAGE,
  limit = DEFAULT_ADMIN_PLACE_LIMIT,
  sortParam = DEFAULT_ADMIN_PLACE_SORT_PARAM,
}: UseAdminPlacesOptions = {}) {
  const { clearAuth } = useAuth()
  const [places, setPlaces] = useState<AdminPlaceItem[]>([])
  const [page, setPage] = useState(initialPage)
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [hasListResult, setHasListResult] = useState(false)
  const [isError, setIsError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [actionSuccessMessage, setActionSuccessMessage] = useState('')
  useAutoDismissMessage(actionSuccessMessage, setActionSuccessMessage)
  const [placeDetail, setPlaceDetail] = useState<AdminPlaceDetail | null>(null)
  const [detailRequestPlaceId, setDetailRequestPlaceId] = useState<number | null>(null)
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [detailErrorMessage, setDetailErrorMessage] = useState('')
  const listRequestRef = useRef<AbortController | null>(null)
  const detailRequestRef = useRef<AbortController | null>(null)
  const actionSuccessTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  )
  const latestListRequestRef = useRef<LatestAdminPlaceListRequest>({
    page: initialPage,
    limit,
    sortParam,
    keyword: '',
  })

  const clearActionSuccessTimeout = useCallback(() => {
    if (!actionSuccessTimeoutRef.current) {
      return
    }

    clearTimeout(actionSuccessTimeoutRef.current)
    actionSuccessTimeoutRef.current = null
  }, [])

  const clearActionSuccessMessage = useCallback(() => {
    clearActionSuccessTimeout()
    setActionSuccessMessage('')
  }, [clearActionSuccessTimeout])

  const showActionSuccessMessage = useCallback(
    (message: string) => {
      clearActionSuccessTimeout()
      setActionSuccessMessage(message)

      actionSuccessTimeoutRef.current = setTimeout(() => {
        actionSuccessTimeoutRef.current = null
        setActionSuccessMessage('')
      }, 5000)
    },
    [clearActionSuccessTimeout]
  )

  const cancelPlaceListLoad = useCallback(() => {
    listRequestRef.current?.abort()
    listRequestRef.current = null
    setIsLoading(false)
  }, [])

  const fetchAdminPlaces = useCallback(async (request: AdminPlaceListRequest = {}): Promise<PlaceListLoadResult> => {
    listRequestRef.current?.abort()
    const controller = new AbortController()
    listRequestRef.current = controller

    setIsError(false)
    setErrorMessage('')
    clearActionSuccessMessage()

    const nextRequest = {
      page: request.page ?? latestListRequestRef.current.page,
      limit: request.limit ?? latestListRequestRef.current.limit,
      sortParam: request.sortParam ?? latestListRequestRef.current.sortParam,
      keyword: request.keyword ?? latestListRequestRef.current.keyword,
      category: hasOwnRequestProperty(request, 'category')
        ? request.category
        : latestListRequestRef.current.category,
    }

    try {
      setIsLoading(true)

      const data = await getAdminPlaces(nextRequest, controller.signal)
      if (listRequestRef.current !== controller) return 'superseded'

      setPlaces(data.places)
      setHasListResult(true)
      setPage(data.page)
      setTotalCount(data.totalCount)
      setTotalPages(data.totalPages)
      setHasNext(data.hasNext)
      latestListRequestRef.current = {
        page: data.page,
        limit: data.limit,
        sortParam: nextRequest.sortParam,
        keyword: nextRequest.keyword,
        category: nextRequest.category,
      }
      return 'applied'
    } catch (error) {
      if (listRequestRef.current !== controller) return 'superseded'
      setIsError(true)
      setErrorMessage(getAdminPlaceErrorMessage(error))
      if (shouldClearAuth(error)) clearAuth()
      logDebugError('관리자 장소 목록 조회 실패', error)
      return 'failed'
    } finally {
      if (listRequestRef.current === controller) {
        listRequestRef.current = null
        setIsLoading(false)
      }
    }
  }, [clearActionSuccessMessage, clearAuth])

  const clearPlaceDetail = useCallback(() => {
    detailRequestRef.current?.abort()
    detailRequestRef.current = null
    setDetailRequestPlaceId(null)
    setPlaceDetail(null)
    setIsDetailLoading(false)
    setDetailErrorMessage('')
  }, [])

  const fetchAdminPlaceDetail = useCallback(
    async (placeId: number) => {
      detailRequestRef.current?.abort()
      const controller = new AbortController()
      detailRequestRef.current = controller

      setDetailRequestPlaceId(placeId)
      setIsDetailLoading(true)
      setPlaceDetail(null)
      setDetailErrorMessage('')

      try {
        const data = await getAdminPlace(placeId, controller.signal)
        if (detailRequestRef.current !== controller) return null
        if (data?.id !== placeId) throw new Error('Unexpected place detail ID')
        setPlaceDetail(data)
        return data
      } catch (error) {
        if (detailRequestRef.current !== controller) return null
        setPlaceDetail(null)
        setDetailErrorMessage(getAdminPlaceErrorMessage(error))
        if (shouldClearAuth(error)) clearAuth()
        logDebugError('관리자 장소 상세 조회 실패', error)
        return null
      } finally {
        if (detailRequestRef.current === controller) {
          detailRequestRef.current = null
          setIsDetailLoading(false)
        }
      }
    },
    [clearAuth]
  )

  const mutations = useAdminPlaceMutations({
    page, placeCount: places.length, fetchAdminPlaces, setPlaces, setPlaceDetail,
    clearActionSuccessMessage, showActionSuccessMessage, clearAuth,
  })

  useEffect(() => {
    let active = true
    // Defer initial loading past effect setup so a discarded mount cannot launch a request.
    queueMicrotask(() => {
      if (active) void fetchAdminPlaces()
    })
    return () => { active = false }
  }, [fetchAdminPlaces])

  useEffect(() => {
    return () => {
      listRequestRef.current?.abort()
      detailRequestRef.current?.abort()
      listRequestRef.current = detailRequestRef.current = null
      clearActionSuccessTimeout()
    }
  }, [clearActionSuccessTimeout])

  return {
    places,
    page,
    totalCount,
    totalPages,
    hasNext,
    isLoading,
    hasListResult,
    isError,
    errorMessage,
    actionSuccessMessage,
    placeDetail,
    detailRequestPlaceId,
    isDetailLoading,
    detailErrorMessage,
    fetchAdminPlaces,
    cancelPlaceListLoad,
    fetchAdminPlaceDetail,
    clearPlaceDetail,
    ...mutations,
  }
}
