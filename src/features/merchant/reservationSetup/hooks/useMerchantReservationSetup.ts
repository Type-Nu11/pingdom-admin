import { useCallback, useEffect, useRef, useState } from 'react'
import { useAutoDismissMessage } from '../../../../hooks/useAutoDismissMessage'
import {
  activateMerchantAvailability,
  createMerchantAvailability,
  deactivateMerchantAvailability,
  getMerchantAvailabilities,
  getMerchantOwnerProfile,
  updateMerchantAvailability,
  updateMerchantReservationTerms,
} from '../../store/api/merchantStoreApi'
import { shouldClearAuth, getAuthErrorMessage } from '../../../../api/authError'
import { isApiError } from '../../../../api/customAxios'
import type {
  MerchantAvailability,
  MerchantAvailabilityUpsertRequest,
  MerchantReservationTerms,
  MerchantOwnerProfile,
  MerchantStoreErrorResponse,
} from '../../store/types/merchantStore.types'
import { logDebugError } from '../../../../utils/debugLogger'
import { useMerchantPlaceSelection } from '../../../../app/providers/MerchantPlaceContext'
import { useAuth } from '../../../../hooks/useAuth'
import { getAuthSessionId } from '../../../../utils/authStorage'
import { reservationTimestamp } from '../../../../utils/reservationTime'

type LoadStatus = 'loading' | 'ready' | 'error'
type ReservationSetupAction =
  | 'create-availability'
  | 'update-availability'
  | 'activate-availability'
  | 'deactivate-availability'
  | 'update-terms'
  | null

function replaceById<T extends { id: number }>(items: T[], next: T) {
  const index = items.findIndex((item) => item.id === next.id)
  return index === -1 ? [next, ...items] : items.map((item) => item.id === next.id ? next : item)
}

function sortAvailabilities(items: MerchantAvailability[]) {
  return [...items].sort((left, right) => (reservationTimestamp(left.startsAt) ?? Infinity) - (reservationTimestamp(right.startsAt) ?? Infinity))
}

