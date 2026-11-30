import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { shouldClearAuth } from '../../../../api/authError'
import { logDebugError } from '../../../../utils/debugLogger'
import { getPlaceCategoryLabel } from '../../../../utils/placeCategory'
import { ADMIN_PLACE_UPDATE_ERROR_MESSAGE, getAdminPlaceErrorMessage } from '../model/adminPlaceError'
import {
  deleteAdminPlace,
  updateAdminPlaceBasicInformation,
  updateAdminPlaceCoordinates,
  updateAdminPlaceDiscoveryStatus,
  updateAdminPlaceGeocoding,
  updateAdminPlaceOperatingSchedule,
  updateAdminPlaceOperatingStatus,
  updateAdminPlaceTouristInfo,
} from '../api/adminPlaceApi'
import type {
  AdminPlaceBasicInformationUpdateRequest,
  AdminPlaceCoordinatesUpdateRequest,
  AdminPlaceDetail,
  AdminPlaceDiscoveryStatusUpdateRequest,
  AdminPlaceItem,
  AdminPlaceGeocodingUpdateRequest,
  AdminPlaceListRequest,
  AdminPlaceOperatingScheduleUpdateRequest,
  AdminPlaceOperatingStatusUpdateRequest,
  AdminPlaceTouristInfoUpdateRequest,
} from '../types/adminPlace.types'

type PlaceUpdateAction =
  | 'basic-information'
  | 'operating-status'
  | 'operating-schedule'
  | 'discovery-status'
  | 'tourist-info'
  | 'coordinates'
  | 'geocoding'

type PlaceUpdateState<T> = Record<PlaceUpdateAction, T>

const EMPTY_PLACE_UPDATE_IDS: PlaceUpdateState<number | null> = {
  'basic-information': null,
  'operating-status': null,
  'operating-schedule': null,
  'discovery-status': null,
  'tourist-info': null,
  coordinates: null,
  geocoding: null,
}

const EMPTY_PLACE_UPDATE_ERRORS: PlaceUpdateState<string> = {
  'basic-information': '',
  'operating-status': '',
  'operating-schedule': '',
  'discovery-status': '',
  'tourist-info': '',
  coordinates: '',
  geocoding: '',
}

type MutationOptions = {
  page: number
  placeCount: number
  fetchAdminPlaces: (request: AdminPlaceListRequest) => Promise<'applied' | 'failed' | 'superseded'>
  setPlaces: Dispatch<SetStateAction<AdminPlaceItem[]>>
  setPlaceDetail: Dispatch<SetStateAction<AdminPlaceDetail | null>>
  clearActionSuccessMessage: () => void
  showActionSuccessMessage: (message: string) => void
  clearAuth: () => void
}

