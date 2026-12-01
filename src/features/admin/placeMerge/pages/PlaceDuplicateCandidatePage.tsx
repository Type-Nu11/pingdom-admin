import { AdminLayout } from '../../../../app/layouts/AdminLayout'
import * as AdminShell from '../../../../app/layouts/AdminShell.styles'
import { MaterialIcon } from '../../../../shared/ui/MaterialIcon'
import { FeedbackMessage } from '../../../../components/common/FeedbackMessage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminPlace } from '../../places/api/adminPlaceApi'
import { AdminNotificationButton } from '../../../../components/adminNotification/AdminNotificationButton'
import { AdminStatusFilter } from '../../../../components/common/AdminStatusFilter'
import { AdminPagination } from '../../../../components/common/AdminPagination'
import {
  useAdminPlaceDuplicateCandidates,
  type AdminPlaceDuplicateReviewAction,
} from '../hooks/useAdminPlaceDuplicateCandidates'
import { useAuth } from '../../../../hooks/useAuth'
import type { AdminPlaceDetail } from '../../places/types/adminPlace.types'
import type {
  AdminPlaceDuplicateCandidateStatus,
  AdminPlaceDuplicateReviewCandidate,
} from '../types/adminPlaceMerge.types'
import * as Shell from '../../places/pages/PlaceManagePage.styles'
import * as S from './PlaceMergePage.styles'
import * as ReviewWorkspace from '../../../../shared/ui/admin/AdminReviewWorkspace.styles'

const STATUS_OPTIONS: Array<{
  value: AdminPlaceDuplicateCandidateStatus
  label: string
}> = [
  { value: 'PENDING', label: '검토 대기' },
  { value: 'CONFIRMED', label: '중복 확정' },
  { value: 'REJECTED', label: '중복 아님' },
  { value: 'MERGED', label: '병합 완료' },
]

type ReviewDialogState = AdminPlaceDuplicateReviewAction | null