export function useMerchantReservationSetup() {
  const { clearAuth } = useAuth()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [profile, setProfile] = useState<MerchantOwnerProfile | null>(null)
  const { selectedPlaceId, selectPlace: selectSharedPlace, syncPlaces } = useMerchantPlaceSelection()
  const [availabilities, setAvailabilities] = useState<MerchantAvailability[]>([])
  const [availabilityStatus, setAvailabilityStatus] = useState<LoadStatus>('loading')
  const [availabilityError, setAvailabilityError] = useState('')
  const [hasAvailabilityResult, setHasAvailabilityResult] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [actionErrorMessage, setActionErrorMessage] = useState('')
  useAutoDismissMessage(actionErrorMessage, setActionErrorMessage)
  const [successMessage, setSuccessMessage] = useState('')
  useAutoDismissMessage(successMessage, setSuccessMessage)
  const [activeAction, setActiveAction] = useState<ReservationSetupAction>(null)
  const mountedRef = useRef(true)
  const actionRef = useRef<ReservationSetupAction>(null)
  const requestRef = useRef(0)
  const initialRequestRef = useRef(0)

  const getErrorMessage = useCallback((error: unknown, fallbackMessage: string) => {
    if (!isApiError<MerchantStoreErrorResponse>(error)) return fallbackMessage
    if (shouldClearAuth(error)) clearAuth()

    return getAuthErrorMessage(error, {
      fallbackMessage,
      codeMessages: {
        ACCESS_DENIED: '상점주 권한이 필요합니다.',
        PLACE_NOT_FOUND: '연결된 장소 정보를 찾을 수 없습니다.',
        AVAILABILITY_NOT_FOUND: '예약 가능 시간을 찾을 수 없습니다.',
      },
    })
  }, [clearAuth])

  const fetchAvailabilities = useCallback(async () => {
    if (actionRef.current) return false
    const requestId = ++requestRef.current
    setAvailabilityStatus('loading')
    setAvailabilityError('')
    try {
      const next = await getMerchantAvailabilities()
      if (!mountedRef.current || requestId !== requestRef.current) return false
      setAvailabilities(sortAvailabilities(next))
      setHasAvailabilityResult(true)
      setAvailabilityStatus('ready')
      return true
    } catch (error) {
      if (!mountedRef.current || requestId !== requestRef.current) return false
      if (isApiError(error) && (shouldClearAuth(error) || error.category === 'forbidden')) {
        setAvailabilities([])
        setHasAvailabilityResult(false)
      }
      setAvailabilityStatus('error')
      setAvailabilityError(getErrorMessage(error, '예약 가능 시간을 불러오지 못했습니다.'))
      return false
    }
  }, [getErrorMessage])

  const fetchReservationSetup = useCallback(async () => {
    return fetchAvailabilities()
  }, [fetchAvailabilities])

  const fetchInitialData = useCallback(async () => {
    if (actionRef.current) return
    const requestId = ++initialRequestRef.current
    requestRef.current += 1
    setStatus('loading')
    setErrorMessage('')
    try {
      const nextProfile = await getMerchantOwnerProfile()
      if (!mountedRef.current || requestId !== initialRequestRef.current) return
      setProfile(nextProfile)
      if (!syncPlaces(nextProfile.placeIds)) {
        setAvailabilityError('')
        setAvailabilities([])
        setHasAvailabilityResult(false)
        setAvailabilityStatus('ready')
        setStatus('ready')
        return
      }
      void fetchReservationSetup()
      setStatus('ready')
    } catch (error) {
      if (!mountedRef.current || requestId !== initialRequestRef.current) return
      setProfile(null)
      setStatus('error')
      setErrorMessage(getErrorMessage(error, '예약 운영 정보를 불러오지 못했습니다.'))
      logDebugError('상점주 예약 운영 초기 조회 실패', error)
    }
  }, [fetchReservationSetup, getErrorMessage, syncPlaces])

  /* eslint-disable react-hooks/set-state-in-effect -- Start external data loading with the existing loading/error reset; retain request cleanup and retry behavior. */
  useEffect(() => {
    mountedRef.current = true
    void fetchInitialData()
    return () => {
      mountedRef.current = false
      initialRequestRef.current += 1
      requestRef.current += 1
    }
  }, [fetchInitialData])
  /* eslint-enable react-hooks/set-state-in-effect */

  const selectPlace = useCallback((placeId: number) => {
    if (!profile?.placeIds.includes(placeId) || placeId === selectedPlaceId) return
    selectSharedPlace(placeId)
  }, [profile?.placeIds, selectSharedPlace, selectedPlaceId])

  const runAction = useCallback(async <T,>(
    action: Exclude<ReservationSetupAction, null>,
    request: () => Promise<T>,
    apply: (value: T) => void,
    successText: string,
    fallbackMessage: string,
  ) => {
    if (actionRef.current || status !== 'ready' || availabilityStatus !== 'ready') return null
    actionRef.current = action
    setActiveAction(action)
    setActionErrorMessage('')
    setSuccessMessage('')
    const sessionId = getAuthSessionId()

    try {
      const result = await request()
      if (!mountedRef.current || sessionId !== getAuthSessionId()) return null
      apply(result)
      setSuccessMessage(successText)
      return result
    } catch (error) {
      if (mountedRef.current && sessionId === getAuthSessionId()) {
        setActionErrorMessage(getErrorMessage(error, fallbackMessage))
        logDebugError(`상점주 예약 운영 ${action} 실패`, error)
      }
      return null
    } finally {
      actionRef.current = null
      if (mountedRef.current) setActiveAction(null)
    }
  }, [getErrorMessage, status, availabilityStatus])

  const createAvailability = useCallback((request: MerchantAvailabilityUpsertRequest) => runAction(
    'create-availability',
    () => createMerchantAvailability(request),
    (next) => setAvailabilities((current) => sortAvailabilities(replaceById(current, next))),
    '예약 가능 시간을 등록했습니다.',
    '예약 가능 시간을 등록하지 못했습니다.',
  ), [runAction])

  const saveAvailability = useCallback((availabilityId: number, request: MerchantAvailabilityUpsertRequest) => runAction(
    'update-availability',
    () => updateMerchantAvailability(availabilityId, request),
    (next) => setAvailabilities((current) => sortAvailabilities(replaceById(current, next))),
    '예약 가능 시간을 저장했습니다.',
    '예약 가능 시간을 저장하지 못했습니다.',
  ), [runAction])

  const setAvailabilityActive = useCallback((availability: MerchantAvailability, active: boolean) => runAction(
    active ? 'activate-availability' : 'deactivate-availability',
    () => active ? activateMerchantAvailability(availability.id) : deactivateMerchantAvailability(availability.id),
    (next) => setAvailabilities((current) => sortAvailabilities(replaceById(current, next))),
    active ? '예약 가능 시간을 활성화했습니다.' : '예약 가능 시간을 비활성화했습니다.',
    active ? '예약 가능 시간을 활성화하지 못했습니다.' : '예약 가능 시간을 비활성화하지 못했습니다.',
  ), [runAction])

  const saveReservationTerms = useCallback(async (availabilityId: number, request: MerchantReservationTerms) => {
    const target = availabilities.find(item => item.id === availabilityId && item.placeId === selectedPlaceId)
    if (!target) return null
    return runAction('update-terms', async () => {
      const sessionId = getAuthSessionId()
      requestRef.current += 1
      const terms = await updateMerchantReservationTerms(availabilityId, request)
      if (!mountedRef.current || sessionId !== getAuthSessionId()) throw new Error('Reservation terms session changed')
      // A successful write must not become a failed write when its follow-up query fails.
      try {
        const items = await getMerchantAvailabilities()
        if (!items.some(item => item.id === availabilityId)) throw new Error('Saved availability missing from reload')
        return { terms, items, refreshError: null }
      } catch (refreshError) {
        return { terms, items: null, refreshError }
      }
    }, result => {
      if (result.items) {
        setAvailabilities(sortAvailabilities(result.items))
        setAvailabilityError('')
      } else {
        setAvailabilities(current => current.map(item => item.id === availabilityId ? { ...item, reservationTerms: result.terms } : item))
        setAvailabilityStatus('error')
        if (isApiError(result.refreshError) && (shouldClearAuth(result.refreshError) || result.refreshError.category === 'forbidden')) {
          setAvailabilities([])
          setHasAvailabilityResult(false)
        }
        setAvailabilityError(getErrorMessage(result.refreshError, '조건은 저장됐지만 최신 버전을 불러오지 못했습니다. 시간 목록을 다시 조회해주세요.'))
      }
    }, '예약 취소 조건을 저장했습니다.', '예약 취소 조건을 저장하지 못했습니다.')
  }, [availabilities, selectedPlaceId, runAction, getErrorMessage])

  return {
    status,
    profile,
    selectedPlaceId,
    availabilities,
    isLoading: availabilityStatus === 'loading',
    availabilityStatus,
    availabilityError,
    hasAvailabilityResult,
    errorMessage,
    actionErrorMessage,
    successMessage,
    activeAction,
    selectPlace,
    fetchInitialData,
    fetchReservationSetup,
    fetchAvailabilities,
    createAvailability,
    saveAvailability,
    setAvailabilityActive,
    saveReservationTerms,
    clearActionMessages: () => { setActionErrorMessage(''); setSuccessMessage('') },
  }
}
