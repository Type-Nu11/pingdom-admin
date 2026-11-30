import { AdminLayout } from '../../../../app/layouts/AdminLayout'
import * as AdminShell from '../../../../app/layouts/AdminShell.styles'
import { MaterialIcon } from '../../../../shared/ui/MaterialIcon'
import { useCallback, useMemo, useState } from 'react'
import { useAssistantDetail, useRegisterAssistantPlaceActions, useReportAssistantPlaceResult } from '../../../assistant/model/AssistantDetailContext'
import { useLocation, useNavigate } from 'react-router-dom'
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
import { useAdminPlaceOperatingNotices, type AdminPlaceNoticeAction } from '../hooks/useAdminPlaceOperatingNotices'
import { useAdminPlaces } from '../hooks/useAdminPlaces'
import { usePlaceListControls } from '../hooks/usePlaceListControls'
import { usePlaceMapViewport } from '../hooks/usePlaceMapViewport'
import { usePlaceSelection } from '../hooks/usePlaceSelection'
import { DISCOVERY_STATUS_LABELS, OPERATING_STATUS_LABELS } from '../model/placeStatusLabels'
import { useAuth } from '../../../../hooks/useAuth'
import { getPlaceCategoryLabel } from '../../../../utils/placeCategory'
import type {
  AdminPlaceBasicInformationUpdateRequest,
  AdminPlaceCoordinatesUpdateRequest,
  AdminPlaceDetail,
  AdminPlaceGeocodingUpdateRequest,
} from '../types/adminPlace.types'
import * as S from './PlaceManagePage.styles'

const ADMIN_PLACE_PAGE_SIZE = 10

