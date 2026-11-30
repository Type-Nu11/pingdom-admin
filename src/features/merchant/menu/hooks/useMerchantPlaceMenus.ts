import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  createMerchantPlaceMenu,
  deactivateMerchantPlaceMenu,
  getMerchantOwnerProfile,
  getMerchantPlaceMenus,
  updateMerchantPlaceMenu,
  updateMerchantPlaceMenuOrder,
  updateMerchantPlaceMenuStatus,
} from '../../store/api/merchantStoreApi'
import { shouldClearAuth, getAuthErrorMessage } from '../../../../api/authError'
import { useMerchantPlaceSelection } from '../../../../app/providers/MerchantPlaceContext'
import { isApiError } from '../../../../api/customAxios'
import type {
  MerchantOwnerProfile,
  MerchantPlaceMenu,
  MerchantPlaceMenuCreateRequest,
  MerchantPlaceMenuStatus,
  MerchantPlaceMenuUpdateRequest,
  MerchantStoreErrorResponse,
} from '../../store/types/merchantStore.types'
import { logDebugError } from '../../../../utils/debugLogger'
import { useAuth } from '../../../../hooks/useAuth'
import { useAutoDismissMessage } from '../../../../hooks/useAutoDismissMessage'
import { getAuthSessionId } from '../../../../utils/authStorage'

type LoadStatus = 'loading' | 'ready' | 'error'
type MenuAction = 'create' | 'update' | 'status' | 'order' | 'deactivate' | null

function sortMenus(items: MerchantPlaceMenu[]) {
  return [...items].sort((first, second) => first.displayOrder - second.displayOrder || first.id - second.id)
}

function replaceById(items: MerchantPlaceMenu[], next: MerchantPlaceMenu) {
  return sortMenus(items.some((item) => item.id === next.id)
    ? items.map((item) => item.id === next.id ? next : item)
    : [...items, next])
}

