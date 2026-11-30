import { useCallback, useEffect, useRef, useState } from 'react'
import { useAutoDismissMessage } from '../../../../hooks/useAutoDismissMessage'
import {
  cancelMerchantPlaceApplication,
  createMerchantPlaceApplication,
  deleteMerchantPlaceApplicationAttachment,
  getAllMerchantPlaceApplications,
  getMerchantPlaceApplication,
  getMerchantPlaceSuggestions,
  reopenMerchantPlaceApplication,
  reorderMerchantPlaceApplicationAttachments,
  submitMerchantPlaceApplication,
  updateMerchantPlaceApplication,
  uploadMerchantPlaceApplicationAttachment,
} from '../api/merchantPlaceApplicationApi'
import { getOptionalMerchantApplicationProfile } from '../../onboarding/api/merchantOnboardingApi'
import { shouldClearAuth, getAuthErrorMessage } from '../../../../api/authError'
import { isApiError } from '../../../../api/customAxios'
import type { MerchantOwnerProfile } from '../../store/types/merchantStore.types'
import type {
  MerchantPlaceApplication,
  MerchantPlaceApplicationErrorResponse,
  MerchantPlaceApplicationRequest,
  MerchantPlaceSearchItem,
} from '../types/merchantPlaceApplication.types'
import { logDebugError } from '../../../../utils/debugLogger'
import { useAuth } from '../../../../hooks/useAuth'

type LoadStatus = 'loading' | 'ready' | 'error'
type Action = 'save' | 'submit' | 'reopen' | 'cancel' | 'upload' | 'delete' | 'reorder' | null

function errorMessage(error: unknown, fallbackMessage: string) {
  if (!isApiError<MerchantPlaceApplicationErrorResponse>(error)) return fallbackMessage

  return getAuthErrorMessage(error, {
    fallbackMessage,
    codeMessages: {
      ACCESS_DENIED: '상점주 권한이 필요합니다.',
      INVALID_TOKEN: '로그인이 만료되었습니다. 다시 로그인해주세요.',
      PLACE_NOT_FOUND: '선택한 장소를 찾을 수 없습니다. 다시 검색해주세요.',
      INVALID_STATE: '신청 상태가 변경되어 저장할 수 없습니다. 입력 내용을 확인한 뒤 신청 내역을 새로고침해주세요.',
    },
    categoryMessages: { conflict: '다른 곳에서 신청이 변경되었습니다. 입력 내용을 확인한 뒤 신청 내역을 새로고침해주세요.' },
  })
}

function replaceApplication(
  current: MerchantPlaceApplication[],
  next: MerchantPlaceApplication,
) {
  const index = current.findIndex((application) => application.id === next.id)
  if (index === -1) return [next, ...current]
  return current.map((application) => (application.id === next.id ? next : application))
}

