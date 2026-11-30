import { AdminLayout } from '../../../../app/layouts/AdminLayout'
import * as AdminShell from '../../../../app/layouts/AdminShell.styles'
import { MaterialIcon } from '../../../../shared/ui/MaterialIcon'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAssistantDetail, useRegisterAssistantPlaceActions, useReportAssistantPlaceResult } from '../../../assistant/model/AssistantDetailContext'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AdminNotificationButton } from '../../../../components/adminNotification/AdminNotificationButton'
import {
  PlaceOperationPanel,
  type PlaceOperation,
} from '../components/PlaceOperationPanel'
import { PlaceOperatingNoticeDialog } from '../components/PlaceOperatingNoticeDialog'
import { PlaceTouristInfoDialog } from '../components/PlaceTouristInfoDialog'
import {
  PlaceDataCorrectionDialog,
  type PlaceDataCorrectionAction,
} from '../components/PlaceDataCorrectionDialog'
import { PlaceDangerZoneDialog } from '../components/PlaceDangerZoneDialog'
import { PlaceInspector } from '../components/PlaceInspector'
import { PlaceMapPanel } from '../components/PlaceMapPanel'
import { PlaceListPanel } from '../components/PlaceListPanel'
import type {
  MapHandle,
  MapMarker,
} from '../../../../components/map/map.types'
import { isValidMapCoordinate } from '../../../../components/map/map.types'
import { useAdminPlaceOperatingNotices, type AdminPlaceNoticeAction } from '../hooks/useAdminPlaceOperatingNotices'
import { useAdminPlaces } from '../hooks/useAdminPlaces'
import { DISCOVERY_STATUS_LABELS, OPERATING_STATUS_LABELS } from '../model/placeStatusLabels'
import { useAuth } from '../../../../hooks/useAuth'
import { getPlaceCategoryLabel } from '../../../../utils/placeCategory'
import type {
  AdminPlaceBasicInformationUpdateRequest,
  AdminPlaceCategory,
  AdminPlaceCoordinatesUpdateRequest,
  AdminPlaceDetail,
  AdminPlaceDiscoveryStatus,
  AdminPlaceGeocodingUpdateRequest,
  AdminPlaceItem,
  AdminPlaceListSortParam,
} from '../types/adminPlace.types'
import * as S from './PlaceManagePage.styles'

const ADMIN_PLACE_PAGE_SIZE = 10
const MAX_VISIBLE_PAGE_NUMBER_COUNT = 3
const PLACE_SEARCH_DEBOUNCE_MS = 300
const DEFAULT_PLACE_SORT_PARAM: AdminPlaceListSortParam = 'LATEST'
function hasValidCoordinate(place: AdminPlaceItem) {
  return (
    typeof place.latitude === 'number' &&
    typeof place.longitude === 'number' &&
    isValidMapCoordinate({ latitude: place.latitude, longitude: place.longitude })
  )
}

function getVisiblePageNumbers(currentPage: number, totalPages: number) {
  if (totalPages < 1) {
    return []
  }

  const visiblePageCount = Math.min(MAX_VISIBLE_PAGE_NUMBER_COUNT, totalPages)
  const sidePageCount = Math.floor(visiblePageCount / 2)
  let startPage = Math.max(1, currentPage - sidePageCount)
  let endPage = Math.min(totalPages, startPage + visiblePageCount - 1)

  startPage = Math.max(1, endPage - visiblePageCount + 1)
  endPage = Math.min(totalPages, startPage + visiblePageCount - 1)

  return Array.from(
    { length: endPage - startPage + 1 },
    (_, index) => startPage + index
  )
}