function PlaceManagePage() {
  const navigate = useNavigate()
  const { key: locationKey } = useLocation()
  const { user } = useAuth()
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
    placeDetail: loadedPlaceDetail,
    detailRequestPlaceId,
    isDetailLoading: detailLoading,
    detailErrorMessage: detailLoadError,
    deletingPlaceId,
    updatingPlaceIds,
    fetchAdminPlaces,
    cancelPlaceListLoad,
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
  const resetDialogs = useCallback(() => {
    setDeleteConfirmPlace(null)
    setPlaceOperation(null)
    setTouristInfoEditPlace(null)
    setOperatingNoticePlace(null)
    setDataCorrectionPlace(null)
  }, [])
  const selection = usePlaceSelection({ placeDetail: loadedPlaceDetail, detailRequestPlaceId,
    isDetailLoading: detailLoading, detailErrorMessage: detailLoadError, clearPlaceDetail, fetchAdminPlaceDetail, resetDialogs })
  const { selectedPlace, detail: placeDetail, loading: isDetailLoading, error: detailErrorMessage, close: handleClosePlaceDetail } = selection
  const list = usePlaceListControls({ page, totalPages, isLoading, isError, fetchPlaces: fetchAdminPlaces,
    cancelListLoad: cancelPlaceListLoad, closeDetail: handleClosePlaceDetail })
  const { mapRef, mapPanelRef, detailPanelRef, markers, fitBoundsKey, focusPlace, onReady } =
    usePlaceMapViewport(places, selectedPlace, list.refreshRevision)

  const assistantDetail = useMemo(() => {
    if (!placeDetail || isDetailLoading || detailErrorMessage) return null
    const operating = placeDetail.operatingStatus
    const discovery = placeDetail.discoveryStatus
    return { role: 'ADMIN' as const, placeId: placeDetail.id, facts: [
      { label: '장소 이름', value: placeDetail.name },
      { label: '주소', value: placeDetail.address || '주소 정보 없음' },
      { label: '카테고리', value: getPlaceCategoryLabel(placeDetail) },
      ...(operating && Object.hasOwn(OPERATING_STATUS_LABELS, operating) ? [{ label: '운영 상태', value: OPERATING_STATUS_LABELS[operating] }] : []),
      ...(discovery && Object.hasOwn(DISCOVERY_STATUS_LABELS, discovery) ? [{ label: '탐색 상태', value: DISCOVERY_STATUS_LABELS[discovery] }] : []),
    ] }
  }, [placeDetail, isDetailLoading, detailErrorMessage])
  useAssistantDetail(assistantDetail)
  const inspectorPlaceId = selectedPlace?.id
  const inspectorResult = isDetailLoading ? null
    : detailErrorMessage ? 'failed'
    : placeDetail ? (placeDetail.id === inspectorPlaceId ? 'ready' : 'failed') : null
  useReportAssistantPlaceResult(locationKey, inspectorPlaceId, inspectorResult)

  const {
    runningActions: noticeRunningActions,
    actionErrors: noticeActionErrors,
    clearActionError: clearNoticeActionError,
    createNotice,
    updateNotice,
    cancelNotice,
    expireNotices,
  } = useAdminPlaceOperatingNotices()
  const pageStart = totalCount > 0 ? (page - 1) * ADMIN_PLACE_PAGE_SIZE + 1 : 0
  const pageEnd = totalCount > 0 ? pageStart + places.length - 1 : 0
  const pageRangeLabel =
    !hasListResult ? (isLoading || list.isSearchPending ? '조회 중' : '조회 결과 없음') : totalCount > 0
      ? `${pageStart.toLocaleString()}–${pageEnd.toLocaleString()} / ${totalCount.toLocaleString()}개`
      : '0개'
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
  const adminIdentifier =
    user?.username || (typeof user?.id === 'number' ? `ID ${user.id}` : '관리자 계정')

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
        return focusPlace(placeDetail)
    }
    return true
  })

  const handleUpdateCoordinates = (payload: AdminPlaceCoordinatesUpdateRequest) =>
    dataCorrectionPlace ? updatePlaceCoordinates(dataCorrectionPlace.id, payload) : Promise.resolve(false)
  const handleUpdateBasicInformation = (payload: AdminPlaceBasicInformationUpdateRequest) =>
    dataCorrectionPlace ? updatePlaceBasicInformation(dataCorrectionPlace.id, payload) : Promise.resolve(false)
  const handleUpdateGeocoding = (payload: AdminPlaceGeocodingUpdateRequest) =>
    dataCorrectionPlace ? updatePlaceGeocoding(dataCorrectionPlace.id, payload) : Promise.resolve(false)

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
            listRef={list.listRef}
            collapsed={isPlacePanelCollapsed}
            places={places}
            selectedPlaceId={selectedPlace?.id ?? null}
            searchQuery={list.filters.query}
            sortParam={list.filters.sort}
            category={list.filters.category}
            page={page}
            totalCount={totalCount}
            totalPages={list.pageCount}
            hasNext={hasNext}
            isLoading={isLoading}
            isSearchPending={list.isSearchPending}
            hasListResult={hasListResult}
            isError={isError}
            errorMessage={errorMessage}
            pageRangeLabel={pageRangeLabel}
            visiblePageNumbers={list.visiblePages}
            hasActiveFilter={list.hasActiveFilter}
            onCollapse={() => setIsPlacePanelCollapsed(true)}
            onSearchChange={list.search}
            onClearSearch={list.clearSearch}
            onSortChange={list.changeSort}
            onCategoryChange={list.changeCategory}
            onRefresh={list.refresh}
            onClearFilters={list.resetFilters}
            onSelectPlace={place => selection.select(place.id)}
            onPageChange={list.changePage}
          />

          <PlaceMapPanel
            panelRef={mapPanelRef}
            mapRef={mapRef}
            markers={markers}
            displayCount={markers.length}
            fitBoundsKey={fitBoundsKey}
            selectedPlaceId={selectedPlace?.id ?? null}
            isListCollapsed={isPlacePanelCollapsed}
            onMarkerSelect={selection.select}
            onMapReady={onReady}
            onOpenList={() => setIsPlacePanelCollapsed(false)}
            inspector={
              <PlaceInspector
                ref={detailPanelRef}
                selectedPlace={selectedPlace}
                placeDetail={placeDetail}
                isLoading={isDetailLoading}
                errorMessage={detailErrorMessage}
                updatingPlaceIds={updatingPlaceIds}
                onClose={handleClosePlaceDetail}
                onRetry={selection.retry}
                onFocusMap={focusPlace}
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