export function useMerchantPlaceApplications() {
  const { clearAuth } = useAuth()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [profile, setProfile] = useState<MerchantOwnerProfile | null>(null)
  const [applications, setApplications] = useState<MerchantPlaceApplication[]>([])
  const [suggestions, setSuggestions] = useState<MerchantPlaceSearchItem[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  useAutoDismissMessage(actionError, setActionError)
  useAutoDismissMessage(successMessage, setSuccessMessage)
  const [activeAction, setActiveAction] = useState<Action>(null)
  const mountedRef = useRef(true)
  const searchRequestRef = useRef(0)
  const actionRef = useRef<Action>(null)

  const clearUnauthorizedSession = useCallback(
    (requestError: unknown) => {
      if (shouldClearAuth(requestError)) clearAuth()
    },
    [clearAuth],
  )

  const fetchApplications = useCallback(async () => {
    setStatus((current) => (current === 'ready' ? 'ready' : 'loading'))
    setError('')

    const [profileResult, applicationsResult] = await Promise.allSettled([
      getOptionalMerchantApplicationProfile(),
      getAllMerchantPlaceApplications(),
    ])

    if (!mountedRef.current) return

    if (profileResult.status === 'fulfilled') setProfile(profileResult.value)
    if (applicationsResult.status === 'fulfilled') setApplications(applicationsResult.value)

    const failures = [profileResult, applicationsResult].filter(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    )

    if (failures.length > 0) {
      failures.forEach((result) => clearUnauthorizedSession(result.reason))
      setStatus('error')
      setError('운영 장소 신청 정보를 불러오지 못했습니다.')
      return
    }

    setStatus('ready')
  }, [clearUnauthorizedSession])

  /* eslint-disable react-hooks/set-state-in-effect -- Start external data loading with the existing loading/error reset; retain request cleanup and retry behavior. */
  useEffect(() => {
    mountedRef.current = true
    void fetchApplications()
    return () => { mountedRef.current = false; searchRequestRef.current += 1 }
  }, [fetchApplications])
  /* eslint-enable react-hooks/set-state-in-effect */

  const resetSearch = useCallback(() => {
    searchRequestRef.current += 1
    setSuggestions([])
    setIsSearching(false)
  }, [])

  const searchPlaces = useCallback(async (keyword: string) => {
    const requestId = ++searchRequestRef.current
    const trimmedKeyword = keyword.trim()
    if (trimmedKeyword.length < 2) {
      setSuggestions([])
      setIsSearching(false)
      return
    }

    setIsSearching(true)
    try {
      const result = await getMerchantPlaceSuggestions(trimmedKeyword)
      if (mountedRef.current && requestId === searchRequestRef.current) setSuggestions(result.places)
    } catch (requestError) {
      if (mountedRef.current && requestId === searchRequestRef.current) {
        setSuggestions([])
        clearUnauthorizedSession(requestError)
        logDebugError('상점주 장소 검색 실패', requestError)
      }
    } finally {
      if (mountedRef.current && requestId === searchRequestRef.current) setIsSearching(false)
    }
  }, [clearUnauthorizedSession])

  const runAction = useCallback(async <T,>(
    action: Exclude<Action, null>,
    task: () => Promise<T>,
    apply: (value: T) => void,
    success: string,
    fallback: string,
  ) => {
    if (actionRef.current) return null
    actionRef.current = action
    setActiveAction(action)
    setActionError('')
    setSuccessMessage('')

    try {
      const result = await task()
      if (!mountedRef.current) return null
      apply(result)
      setSuccessMessage(success)
      return result
    } catch (requestError) {
      if (mountedRef.current) {
        clearUnauthorizedSession(requestError)
        setActionError(errorMessage(requestError, fallback))
        logDebugError(`상점주 장소 신청 ${action} 실패`, requestError)
      }
      return null
    } finally {
      actionRef.current = null
      if (mountedRef.current) setActiveAction(null)
    }
  }, [clearUnauthorizedSession])

  const saveApplication = useCallback(async (
    applicationId: number | null,
    request: MerchantPlaceApplicationRequest,
  ) => runAction(
    'save',
    () => applicationId
      ? updateMerchantPlaceApplication(applicationId, request)
      : createMerchantPlaceApplication(request),
    (next) => setApplications((current) => replaceApplication(current, next)),
    applicationId ? '운영 장소 신청서를 저장했습니다.' : '운영 장소 신청서를 만들었습니다.',
    '운영 장소 신청서를 저장하지 못했습니다.',
  ), [runAction])

  const submitApplication = useCallback((applicationId: number) => runAction(
    'submit',
    () => submitMerchantPlaceApplication(applicationId),
    (next) => setApplications((current) => replaceApplication(current, next)),
    '운영 장소 신청서를 제출했습니다.',
    '운영 장소 신청서를 제출하지 못했습니다.',
  ), [runAction])

  const reopenApplication = useCallback((applicationId: number) => runAction(
    'reopen',
    () => reopenMerchantPlaceApplication(applicationId),
    (next) => setApplications((current) => replaceApplication(current, next)),
    '반려된 신청서를 다시 열었습니다. 내용을 보완한 뒤 제출해주세요.',
    '신청서를 다시 열지 못했습니다.',
  ), [runAction])

  const cancelApplication = useCallback((applicationId: number) => runAction(
    'cancel',
    () => cancelMerchantPlaceApplication(applicationId),
    (next) => setApplications((current) => replaceApplication(current, next)),
    '운영 장소 신청을 취소했습니다.',
    '운영 장소 신청을 취소하지 못했습니다.',
  ), [runAction])

  const refreshAttachments = useCallback(async (applicationId: number, attachmentAction: () => Promise<unknown>) => {
    await attachmentAction()
    const application = await getMerchantPlaceApplication(applicationId)
    setApplications((current) => replaceApplication(current, application))
    return application
  }, [])

  const uploadAttachment = useCallback((applicationId: number, documentType: MerchantPlaceApplication['attachments'][number]['documentType'], file: File) => runAction(
    'upload',
    () => refreshAttachments(applicationId, () => uploadMerchantPlaceApplicationAttachment(applicationId, documentType, file)),
    () => undefined,
    '증빙 파일을 추가했습니다.',
    '증빙 파일을 추가하지 못했습니다.',
  ), [refreshAttachments, runAction])

  const deleteAttachment = useCallback((applicationId: number, attachmentId: number) => runAction(
    'delete',
    () => refreshAttachments(applicationId, () => deleteMerchantPlaceApplicationAttachment(applicationId, attachmentId)),
    () => undefined,
    '증빙 파일을 삭제했습니다.',
    '증빙 파일을 삭제하지 못했습니다.',
  ), [refreshAttachments, runAction])

  const reorderAttachments = useCallback((applicationId: number, attachmentIds: number[]) => runAction(
    'reorder',
    () => refreshAttachments(applicationId, () => reorderMerchantPlaceApplicationAttachments(applicationId, attachmentIds)),
    () => undefined,
    '대표 이미지 순서를 변경했습니다.',
    '대표 이미지 순서를 변경하지 못했습니다.',
  ), [refreshAttachments, runAction])

  return {
    status,
    profile,
    applications,
    suggestions,
    isSearching,
    error,
    actionError,
    successMessage,
    activeAction,
    fetchApplications,
    searchPlaces,
    resetSearch,
    saveApplication,
    submitApplication,
    reopenApplication,
    cancelApplication,
    uploadAttachment,
    deleteAttachment,
    reorderAttachments,
  }
}