function formatDate(value?: string | null) {
  if (!value) {
    return '정보 없음'
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('ko-KR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
}

function getStatusLabel(status: AdminPlaceDuplicateCandidateStatus) {
  return STATUS_OPTIONS.find(({ value }) => value === status)?.label ?? status
}

function getConfidenceLabel(value: number) {
  return Number.isFinite(value) ? `${Math.round(value * 100)}%` : '-'
}

function PlaceDetailCard({
  place,
  label,
  selected,
  onSelect,
}: {
  place: AdminPlaceDetail
  label: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <S.PlaceCard $variant={selected ? 'target' : 'source'}>
      <S.PlaceCardHeader>
        <div>
          <S.PlaceCardLabel>{label}</S.PlaceCardLabel>
          <ReviewWorkspace.PlaceCardTitle title={place.name}>{place.name}</ReviewWorkspace.PlaceCardTitle>
        </div>
        <S.StatusTag $variant={selected ? 'target' : 'source'}>
          {selected ? '병합 후 유지' : `장소 #${place.id}`}
        </S.StatusTag>
      </S.PlaceCardHeader>
      <S.MetaList>
        <ReviewWorkspace.MetaRow>
          <dt>장소 ID</dt>
          <dd>{place.id}</dd>
        </ReviewWorkspace.MetaRow>
        <ReviewWorkspace.MetaRow>
          <dt>주소</dt>
          <dd title={place.address}>{place.address || '주소 정보 없음'}</dd>
        </ReviewWorkspace.MetaRow>
        <ReviewWorkspace.MetaRow>
          <dt>등록자</dt>
          <dd>{place.username || `사용자 ID ${place.userId}`}</dd>
        </ReviewWorkspace.MetaRow>
        <ReviewWorkspace.MetaRow>
          <dt>좌표</dt>
          <dd>{`${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}`}</dd>
        </ReviewWorkspace.MetaRow>
      </S.MetaList>
      <ReviewWorkspace.SecondaryButton type="button" disabled={selected} onClick={onSelect}>
        {selected ? '유지 장소로 선택됨' : '이 장소 유지'}
      </ReviewWorkspace.SecondaryButton>
    </S.PlaceCard>
  )
}

function PlaceDuplicateCandidatePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(null)
  const [placeDetails, setPlaceDetails] = useState<Record<number, AdminPlaceDetail>>({})
  const [isPlacesLoading, setIsPlacesLoading] = useState(false)
  const [placesErrorMessage, setPlacesErrorMessage] = useState('')
  const [dialogState, setDialogState] = useState<ReviewDialogState>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [targetPlaceId, setTargetPlaceId] = useState<number | null>(null)
  const [hasConfirmedMerge, setHasConfirmedMerge] = useState(false)
  const [formError, setFormError] = useState('')
  const latestPlacesRequestIdRef = useRef(0)
  const dialogCloseButtonRef = useRef<HTMLButtonElement | null>(null)
  const {
    status,
    candidates,
    totalCount,
    pageInfo,
    candidateDetail,
    isLoading,
    isDetailLoading,
    activeAction,
    errorMessage,
    detailErrorMessage,
    actionErrorMessage,
    dismissActionError,
    actionSuccessMessage,
    fetchCandidates,
    fetchCandidateDetail,
    clearCandidateDetail,
    confirmCandidate,
    rejectCandidate,
    mergeCandidate,
  } = useAdminPlaceDuplicateCandidates()
  const adminIdentifier =
    user?.username || (typeof user?.id === 'number' ? `ID ${user.id}` : '관리자 계정')

  const loadComparedPlaces = useCallback(async (candidate: AdminPlaceDuplicateReviewCandidate) => {
    const requestId = latestPlacesRequestIdRef.current + 1
    latestPlacesRequestIdRef.current = requestId
    setIsPlacesLoading(true)
    setPlacesErrorMessage('')

    try {
      const details = await Promise.all([
        getAdminPlace(candidate.leftPlaceId),
        getAdminPlace(candidate.rightPlaceId),
      ])

      if (requestId === latestPlacesRequestIdRef.current) {
        setPlaceDetails(Object.fromEntries(details.map((place) => [place.id, place])))
        setTargetPlaceId(candidate.leftPlaceId)
      }
    } catch {
      if (requestId === latestPlacesRequestIdRef.current) {
        setPlaceDetails({})
        setPlacesErrorMessage('비교할 장소 상세 정보를 불러오지 못했습니다.')
      }
    } finally {
      if (requestId === latestPlacesRequestIdRef.current) {
        setIsPlacesLoading(false)
      }
    }
  }, [])

  /* eslint-disable react-hooks/set-state-in-effect -- Start the selected candidate request with its loading/reset state and request-id guard. */
  useEffect(() => {
    if (candidateDetail) {
      void loadComparedPlaces(candidateDetail)
    }
  }, [candidateDetail, loadComparedPlaces])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!dialogState) {
      return
    }

    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    dialogCloseButtonRef.current?.focus()

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && activeAction === null) {
        setDialogState(null)
      }
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      previouslyFocusedElement?.focus()
    }
  }, [activeAction, dialogState])

  const clearSelection = () => {
    latestPlacesRequestIdRef.current += 1
    setSelectedCandidateId(null)
    setPlaceDetails({})
    setIsPlacesLoading(false)
    setPlacesErrorMessage('')
    setTargetPlaceId(null)
    clearCandidateDetail()
  }

  const handleStatusChange = (nextStatus: AdminPlaceDuplicateCandidateStatus) => {
    clearSelection()
    void fetchCandidates(nextStatus, 1)
  }

  const handlePageChange = (page: number) => {
    clearSelection()
    void fetchCandidates(status, page)
  }

  const handleSelectCandidate = (candidateId: number) => {
    setSelectedCandidateId(candidateId)
    setPlaceDetails({})
    setPlacesErrorMessage('')
    void fetchCandidateDetail(candidateId)
  }

  const openDialog = (action: AdminPlaceDuplicateReviewAction) => {
    setReviewNote('')
    setHasConfirmedMerge(false)
    setFormError(''); dismissActionError()
    setDialogState(action)
  }

  const closeDialog = () => {
    if (activeAction === null) {
      setDialogState(null)
    }
  }

  const completeAction = () => {
    setDialogState(null)
    setSelectedCandidateId(null)
    setPlaceDetails({})
    clearCandidateDetail()
  }

  const handleSubmitAction = async () => {
    if (!candidateDetail || !dialogState || activeAction !== null) {
      return
    }

    setFormError(''); dismissActionError()
    if (dialogState === 'merge') {
      if (
        !targetPlaceId ||
        ![candidateDetail.leftPlaceId, candidateDetail.rightPlaceId].includes(
          targetPlaceId
        )
      ) {
        setFormError('병합 후 유지할 장소를 선택해주세요.')
        return
      }
      if (!hasConfirmedMerge) {
        setFormError('병합 영향 범위를 확인해주세요.')
        return
      }

      if (await mergeCandidate(candidateDetail.candidateId, { targetPlaceId })) {
        completeAction()
      }
      return
    }

    if (!reviewNote.trim()) {
      setFormError('판정 사유를 입력해주세요.')
      return
    }

    const request = { reviewNote: reviewNote.trim() }
    const result =
      dialogState === 'confirm'
        ? await confirmCandidate(candidateDetail.candidateId, request)
        : await rejectCandidate(candidateDetail.candidateId, request)

    if (result) {
      completeAction()
    }
  }

  const leftPlace = candidateDetail
    ? placeDetails[candidateDetail.leftPlaceId]
    : undefined
  const rightPlace = candidateDetail
    ? placeDetails[candidateDetail.rightPlaceId]
    : undefined

  return (
    <AdminLayout identifier={adminIdentifier} profileLabel="관리자 계정"
      header={<>
        <AdminShell.TopTitleGroup>
            <AdminShell.TopTitle>중복 후보 검토</AdminShell.TopTitle>
          </AdminShell.TopTitleGroup>
          <AdminShell.TopActions>
            <AdminNotificationButton />
            <AdminShell.IconButton
              type="button"
              aria-label="후보 새로고침"
              disabled={isLoading || activeAction !== null}
              onClick={() => void fetchCandidates(status)}
            >
              <MaterialIcon aria-hidden="true">refresh</MaterialIcon>
            </AdminShell.IconButton>
          </AdminShell.TopActions>
      </>}
      overlays={<>
        {dialogState && candidateDetail ? (
        <ReviewWorkspace.ModalOverlay role="presentation" onMouseDown={closeDialog}>
          <ReviewWorkspace.Modal role="dialog" aria-modal="true" aria-labelledby="duplicate-review-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
            <ReviewWorkspace.ModalHeader>
              <ReviewWorkspace.ModalTitle id="duplicate-review-dialog-title">
                {dialogState === 'confirm' ? '중복 후보 확정' : dialogState === 'reject' ? '중복 후보 거절' : '확정 후보 병합'}
              </ReviewWorkspace.ModalTitle>
              <ReviewWorkspace.ModalCloseButton ref={dialogCloseButtonRef} type="button" aria-label="닫기" disabled={activeAction !== null} onClick={closeDialog}>
                <MaterialIcon aria-hidden="true">close</MaterialIcon>
              </ReviewWorkspace.ModalCloseButton>
            </ReviewWorkspace.ModalHeader>
            <ReviewWorkspace.ModalBody>
              {dialogState === 'merge' ? (
                <>
                  <ReviewWorkspace.ModalWarning>
                    병합 후 유지 장소 #{targetPlaceId}. 다른 장소의 연결 데이터가 이동하며 병합 이력이 생성됩니다.
                  </ReviewWorkspace.ModalWarning>
                  <Shell.OperatingCheckLabel>
                    <input type="checkbox" checked={hasConfirmedMerge} disabled={activeAction !== null} onChange={(event) => { setHasConfirmedMerge(event.target.checked); setFormError(''); dismissActionError() }} />
                    <span>두 장소의 기본 정보와 유지 대상을 확인했습니다.</span>
                  </Shell.OperatingCheckLabel>
                </>
              ) : (
                <Shell.OperatingFormField>
                  <span>판정 사유 *</span>
                  <Shell.OperatingTextArea value={reviewNote} maxLength={500} disabled={activeAction !== null} onChange={(event) => { setReviewNote(event.target.value); setFormError(''); dismissActionError() }} />
                  <small>{reviewNote.length}/500</small>
                </Shell.OperatingFormField>
              )}
              {formError || actionErrorMessage ? <FeedbackMessage tone="error" onDismiss={() => { setFormError(''); dismissActionError() }}>{formError || actionErrorMessage}</FeedbackMessage> : null}
            </ReviewWorkspace.ModalBody>
            <ReviewWorkspace.ModalFooter>
              <ReviewWorkspace.SecondaryButton type="button" disabled={activeAction !== null} onClick={closeDialog}>취소</ReviewWorkspace.SecondaryButton>
              <ReviewWorkspace.PrimaryButton type="button" disabled={activeAction !== null} onClick={() => void handleSubmitAction()}>
                {activeAction ? '처리 중' : dialogState === 'confirm' ? '중복 확정' : dialogState === 'reject' ? '중복 아님으로 처리' : '병합 실행'}
              </ReviewWorkspace.PrimaryButton>
            </ReviewWorkspace.ModalFooter>
          </ReviewWorkspace.Modal>
        </ReviewWorkspace.ModalOverlay>
      ) : null}
      </>}>

        <ReviewWorkspace.Content>
          <ReviewWorkspace.PageStack>
            <ReviewWorkspace.PageHeader>
              <div>
                <ReviewWorkspace.Eyebrow>장소 관리 &gt; 중복 후보 검토</ReviewWorkspace.Eyebrow>
                <ReviewWorkspace.PageTitle>중복 후보 검토</ReviewWorkspace.PageTitle>
                <ReviewWorkspace.PageDescription>
                  서버가 탐지한 두 장소를 비교해 중복 여부를 판정하고, 확정된 후보만
                  병합합니다.
                </ReviewWorkspace.PageDescription>
              </div>
              <ReviewWorkspace.HeaderActions>
                <ReviewWorkspace.HeaderButton type="button" onClick={() => navigate('/places/duplicates')}>
                  장소 병합·복구
                </ReviewWorkspace.HeaderButton>
                <ReviewWorkspace.HeaderButton type="button" onClick={() => navigate('/places')}>
                  장소 관리
                </ReviewWorkspace.HeaderButton>
              </ReviewWorkspace.HeaderActions>
            </ReviewWorkspace.PageHeader>

            {actionErrorMessage ? <FeedbackMessage tone="error" onDismiss={dismissActionError}>{actionErrorMessage}</FeedbackMessage> : null}
            {actionSuccessMessage ? <ReviewWorkspace.Notice $variant="success" role="status">{actionSuccessMessage}</ReviewWorkspace.Notice> : null}

            <AdminStatusFilter
              label="검토 상태"
              description="상태별 후보를 조회합니다."
              aria-label="중복 후보 상태"
              value={status}
              disabled={isLoading || activeAction !== null}
              onChange={(event) =>
                handleStatusChange(
                  event.target.value as AdminPlaceDuplicateCandidateStatus
                )
              }
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </AdminStatusFilter>

            {errorMessage ? <ReviewWorkspace.Notice $variant="error" role="alert">{errorMessage}</ReviewWorkspace.Notice> : null}
            {isLoading && candidates.length === 0 ? (
              <ReviewWorkspace.EmptyStateCard><strong>중복 후보를 불러오는 중입니다.</strong></ReviewWorkspace.EmptyStateCard>
            ) : !errorMessage && candidates.length === 0 ? (
              <ReviewWorkspace.EmptyStateCard>
                <MaterialIcon aria-hidden="true">task_alt</MaterialIcon>
                <strong>{getStatusLabel(status)} 후보가 없습니다.</strong>
              </ReviewWorkspace.EmptyStateCard>
            ) : (
              <ReviewWorkspace.Workspace>
                <ReviewWorkspace.Panel>
                  <ReviewWorkspace.PanelHeader>
                    <div>
                      <ReviewWorkspace.PanelTitle>{getStatusLabel(status)} 후보</ReviewWorkspace.PanelTitle>
                      <ReviewWorkspace.PanelDescription>후보를 선택해 두 장소를 비교합니다.</ReviewWorkspace.PanelDescription>
                    </div>
                    <ReviewWorkspace.PanelCount>{totalCount.toLocaleString()}건</ReviewWorkspace.PanelCount>
                  </ReviewWorkspace.PanelHeader>
                  <ReviewWorkspace.ScrollArea>
                    <S.GroupList>
                      {candidates.map((candidate) => (
                        <S.GroupButton
                          key={candidate.candidateId}
                          type="button"
                          $selected={selectedCandidateId === candidate.candidateId}
                          aria-pressed={selectedCandidateId === candidate.candidateId}
                          disabled={isLoading || activeAction !== null}
                          onClick={() => handleSelectCandidate(candidate.candidateId)}
                        >
                          <S.GroupTopLine>
                            <S.GroupLabel>후보 #{candidate.candidateId}</S.GroupLabel>
                            <S.GroupCount>{getConfidenceLabel(candidate.confidenceScore)}</S.GroupCount>
                          </S.GroupTopLine>
                          <S.GroupReasons>
                            장소 #{candidate.leftPlaceId} ↔ #{candidate.rightPlaceId} · {candidate.matchReason}
                          </S.GroupReasons>
                        </S.GroupButton>
                      ))}
                    </S.GroupList>
                  </ReviewWorkspace.ScrollArea>
                  {pageInfo.totalPages > 1 ? (
                    <AdminPagination
                      page={pageInfo.page}
                      totalPages={pageInfo.totalPages}
                      hasNext={pageInfo.hasNext}
                      disabled={isLoading || activeAction !== null}
                      onPageChange={handlePageChange}
                      ariaLabel="중복 후보 목록 페이지"
                    />
                  ) : null}
                </ReviewWorkspace.Panel>

                <ReviewWorkspace.Panel>
                  <ReviewWorkspace.PanelHeader>
                    <div>
                      <ReviewWorkspace.PanelTitle>후보 비교 및 판정</ReviewWorkspace.PanelTitle>
                      <ReviewWorkspace.PanelDescription>장소 상세와 탐지 근거를 확인합니다.</ReviewWorkspace.PanelDescription>
                    </div>
                  </ReviewWorkspace.PanelHeader>
                  <ReviewWorkspace.CompareBody>
                    {!selectedCandidateId ? (
                      <ReviewWorkspace.EmptyState><strong>검토할 후보를 선택해주세요.</strong></ReviewWorkspace.EmptyState>
                    ) : isDetailLoading || isPlacesLoading ? (
                      <ReviewWorkspace.EmptyState><strong>후보 장소를 불러오는 중입니다.</strong></ReviewWorkspace.EmptyState>
                    ) : detailErrorMessage || placesErrorMessage ? (
                      <ReviewWorkspace.EmptyState>
                        <strong>{detailErrorMessage || placesErrorMessage}</strong>
                        <ReviewWorkspace.SecondaryButton type="button" onClick={() => void fetchCandidateDetail(selectedCandidateId)}>
                          다시 시도
                        </ReviewWorkspace.SecondaryButton>
                      </ReviewWorkspace.EmptyState>
                    ) : candidateDetail && leftPlace && rightPlace ? (
                      <>
                        <ReviewWorkspace.DetailNotice>
                          <MaterialIcon aria-hidden="true">info</MaterialIcon>
                          <div>
                            <strong>{candidateDetail.matchReason}</strong>
                            신뢰도 {getConfidenceLabel(candidateDetail.confidenceScore)} · 거리 {candidateDetail.distanceMeters.toLocaleString()}m · 탐지 {formatDate(candidateDetail.detectedAt)}
                          </div>
                        </ReviewWorkspace.DetailNotice>
                        <S.ComparisonGrid>
                          <PlaceDetailCard place={leftPlace} label="왼쪽 장소" selected={targetPlaceId === leftPlace.id} onSelect={() => setTargetPlaceId(leftPlace.id)} />
                          <PlaceDetailCard place={rightPlace} label="오른쪽 장소" selected={targetPlaceId === rightPlace.id} onSelect={() => setTargetPlaceId(rightPlace.id)} />
                        </S.ComparisonGrid>
                        {candidateDetail.reviewNote ? (
                          <ReviewWorkspace.Notice $variant="success" role="status">판정 메모: {candidateDetail.reviewNote}</ReviewWorkspace.Notice>
                        ) : null}
                        <S.ActionBar>
                          <S.ActionHint>
                            현재 상태: {getStatusLabel(candidateDetail.status)}
                          </S.ActionHint>
                          <ReviewWorkspace.HeaderActions>
                            {candidateDetail.status === 'PENDING' ? (
                              <>
                                <ReviewWorkspace.SecondaryButton type="button" disabled={activeAction !== null} onClick={() => openDialog('reject')}>중복 아님</ReviewWorkspace.SecondaryButton>
                                <ReviewWorkspace.PrimaryButton type="button" disabled={activeAction !== null} onClick={() => openDialog('confirm')}>중복 확정</ReviewWorkspace.PrimaryButton>
                              </>
                            ) : candidateDetail.status === 'CONFIRMED' ? (
                              <ReviewWorkspace.PrimaryButton type="button" disabled={activeAction !== null} onClick={() => openDialog('merge')}>
                                <MaterialIcon aria-hidden="true">merge_type</MaterialIcon>
                                병합 검토
                              </ReviewWorkspace.PrimaryButton>
                            ) : null}
                          </ReviewWorkspace.HeaderActions>
                        </S.ActionBar>
                      </>
                    ) : null}
                  </ReviewWorkspace.CompareBody>
                </ReviewWorkspace.Panel>
              </ReviewWorkspace.Workspace>
            )}
          </ReviewWorkspace.PageStack>
        </ReviewWorkspace.Content>
      </AdminLayout>
  )
}

export default PlaceDuplicateCandidatePage