export function useAdminPlaceMutations({
  page, placeCount, fetchAdminPlaces, setPlaces, setPlaceDetail,
  clearActionSuccessMessage, showActionSuccessMessage, clearAuth,
}: MutationOptions) {
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('')
  const [updateErrorMessages, setUpdateErrorMessages] =
    useState<PlaceUpdateState<string>>(EMPTY_PLACE_UPDATE_ERRORS)
  const [deletingPlaceId, setDeletingPlaceId] = useState<number | null>(null)
  const [updatingPlaceIds, setUpdatingPlaceIds] =
    useState<PlaceUpdateState<number | null>>(EMPTY_PLACE_UPDATE_IDS)
  const deletingPlaceIdRef = useRef<number | null>(null)
  const updatingPlaceIdsRef = useRef<PlaceUpdateState<number | null>>({
    ...EMPTY_PLACE_UPDATE_IDS,
  })

  const clearUpdateErrorMessage = useCallback((action: PlaceUpdateAction) => {
    setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
  }, [])

  const deletePlace = useCallback(
    async (placeId: number) => {
      if (deletingPlaceIdRef.current !== null) {
        return false
      }

      deletingPlaceIdRef.current = placeId
      setDeleteErrorMessage('')
      clearActionSuccessMessage()

      try {
        setDeletingPlaceId(placeId)

        await deleteAdminPlace(placeId)
        setPlaces((prevPlaces) =>
          prevPlaces.filter((place) => place.id !== placeId)
        )
        setPlaceDetail((prevPlaceDetail) =>
          prevPlaceDetail?.id === placeId ? null : prevPlaceDetail
        )

        const isLastItemOnPage = placeCount === 1
        const targetPage = isLastItemOnPage && page > 1 ? page - 1 : page
        const refreshResult = await fetchAdminPlaces({ page: targetPage })

        if (refreshResult === 'failed') {
          setDeleteErrorMessage('장소는 삭제됐지만 목록을 다시 불러오지 못했습니다.')
        }

        showActionSuccessMessage(`장소 #${placeId}을 삭제했습니다.`)

        return true
      } catch (error) {
        clearActionSuccessMessage()
        setDeleteErrorMessage(getAdminPlaceErrorMessage(error))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 삭제 실패', error)

        return false
      } finally {
        if (deletingPlaceIdRef.current === placeId) {
          deletingPlaceIdRef.current = null
          setDeletingPlaceId(null)
        }
      }
    },
    [
      clearActionSuccessMessage,
      clearAuth,
      fetchAdminPlaces,
      page,
      placeCount,
      setPlaceDetail,
      setPlaces,
      showActionSuccessMessage,
    ]
  )

  const updatePlaceBasicInformation = useCallback(
    async (placeId: number, payload: AdminPlaceBasicInformationUpdateRequest) => {
      const action: PlaceUpdateAction = 'basic-information'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceBasicInformation(placeId, payload)
        const basicInformationPatch = {
          name: data.name,
          category: data.category,
          categoryName: getPlaceCategoryLabel({ category: data.category }),
        }

        setPlaces((current) =>
          current.map((place) =>
            place.id === placeId ? { ...place, ...basicInformationPatch } : place
          )
        )
        setPlaceDetail((current) =>
          current?.id === placeId ? { ...current, ...basicInformationPatch } : current
        )
        showActionSuccessMessage(data.message || '장소 기본 정보를 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(
            error,
            '장소 기본 정보를 수정하지 못했습니다.'
          ),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 기본 정보 수정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, setPlaces, showActionSuccessMessage]
  )

  const updatePlaceOperatingStatus = useCallback(
    async (placeId: number, payload: AdminPlaceOperatingStatusUpdateRequest) => {
      const action: PlaceUpdateAction = 'operating-status'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceOperatingStatus(placeId, payload)

        setPlaces((prevPlaces) =>
          prevPlaces.map((place) =>
            place.id === placeId
              ? {
                  ...place,
                  operatingStatus: data.operatingStatus,
                  operatingStatusCheckedAt: data.operatingStatusCheckedAt,
                }
              : place
          )
        )
        setPlaceDetail((prevPlaceDetail) =>
          prevPlaceDetail?.id === placeId
            ? {
                ...prevPlaceDetail,
                operatingStatus: data.operatingStatus,
                operatingStatusCheckedAt: data.operatingStatusCheckedAt,
              }
            : prevPlaceDetail
        )
        showActionSuccessMessage(data.message || '장소 운영 상태를 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(
            error,
            ADMIN_PLACE_UPDATE_ERROR_MESSAGE
          ),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 운영 상태 수정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, setPlaces, showActionSuccessMessage]
  )

  const updatePlaceOperatingSchedule = useCallback(
    async (placeId: number, payload: AdminPlaceOperatingScheduleUpdateRequest) => {
      const action: PlaceUpdateAction = 'operating-schedule'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceOperatingSchedule(placeId, payload)

        setPlaceDetail((prevPlaceDetail) =>
          prevPlaceDetail?.id === placeId
            ? {
                ...prevPlaceDetail,
                regularHours: data.regularHours,
                operatingExceptions: data.exceptions,
              }
            : prevPlaceDetail
        )
        showActionSuccessMessage(data.message || '장소 영업시간을 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(
            error,
            ADMIN_PLACE_UPDATE_ERROR_MESSAGE
          ),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 영업시간 수정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, showActionSuccessMessage]
  )

  const updatePlaceDiscoveryStatus = useCallback(
    async (placeId: number, payload: AdminPlaceDiscoveryStatusUpdateRequest) => {
      const action: PlaceUpdateAction = 'discovery-status'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceDiscoveryStatus(placeId, payload)

        setPlaces((prevPlaces) =>
          prevPlaces.map((place) =>
            place.id === placeId
              ? {
                  ...place,
                  discoveryStatus: data.discoveryStatus,
                }
              : place
          )
        )
        setPlaceDetail((prevPlaceDetail) =>
          prevPlaceDetail?.id === placeId
            ? {
                ...prevPlaceDetail,
                discoveryStatus: data.discoveryStatus,
              }
            : prevPlaceDetail
        )
        showActionSuccessMessage(data.message || '장소 탐색 노출 상태를 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(
            error,
            ADMIN_PLACE_UPDATE_ERROR_MESSAGE
          ),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 탐색 노출 상태 수정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, setPlaces, showActionSuccessMessage]
  )

  const updatePlaceTouristInfo = useCallback(
    async (placeId: number, payload: AdminPlaceTouristInfoUpdateRequest) => {
      const action: PlaceUpdateAction = 'tourist-info'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceTouristInfo(placeId, payload)

        setPlaces((current) =>
          current.map((place) =>
            place.id === placeId
              ? {
                  ...place,
                  englishName: data.englishName,
                  touristSummary: data.touristSummary,
                  touristCategories: data.touristCategories,
                }
              : place
          )
        )
        setPlaceDetail((current) =>
          current?.id === placeId
            ? {
                ...current,
                englishName: data.englishName,
                touristSummary: data.touristSummary,
                touristCategories: data.touristCategories,
              }
            : current
        )
        showActionSuccessMessage(data.message || '장소 방문객 안내 정보를 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(
            error,
            ADMIN_PLACE_UPDATE_ERROR_MESSAGE
          ),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 방문객 안내 정보 수정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, setPlaces, showActionSuccessMessage]
  )

  const updatePlaceCoordinates = useCallback(
    async (placeId: number, payload: AdminPlaceCoordinatesUpdateRequest) => {
      const action: PlaceUpdateAction = 'coordinates'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceCoordinates(placeId, payload)
        const coordinatePatch = {
          latitude: data.latitude,
          longitude: data.longitude,
        }

        setPlaces((current) =>
          current.map((place) =>
            place.id === placeId ? { ...place, ...coordinatePatch } : place
          )
        )
        setPlaceDetail((current) =>
          current?.id === placeId ? { ...current, ...coordinatePatch } : current
        )
        showActionSuccessMessage(data.message || '장소 좌표를 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(error, '장소 좌표를 수정하지 못했습니다.'),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 좌표 수정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, setPlaces, showActionSuccessMessage]
  )

  const updatePlaceGeocoding = useCallback(
    async (placeId: number, payload: AdminPlaceGeocodingUpdateRequest) => {
      const action: PlaceUpdateAction = 'geocoding'
      if (updatingPlaceIdsRef.current[action] !== null) {
        return false
      }

      updatingPlaceIdsRef.current[action] = placeId
      setUpdatingPlaceIds((current) => ({ ...current, [action]: placeId }))
      setUpdateErrorMessages((current) => ({ ...current, [action]: '' }))
      clearActionSuccessMessage()

      try {
        const data = await updateAdminPlaceGeocoding(placeId, payload)
        const geocodingPatch = {
          address: data.address,
          roadAddress: data.roadAddress,
          jibunAddress: data.jibunAddress,
          postalCode: data.postalCode,
          geocodingSource: data.geocodingSource,
          latitude: data.latitude,
          longitude: data.longitude,
        }

        setPlaces((current) =>
          current.map((place) =>
            place.id === placeId ? { ...place, ...geocodingPatch } : place
          )
        )
        setPlaceDetail((current) =>
          current?.id === placeId ? { ...current, ...geocodingPatch } : current
        )
        showActionSuccessMessage(data.message || '장소 주소와 좌표를 저장했습니다.')

        return true
      } catch (error) {
        setUpdateErrorMessages((current) => ({
          ...current,
          [action]: getAdminPlaceErrorMessage(
            error,
            '장소 주소와 좌표를 수정하지 못했습니다.'
          ),
        }))

        if (shouldClearAuth(error)) {
          clearAuth()
        }

        logDebugError('관리자 장소 주소와 좌표 보정 실패', error)

        return false
      } finally {
        updatingPlaceIdsRef.current[action] = null
        setUpdatingPlaceIds((current) => ({ ...current, [action]: null }))
      }
    },
    [clearActionSuccessMessage, clearAuth, setPlaceDetail, setPlaces, showActionSuccessMessage]
  )

  return {
    deleteErrorMessage,
    updateErrorMessages,
    deletingPlaceId,
    updatingPlaceIds,
    clearUpdateErrorMessage,
    deletePlace,
    updatePlaceBasicInformation,
    updatePlaceDiscoveryStatus,
    updatePlaceOperatingStatus,
    updatePlaceOperatingSchedule,
    updatePlaceTouristInfo,
    updatePlaceCoordinates,
    updatePlaceGeocoding,
  }
}