function PlaceManagePage() {
  const navigate = useNavigate()
  const { key: locationKey } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedPlaceId = searchParams.get('placeId')
  const { user } = useAuth()
  const mapRef = useRef<MapHandle | null>(null)
  const [mapRevision, setMapRevision] = useState(0)
  const mapPanelRef = useRef<HTMLElement | null>(null)
  const placeDetailPanelRef = useRef<HTMLElement | null>(null)
  const placeListRef = useRef<HTMLDivElement | null>(null)
  const isSearchEffectReadyRef = useRef(false)
  const latestSortParamRef = useRef(DEFAULT_PLACE_SORT_PARAM)
  const latestCategoryRef = useRef<AdminPlaceCategory | undefined>(undefined)
  const shouldSkipNextSearchEffectRef = useRef(false)
  const searchTimeoutRef = useRef<ReturnType<typeof window.setTimeout> | null>(null)
  const [selectedPlace, setSelectedPlace] = useState<AdminPlaceItem | null>(null)
  const [isPlacePanelCollapsed, setIsPlacePanelCollapsed] = useState(false)
  const [deleteConfirmPlace, setDeleteConfirmPlace] =
    useState<AdminPlaceDetail | null>(null)
  const [placeOperation, setPlaceOperation] = useState<{
    action: PlaceOperation
    place: AdminPlaceDetail
  } | null>(null)
  const [touristInfoEditPlace, setTouristInfoEditPlace] =
    useState<AdminPlaceDetail | null>(null)
  const [operatingNoticePlace, setOperatingNoticePlace] =
    useState<AdminPlaceDetail | null>(null)
  const [initialNoticeAction, setInitialNoticeAction] = useState<AdminPlaceNoticeAction>('create')
  const [dataCorrectionPlace, setDataCorrectionPlace] =
    useState<AdminPlaceDetail | null>(null)
  const [initialCorrectionMode, setInitialCorrectionMode] = useState<PlaceDataCorrectionAction>('basic-information')
  const [selectedSortParam, setSelectedSortParam] = useState(DEFAULT_PLACE_SORT_PARAM)
  const [selectedCategory, setSelectedCategory] = useState<AdminPlaceCategory | ''>('')
  const [placeSearchQuery, setPlaceSearchQuery] = useState('')
  const {
    places,
    page,
    totalCount,
    totalPages,
    hasNext,
    isLoading,
    hasListResult,
    isError,
    errorMessage,
    deleteErrorMessage,
    updateErrorMessages,
    actionSuccessMessage,
    placeDetail,
    isDetailLoading,
    detailErrorMessage,
    deletingPlaceId,
    updatingPlaceIds,
    fetchAdminPlaces,
    fetchAdminPlaceDetail,
    clearPlaceDetail,
    clearUpdateErrorMessage,
    deletePlace,
    updatePlaceBasicInformation,
    updatePlaceDiscoveryStatus,
    updatePlaceOperatingStatus,
    updatePlaceOperatingSchedule,
    updatePlaceTouristInfo,
    updatePlaceCoordinates,
    updatePlaceGeocoding,
  } = useAdminPlaces({
    limit: ADMIN_PLACE_PAGE_SIZE,
  })
  const assistantDetail = useMemo(() => {
    if (!placeDetail || !linkedPlaceId || Number(linkedPlaceId) !== placeDetail.id || isDetailLoading || detailErrorMessage) return null
    const operating = placeDetail.operatingStatus
    const discovery = placeDetail.discoveryStatus
    return { role: 'ADMIN' as const, placeId: placeDetail.id, facts: [
      { label: '장소 이름', value: placeDetail.name },
      { label: '주소', value: placeDetail.address || '주소 정보 없음' },
      { label: '카테고리', value: getPlaceCategoryLabel(placeDetail) },
      ...(operating && Object.hasOwn(OPERATING_STATUS_LABELS, operating) ? [{ label: '운영 상태', value: OPERATING_STATUS_LABELS[operating] }] : []),
      ...(discovery && Object.hasOwn(DISCOVERY_STATUS_LABELS, discovery) ? [{ label: '탐색 상태', value: DISCOVERY_STATUS_LABELS[discovery] }] : []),
    ] }
  }, [placeDetail, linkedPlaceId, isDetailLoading, detailErrorMessage])
  useAssistantDetail(assistantDetail)
  const inspectorPlaceId = selectedPlace?.id
  const inspectorResult = inspectorPlaceId !== Number(linkedPlaceId) || isDetailLoading ? null
    : detailErrorMessage ? 'failed'
    : placeDetail ? (placeDetail.id === inspectorPlaceId ? 'ready' : 'failed') : null
  useReportAssistantPlaceResult(locationKey, inspectorPlaceId, inspectorResult)

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      setDeleteConfirmPlace(null); setPlaceOperation(null); setDataCorrectionPlace(null)
      setTouristInfoEditPlace(null); setOperatingNoticePlace(null)
      clearPlaceDetail()
      const id = Number(linkedPlaceId)
      if (!linkedPlaceId || !Number.isSafeInteger(id) || id <= 0) {
        setSelectedPlace(null)
        return
      }
      setSelectedPlace({ id, name: `장소 #${id}`, address: '', latitude: NaN, longitude: NaN, userId: 0 })
      void fetchAdminPlaceDetail(id).then(detail => {
        if (active && detail?.id === id) setSelectedPlace(detail)
      })
    }, 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [linkedPlaceId, fetchAdminPlaceDetail, clearPlaceDetail])
  const {
    runningActions: noticeRunningActions,
    actionErrors: noticeActionErrors,
    clearActionError: clearNoticeActionError,
    createNotice,
    updateNotice,
    cancelNotice,
    expireNotices,
  } = useAdminPlaceOperatingNotices()
  const safeTotalPages = Math.max(totalPages, 1)
  const visiblePageNumbers = getVisiblePageNumbers(page, safeTotalPages)
  const placeKeyword = placeSearchQuery.trim()
  const hasActivePlaceFilter = placeKeyword.length > 0 || selectedCategory !== ''
  const pageStart = totalCount > 0 ? (page - 1) * ADMIN_PLACE_PAGE_SIZE + 1 : 0
  const pageEnd = totalCount > 0 ? pageStart + places.length - 1 : 0
  const pageRangeLabel =
    !hasListResult ? (isLoading ? '조회 중' : '조회 결과 없음') : totalCount > 0
      ? `${pageStart.toLocaleString()}–${pageEnd.toLocaleString()} / ${totalCount.toLocaleString()}개`
      : '0개'
  const isPlaceDetailOpen = selectedPlace !== null
  const isDeletingSelectedPlace =
    selectedPlace !== null && deletingPlaceId === selectedPlace.id
  const activeOperationErrorMessage = placeOperation
    ? updateErrorMessages[placeOperation.action]
    : ''
  const activeUpdatingAction =
    placeOperation && updatingPlaceIds[placeOperation.action] !== null
      ? placeOperation.action
      : null
  const activeDataCorrectionAction: PlaceDataCorrectionAction | null =
    updatingPlaceIds['basic-information'] !== null
      ? 'basic-information'
      : updatingPlaceIds.geocoding !== null
      ? 'geocoding'
      : updatingPlaceIds.coordinates !== null
        ? 'coordinates'
        : null
  const placeMapMarkers = useMemo<MapMarker[]>(
    () =>
      places.filter(hasValidCoordinate).map((place) => ({
        id: place.id,
        latitude: place.latitude,
        longitude: place.longitude,
        label: place.name,
        category: place.category,
        categoryName: place.categoryName,
      })),
    [places]
  )
  const placeMapFitBoundsKey = useMemo(
    () =>
      `${mapRevision}:` + placeMapMarkers
        .map((marker) => `${marker.id}:${marker.latitude}:${marker.longitude}`)
        .join('|'),
    [placeMapMarkers, mapRevision]
  )
  const adminIdentifier =
    user?.username || (typeof user?.id === 'number' ? `ID ${user.id}` : '관리자 계정')

  const clearPendingPlaceSearch = useCallback(() => {
    if (!searchTimeoutRef.current) {
      return
    }

    window.clearTimeout(searchTimeoutRef.current)
    searchTimeoutRef.current = null
  }, [])

  const scrollPlaceListToTop = useCallback(() => {
    window.requestAnimationFrame(() => {
      placeListRef.current?.scrollTo({
        top: 0,
        behavior: 'smooth',
      })
    })
  }, [])

  const handleClosePlaceDetail = useCallback(() => {
    setSelectedPlace(null)
    clearPlaceDetail()
    setSearchParams(params => { const next = new URLSearchParams(params); next.delete('placeId'); return next }, { replace: true })
  }, [clearPlaceDetail, setSearchParams])

  const getSelectedPlaceMapOffsetX = useCallback(() => {
    const mapPanel = mapPanelRef.current
    const detailPanel = placeDetailPanelRef.current

    if (!isPlaceDetailOpen || !mapPanel || !detailPanel) {
      return 0
    }

    const mapRect = mapPanel.getBoundingClientRect()
    const detailRect = detailPanel.getBoundingClientRect()
    const coveredWidth = Math.min(
      mapRect.width,
      Math.max(0, detailRect.right - mapRect.left)
    )
    const remainingMapWidth = mapRect.width - coveredWidth

    if (coveredWidth <= 0 || remainingMapWidth < 240) {
      return 0
    }

    return coveredWidth / 2
  }, [isPlaceDetailOpen])

  const focusPlaceOnVisibleMap = useCallback(
    (place: AdminPlaceItem) => {
      if (!hasValidCoordinate(place)) {
        return
      }

      mapRef.current?.relayout()
      mapRef.current?.moveTo(place.latitude, place.longitude, {
        offsetX: getSelectedPlaceMapOffsetX(),
      })
    },
    [getSelectedPlaceMapOffsetX]
  )

  const handleMapReady = useCallback(() => {
    if (selectedPlace) focusPlaceOnVisibleMap(selectedPlace)
  }, [focusPlaceOnVisibleMap, selectedPlace])

  useEffect(() => {
    latestSortParamRef.current = selectedSortParam
  }, [selectedSortParam])

  useEffect(() => {
    latestCategoryRef.current = selectedCategory || undefined
  }, [selectedCategory])

  useEffect(() => {
    if (!isSearchEffectReadyRef.current) {
      isSearchEffectReadyRef.current = true

      return
    }

    if (shouldSkipNextSearchEffectRef.current) {
      shouldSkipNextSearchEffectRef.current = false

      return
    }

    clearPendingPlaceSearch()

    const nextKeyword = placeSearchQuery.trim()
    searchTimeoutRef.current = window.setTimeout(() => {
      searchTimeoutRef.current = null
      void fetchAdminPlaces({
        page: 1,
        sortParam: latestSortParamRef.current,
        keyword: nextKeyword,
        category: latestCategoryRef.current,
      }).then((isSuccess) => {
        if (isSuccess) {
          scrollPlaceListToTop()
        }
      })
    }, PLACE_SEARCH_DEBOUNCE_MS)

    return clearPendingPlaceSearch
  }, [
    clearPendingPlaceSearch,
    fetchAdminPlaces,
    placeSearchQuery,
    scrollPlaceListToTop,
  ])

  const handleSelectPlace = useCallback(
    (place: AdminPlaceItem) => {
      setSearchParams(params => { const next = new URLSearchParams(params); next.set('placeId', String(place.id)); return next })
    },
    [setSearchParams]
  )

  const handleSelectMapMarker = useCallback(
    (placeId: number) => {
      const nextPlace = places.find((place) => place.id === placeId)

      if (nextPlace) {
        handleSelectPlace(nextPlace)
      }
    },
    [handleSelectPlace, places]
  )

  const handleSearchQueryChange = (nextQuery: string) => {
    setPlaceSearchQuery(nextQuery)
    handleClosePlaceDetail()
  }

  const handleClearPlaceSearch = () => {
    clearPendingPlaceSearch()
    shouldSkipNextSearchEffectRef.current = true
    setPlaceSearchQuery('')
    handleClosePlaceDetail()

    void fetchAdminPlaces({
      page: 1,
      sortParam: selectedSortParam,
      keyword: '',
      category: selectedCategory || undefined,
    }).then((isSuccess) => {
      if (isSuccess) {
        scrollPlaceListToTop()
      }
    })
  }

  const handleClearPlaceFilters = () => {
    clearPendingPlaceSearch()
    shouldSkipNextSearchEffectRef.current = true
    setPlaceSearchQuery('')
    setSelectedCategory('')
    handleClosePlaceDetail()

    void fetchAdminPlaces({
      page: 1,
      sortParam: selectedSortParam,
      keyword: '',
      category: undefined,
    }).then((isSuccess) => {
      if (isSuccess) {
        handleClosePlaceDetail()
      }
    })
  }

  const handleRefresh = () => {
    clearPendingPlaceSearch()
    handleClosePlaceDetail()

    void fetchAdminPlaces({
      page,
      sortParam: selectedSortParam,
      keyword: placeKeyword,
      category: selectedCategory || undefined,
    }).then((isSuccess) => {
      if (isSuccess) {
        setMapRevision(revision => revision + 1)
        handleClosePlaceDetail()
      }
    })
  }

  const handleSortChange = (value: string) => {
    const nextSortParam = value as AdminPlaceListSortParam

    clearPendingPlaceSearch()
    setSelectedSortParam(nextSortParam)
    handleClosePlaceDetail()

    void fetchAdminPlaces({
      page: 1,
      sortParam: nextSortParam,
      keyword: placeKeyword,
      category: selectedCategory || undefined,
    }).then((isSuccess) => {
      if (isSuccess) {
        handleClosePlaceDetail()
        scrollPlaceListToTop()
      }
    })
  }

  const handleCategoryChange = (value: string) => {
    const nextCategory = value as AdminPlaceCategory | ''

    clearPendingPlaceSearch()
    setSelectedCategory(nextCategory)
    handleClosePlaceDetail()

    void fetchAdminPlaces({
      page: 1,
      sortParam: selectedSortParam,
      keyword: placeKeyword,
      category: nextCategory || undefined,
    }).then((isSuccess) => {
      if (isSuccess) {
        scrollPlaceListToTop()
      }
    })
  }

  const handlePageChange = (nextPage: number) => {
    const nextPageNumber = Math.min(Math.max(nextPage, 1), safeTotalPages)

    if (nextPageNumber === page || isLoading) {
      return
    }

    clearPendingPlaceSearch()
    handleClosePlaceDetail()

    void fetchAdminPlaces({
      page: nextPageNumber,
      sortParam: selectedSortParam,
      keyword: placeKeyword,
      category: selectedCategory || undefined,
    }).then((isSuccess) => {
      if (isSuccess) {
        handleClosePlaceDetail()
        scrollPlaceListToTop()
      }
    })
  }

  const handleOpenDeleteConfirm = () => {
    if (!placeDetail || isDeletingSelectedPlace) {
      return
    }

    setDeleteConfirmPlace(placeDetail)
  }

  const handleCloseDeleteConfirm = useCallback(() => {
    if (deletingPlaceId !== null) {
      return
    }

    setDeleteConfirmPlace(null)
  }, [deletingPlaceId])

  const handleDeleteCompleted = () => {
    setDeleteConfirmPlace(null)
    handleClosePlaceDetail()
  }

  const handleOpenPlaceOperation = (action: PlaceOperation) => {
    if (!placeDetail || updatingPlaceIds[action] !== null) {
      return
    }

    clearUpdateErrorMessage(action)
    setPlaceOperation({ action, place: placeDetail })
  }

  const handleClosePlaceOperation = useCallback(() => {
    if (
      placeOperation &&
      updatingPlaceIds[placeOperation.action] !== null
    ) {
      return
    }

    setPlaceOperation(null)
  }, [placeOperation, updatingPlaceIds])

  const handleDiscoveryStatusUpdated = useCallback(
    (discoveryStatus: AdminPlaceDiscoveryStatus) => {
      setSelectedPlace((currentPlace) =>
        currentPlace && placeOperation?.place.id === currentPlace.id
          ? { ...currentPlace, discoveryStatus }
          : currentPlace
      )
    },
    [placeOperation?.place.id]
  )

  const handleOpenTouristInfo = () => {
    if (!placeDetail || updatingPlaceIds['tourist-info'] !== null) {
      return
    }

    clearUpdateErrorMessage('tourist-info')
    setTouristInfoEditPlace(placeDetail)
  }

  const handleCloseTouristInfo = useCallback(() => {
    if (updatingPlaceIds['tourist-info'] !== null) {
      return
    }

    setTouristInfoEditPlace(null)
  }, [updatingPlaceIds])

  const openOperatingNotices = (initialAction: AdminPlaceNoticeAction = 'create') => {
    if (!placeDetail) {
      return
    }

    clearNoticeActionError('create')
    clearNoticeActionError('update')
    clearNoticeActionError('cancel')
    clearNoticeActionError('expire')
    setInitialNoticeAction(initialAction)
    setOperatingNoticePlace(placeDetail)
  }

  const handleCloseOperatingNotices = useCallback(() => {
    if (Object.values(noticeRunningActions).some(Boolean)) {
      return
    }

    setOperatingNoticePlace(null)
  }, [noticeRunningActions])

  const openDataCorrection = (initialMode: PlaceDataCorrectionAction = 'basic-information') => {
    if (!placeDetail || activeDataCorrectionAction) {
      return
    }

    clearUpdateErrorMessage('geocoding')
    clearUpdateErrorMessage('coordinates')
    clearUpdateErrorMessage('basic-information')
    setInitialCorrectionMode(initialMode)
    setDataCorrectionPlace(placeDetail)
  }

  const handleCloseDataCorrection = useCallback(() => {
    if (activeDataCorrectionAction) {
      return
    }

    setDataCorrectionPlace(null)
  }, [activeDataCorrectionAction])

  useRegisterAssistantPlaceActions((action, expectedLocationKey, expectedPlaceId) => {
    if (expectedLocationKey !== locationKey || inspectorResult !== 'ready' || placeDetail?.id !== expectedPlaceId
      || placeOperation || operatingNoticePlace || touristInfoEditPlace || dataCorrectionPlace || deleteConfirmPlace
      || deletingPlaceId !== null || Object.values(updatingPlaceIds).some(id => id !== null)
      || Object.values(noticeRunningActions).some(Boolean)) return false

    switch (action) {
      case 'operating-status':
      case 'discovery-status':
      case 'operating-schedule': handleOpenPlaceOperation(action); break
      case 'notice-create': openOperatingNotices(); break
      case 'notice-update': openOperatingNotices('update'); break
      case 'notice-cancel': openOperatingNotices('cancel'); break
      case 'notice-expire': openOperatingNotices('expire'); break
      case 'tourist-info': handleOpenTouristInfo(); break
      case 'basic-information':
      case 'geocoding':
      case 'coordinates': openDataCorrection(action); break
      case 'delete': handleOpenDeleteConfirm(); break
      case 'map':
        if (!hasValidCoordinate(placeDetail) || !mapRef.current) return false
        focusPlaceOnVisibleMap(placeDetail)
        break
    }
    return true
  })

  const handleUpdateCoordinates = useCallback(
    async (payload: AdminPlaceCoordinatesUpdateRequest) => {
      if (!dataCorrectionPlace) {
        return false
      }

      const isSuccess = await updatePlaceCoordinates(dataCorrectionPlace.id, payload)
      if (isSuccess) {
        setSelectedPlace((current) =>
          current?.id === dataCorrectionPlace.id ? { ...current, ...payload } : current
        )
      }

      return isSuccess
    },
    [dataCorrectionPlace, updatePlaceCoordinates]
  )

  const handleUpdateBasicInformation = useCallback(
    async (payload: AdminPlaceBasicInformationUpdateRequest) => {
      if (!dataCorrectionPlace) {
        return false
      }

      const isSuccess = await updatePlaceBasicInformation(dataCorrectionPlace.id, payload)
      if (isSuccess) {
        setSelectedPlace((current) =>
          current?.id === dataCorrectionPlace.id
            ? {
                ...current,
                name: payload.name,
                category: payload.category,
                categoryName: getPlaceCategoryLabel({ category: payload.category }),
              }
            : current
        )
      }

      return isSuccess
    },
    [dataCorrectionPlace, updatePlaceBasicInformation]
  )

  const handleUpdateGeocoding = useCallback(
    async (payload: AdminPlaceGeocodingUpdateRequest) => {
      if (!dataCorrectionPlace) {
        return false
      }

      const isSuccess = await updatePlaceGeocoding(dataCorrectionPlace.id, payload)
      if (isSuccess) {
        setSelectedPlace((current) =>
          current?.id === dataCorrectionPlace.id
            ? {
                ...current,
                address: payload.address,
                roadAddress: payload.roadAddress,
                jibunAddress: payload.jibunAddress,
                postalCode: payload.postalCode,
                latitude: payload.latitude,
                longitude: payload.longitude,
              }
            : current
        )
      }

      return isSuccess
    },
    [dataCorrectionPlace, updatePlaceGeocoding]
  )

  useEffect(() => {
    if (!selectedPlace || !hasValidCoordinate(selectedPlace)) {
      return
    }

    const recenterSelectedPlace = () => focusPlaceOnVisibleMap(selectedPlace)

    const recenterAnimationFrame = window.requestAnimationFrame(recenterSelectedPlace)
    const recenterTimer = window.setTimeout(recenterSelectedPlace, 220)
    let resizeFrame: number | null = null
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame)
      resizeFrame = window.requestAnimationFrame(recenterSelectedPlace)
    })
    if (mapPanelRef.current) observer?.observe(mapPanelRef.current)
    if (placeDetailPanelRef.current) observer?.observe(placeDetailPanelRef.current)

    return () => {
      observer?.disconnect()
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame)
      window.cancelAnimationFrame(recenterAnimationFrame)
      window.clearTimeout(recenterTimer)
    }
  }, [focusPlaceOnVisibleMap, isPlacePanelCollapsed, selectedPlace])


  return (
    <AdminLayout identifier={adminIdentifier} profileLabel="관리자 계정"
      header={<>
        <AdminShell.TopTitleGroup>
            <AdminShell.TopTitle>장소 관리</AdminShell.TopTitle>
          </AdminShell.TopTitleGroup>
          <AdminShell.TopActions>
            <AdminShell.TopActionButton
              type="button"
              onClick={() => navigate('/recommendations/metrics')}
            >
              <MaterialIcon aria-hidden="true">monitoring</MaterialIcon>
              추천 성과
            </AdminShell.TopActionButton>
            <AdminShell.TopActionButton
              type="button"
              onClick={() => navigate('/places/information-verification')}
            >
              <MaterialIcon aria-hidden="true">fact_check</MaterialIcon>
              정보 검증
            </AdminShell.TopActionButton>
            <AdminShell.TopActionButton
              type="button"
              onClick={() => navigate('/places/duplicate-candidates')}
            >
              <MaterialIcon aria-hidden="true">merge_type</MaterialIcon>
              중복 후보 검토
            </AdminShell.TopActionButton>
            <AdminShell.TopActionButton
              type="button"
              disabled={!placeDetail || isDetailLoading || isDeletingSelectedPlace}
              onClick={handleOpenDeleteConfirm}
              title={
                placeDetail
                  ? '선택한 장소를 삭제합니다.'
                  : '장소를 선택한 뒤 삭제할 수 있습니다.'
              }
            >
              <MaterialIcon aria-hidden="true">warning</MaterialIcon>
              장소 삭제
            </AdminShell.TopActionButton>
            <AdminNotificationButton />
          </AdminShell.TopActions>
      </>}
      overlays={<>
        {actionSuccessMessage ? (
        <S.ActionToast role="status">
          <MaterialIcon aria-hidden="true">check_circle</MaterialIcon>
          <span>{actionSuccessMessage}</span>
        </S.ActionToast>
      ) : null}

      {placeOperation ? (
        <PlaceOperationPanel
          action={placeOperation.action}
          place={placeOperation.place}
          actionErrorMessage={activeOperationErrorMessage}
          updatingAction={activeUpdatingAction}
          onClose={handleClosePlaceOperation}
          onDiscoveryStatusUpdated={handleDiscoveryStatusUpdated}
          onUpdateOperatingStatus={updatePlaceOperatingStatus}
          onUpdateDiscoveryStatus={updatePlaceDiscoveryStatus}
          onUpdateOperatingSchedule={updatePlaceOperatingSchedule}
        />
      ) : null}

      {touristInfoEditPlace ? (
        <PlaceTouristInfoDialog
          place={touristInfoEditPlace}
          isSaving={updatingPlaceIds['tourist-info'] !== null}
          errorMessage={updateErrorMessages['tourist-info']}
          onClose={handleCloseTouristInfo}
          onSubmit={updatePlaceTouristInfo}
        />
      ) : null}

      {operatingNoticePlace ? (
        <PlaceOperatingNoticeDialog
          place={operatingNoticePlace}
          initialAction={initialNoticeAction}
          runningActions={noticeRunningActions}
          actionErrors={noticeActionErrors}
          onClearActionError={clearNoticeActionError}
          onClose={handleCloseOperatingNotices}
          onCreate={createNotice}
          onUpdate={updateNotice}
          onCancel={cancelNotice}
          onExpire={expireNotices}
        />
      ) : null}

      {dataCorrectionPlace ? (
        <PlaceDataCorrectionDialog
          place={dataCorrectionPlace}
          initialMode={initialCorrectionMode}
          updatingAction={activeDataCorrectionAction}
          errorMessages={{
            'basic-information': updateErrorMessages['basic-information'],
            geocoding: updateErrorMessages.geocoding,
            coordinates: updateErrorMessages.coordinates,
          }}
          onClearError={clearUpdateErrorMessage}
          onClose={handleCloseDataCorrection}
          onUpdateBasicInformation={handleUpdateBasicInformation}
          onUpdateCoordinates={handleUpdateCoordinates}
          onUpdateGeocoding={handleUpdateGeocoding}
        />
      ) : null}

      {deleteConfirmPlace ? (
        <PlaceDangerZoneDialog
          place={deleteConfirmPlace}
          deletingPlaceId={deletingPlaceId}
          errorMessage={deleteErrorMessage}
          onClose={handleCloseDeleteConfirm}
          onDelete={deletePlace}
          onDeleted={handleDeleteCompleted}
        />
      ) : null}
      </>}>

        <S.SplitContent $isPanelCollapsed={isPlacePanelCollapsed}>
          <PlaceListPanel
            listRef={placeListRef}
            collapsed={isPlacePanelCollapsed}
            places={places}
            selectedPlaceId={selectedPlace?.id ?? null}
            searchQuery={placeSearchQuery}
            sortParam={selectedSortParam}
            category={selectedCategory}
            page={page}
            totalCount={totalCount}
            totalPages={safeTotalPages}
            hasNext={hasNext}
            isLoading={isLoading}
            hasListResult={hasListResult}
            isError={isError}
            errorMessage={errorMessage}
            pageRangeLabel={pageRangeLabel}
            visiblePageNumbers={visiblePageNumbers}
            hasActiveFilter={hasActivePlaceFilter}
            onCollapse={() => setIsPlacePanelCollapsed(true)}
            onSearchChange={handleSearchQueryChange}
            onClearSearch={handleClearPlaceSearch}
            onSortChange={handleSortChange}
            onCategoryChange={handleCategoryChange}
            onRefresh={handleRefresh}
            onClearFilters={handleClearPlaceFilters}
            onSelectPlace={handleSelectPlace}
            onPageChange={handlePageChange}
          />

          <PlaceMapPanel
            panelRef={mapPanelRef}
            mapRef={mapRef}
            markers={placeMapMarkers}
            displayCount={placeMapMarkers.length}
            fitBoundsKey={placeMapFitBoundsKey}
            selectedPlaceId={selectedPlace?.id ?? null}
            isListCollapsed={isPlacePanelCollapsed}
            onMarkerSelect={handleSelectMapMarker}
            onMapReady={handleMapReady}
            onOpenList={() => setIsPlacePanelCollapsed(false)}
            inspector={
              <PlaceInspector
                ref={placeDetailPanelRef}
                selectedPlace={selectedPlace}
                placeDetail={placeDetail}
                isLoading={isDetailLoading}
                errorMessage={detailErrorMessage}
                updatingPlaceIds={updatingPlaceIds}
                onClose={handleClosePlaceDetail}
                onRetry={(placeId) => { void fetchAdminPlaceDetail(placeId).then(detail => { if (detail?.id === placeId) setSelectedPlace(current => current?.id === placeId ? detail : current) }) }}
                onFocusMap={focusPlaceOnVisibleMap}
                onOpenOperation={handleOpenPlaceOperation}
                onOpenTouristInfo={handleOpenTouristInfo}
                onOpenOperatingNotices={() => openOperatingNotices()}
                onOpenDataCorrection={() => openDataCorrection()}
              />
            }
          />
        </S.SplitContent>
      </AdminLayout>
  )
}

export default PlaceManagePage