export function useMerchantPlaceMenus() {
  const { clearAuth, user } = useAuth()
  const owner = `${user?.id ?? ''}:${user?.role ?? ''}`
  const { selectedPlaceId, selectPlace: selectSharedPlace, syncPlaces } = useMerchantPlaceSelection()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [profile, setProfile] = useState<MerchantOwnerProfile | null>(null)
  const [menus, setMenus] = useState<MerchantPlaceMenu[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [sectionErrorMessage, setSectionErrorMessage] = useState('')
  const [actionErrorMessage, setActionErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [activeAction, setActiveAction] = useState<MenuAction>(null)
  const mountedRef = useRef(true)
  const requestRef = useRef(0)
  const initialRequestRef = useRef(0)
  const actionRef = useRef<MenuAction>(null)
  const selectedPlaceRef = useRef(selectedPlaceId)
  const ownerRef = useRef(owner)
  const loadedPlaceRef = useRef<number | null>(null)
  useLayoutEffect(() => {
    selectedPlaceRef.current = selectedPlaceId
    ownerRef.current = owner
  }, [selectedPlaceId, owner])

  useAutoDismissMessage(actionErrorMessage, setActionErrorMessage)
  useAutoDismissMessage(successMessage, setSuccessMessage)

  const getErrorMessage = useCallback((error: unknown, fallbackMessage: string) => {
    if (!isApiError<MerchantStoreErrorResponse>(error)) return fallbackMessage
    if (shouldClearAuth(error)) clearAuth()

    return getAuthErrorMessage(error, {
      fallbackMessage,
      codeMessages: {
        ACCESS_DENIED: '메뉴 관리 권한이 필요합니다.',
        PLACE_NOT_FOUND: '연결된 장소 정보를 찾을 수 없습니다.',
        MENU_NOT_FOUND: '메뉴 정보를 찾을 수 없습니다.',
      },
    })
  }, [clearAuth])

  const fetchMenusForPlace = useCallback(async (placeId: number) => {
    const session = getAuthSessionId()
    loadedPlaceRef.current = placeId
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    setIsLoading(true)
    setSectionErrorMessage('')

    try {
      const next = await getMerchantPlaceMenus(placeId)
      if (!mountedRef.current || requestId !== requestRef.current || session !== getAuthSessionId()) return false
      setMenus(sortMenus(next))
      return true
    } catch (error) {
      if (mountedRef.current && requestId === requestRef.current && session === getAuthSessionId()) {
        const message = getErrorMessage(error, '메뉴 목록을 불러오지 못했습니다.')
        setSectionErrorMessage(message)
        setErrorMessage(message)
        logDebugError('상점주 메뉴 목록 조회 실패', error)
      }
      return false
    } finally {
      if (mountedRef.current && requestId === requestRef.current && session === getAuthSessionId()) setIsLoading(false)
    }
  }, [getErrorMessage])

  const fetchMenus = useCallback(async () => {
    if (!selectedPlaceId) {
      setMenus([])
      return false
    }
    return fetchMenusForPlace(selectedPlaceId)
  }, [fetchMenusForPlace, selectedPlaceId])

  const fetchInitialData = useCallback(async () => {
    const request = ++initialRequestRef.current
    const session = getAuthSessionId()
    const current = () => mountedRef.current && request === initialRequestRef.current
      && session === getAuthSessionId() && owner === ownerRef.current
    setStatus('loading')
    setErrorMessage('')

    try {
      const nextProfile = await getMerchantOwnerProfile()
      if (!current()) return
      setProfile(nextProfile)
      const placeId = syncPlaces(nextProfile.placeIds)
      if (!placeId) {
        setMenus([])
        setStatus('ready')
        return
      }

      const loaded = await fetchMenusForPlace(placeId)
      if (current()) setStatus(loaded ? 'ready' : 'error')
    } catch (error) {
      if (!current()) return
      setStatus('error')
      setErrorMessage(getErrorMessage(error, '메뉴 관리 정보를 불러오지 못했습니다.'))
      logDebugError('상점주 메뉴 관리 초기 조회 실패', error)
    }
  }, [fetchMenusForPlace, getErrorMessage, syncPlaces, owner])

  const invalidateRequests = useCallback(() => {
    ++requestRef.current
    ++initialRequestRef.current
    loadedPlaceRef.current = null
  }, [])

  /* eslint-disable react-hooks/set-state-in-effect -- Start external data loading with the existing loading/error reset; retain request cleanup and retry behavior. */
  useEffect(() => {
    mountedRef.current = true
    void fetchInitialData()
    return () => { mountedRef.current = false; invalidateRequests() }
  }, [fetchInitialData, owner, invalidateRequests])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (selectedPlaceId && loadedPlaceRef.current !== selectedPlaceId) {
      setMenus([])
      void fetchMenusForPlace(selectedPlaceId)
    }
  }, [fetchMenusForPlace, selectedPlaceId])

  const runAction = useCallback(async <T,>(
    action: Exclude<MenuAction, null>,
    request: () => Promise<T>,
    apply: (value: T) => void | boolean | Promise<void | boolean>,
    successText: string,
    fallbackMessage: string,
  ) => {
    if (actionRef.current || owner !== ownerRef.current || selectedPlaceId !== selectedPlaceRef.current) return null
    const session = getAuthSessionId()
    const place = selectedPlaceId
    const current = () => mountedRef.current && session === getAuthSessionId() && selectedPlaceRef.current === place && ownerRef.current === owner
    actionRef.current = action
    setActiveAction(action)
    setActionErrorMessage('')
    setSuccessMessage('')

    try {
      const result = await request()
      if (!current()) return null
      const applied = await apply(result)
      if (!current()) return null
      if (applied === false) return null
      setSuccessMessage(successText)
      return result
    } catch (error) {
      if (current()) {
        setActionErrorMessage(getErrorMessage(error, fallbackMessage))
        // A failed/timeout response does not prove that the server left the order unchanged.
        if (action === 'order' && place && current() && !shouldClearAuth(error)) await fetchMenusForPlace(place)
        logDebugError(`상점주 메뉴 ${action} 실패`, error)
      }
      return null
    } finally {
      actionRef.current = null
      if (mountedRef.current) setActiveAction(null)
    }
  }, [fetchMenusForPlace, getErrorMessage, owner, selectedPlaceId])

  const selectPlace = useCallback((placeId: number) => {
    if (!profile?.placeIds.includes(placeId) || placeId === selectedPlaceId) return
    selectSharedPlace(placeId)
    requestRef.current += 1
    setMenus([])
    void fetchMenusForPlace(placeId)
  }, [fetchMenusForPlace, profile?.placeIds, selectSharedPlace, selectedPlaceId])

  const createMenu = useCallback((request: MerchantPlaceMenuCreateRequest) => {
    if (!selectedPlaceId) return Promise.resolve(null)
    return runAction(
      'create',
      () => createMerchantPlaceMenu(selectedPlaceId, request),
      (next) => setMenus((current) => replaceById(current, next)),
      '메뉴를 등록했습니다.',
      '메뉴를 등록하지 못했습니다.',
    )
  }, [runAction, selectedPlaceId])

  const updateMenu = useCallback((menuId: number, request: MerchantPlaceMenuUpdateRequest) => {
    if (!selectedPlaceId) return Promise.resolve(null)
    return runAction(
      'update',
      () => updateMerchantPlaceMenu(selectedPlaceId, menuId, request),
      (next) => setMenus((current) => replaceById(current, next)),
      '메뉴 정보를 저장했습니다.',
      '메뉴 정보를 저장하지 못했습니다.',
    )
  }, [runAction, selectedPlaceId])

  const updateMenuStatus = useCallback((menuId: number, nextStatus: Exclude<MerchantPlaceMenuStatus, 'INACTIVE'>) => {
    if (!selectedPlaceId) return Promise.resolve(null)
    return runAction(
      'status',
      () => updateMerchantPlaceMenuStatus(selectedPlaceId, menuId, nextStatus),
      (next) => setMenus((current) => replaceById(current, next)),
      '메뉴 노출 상태를 변경했습니다.',
      '메뉴 노출 상태를 변경하지 못했습니다.',
    )
  }, [runAction, selectedPlaceId])

  const moveMenu = useCallback((menu: MerchantPlaceMenu, displayOrder: number) => {
    if (!selectedPlaceId || loadedPlaceRef.current !== selectedPlaceId || isLoading || sectionErrorMessage || menu.status === 'INACTIVE'
      || !menus.some(item => item.id === menu.id && item.status !== 'INACTIVE')
      || !Number.isSafeInteger(displayOrder) || displayOrder < 0 || displayOrder >= menus.length) return Promise.resolve(null)
    return runAction(
      'order',
      () => updateMerchantPlaceMenuOrder(selectedPlaceId, menu.id, displayOrder),
      async () => fetchMenusForPlace(selectedPlaceId),
      '메뉴 표시 순서를 변경했습니다.',
      '메뉴 표시 순서를 변경하지 못했습니다.',
    )
  }, [fetchMenusForPlace, runAction, selectedPlaceId, isLoading, sectionErrorMessage, menus])

  const deactivateMenu = useCallback((menuId: number) => {
    if (!selectedPlaceId) return Promise.resolve(null)
    return runAction(
      'deactivate',
      async () => {
        await deactivateMerchantPlaceMenu(selectedPlaceId, menuId)
        return true
      },
      async () => { await fetchMenusForPlace(selectedPlaceId) },
      '메뉴를 비활성화했습니다.',
      '메뉴를 비활성화하지 못했습니다.',
    )
  }, [fetchMenusForPlace, runAction, selectedPlaceId])

  return {
    status,
    profile,
    selectedPlaceId,
    menus,
    isLoading,
    errorMessage,
    sectionErrorMessage,
    actionErrorMessage,
    successMessage,
    activeAction,
    selectPlace,
    fetchInitialData,
    fetchMenus,
    createMenu,
    updateMenu,
    updateMenuStatus,
    moveMenu,
    deactivateMenu,
  }
}
