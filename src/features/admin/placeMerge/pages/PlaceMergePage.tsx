import { AdminLayout } from '../../../../app/layouts/AdminLayout'
import { MaterialIcon } from '../../../../shared/ui/MaterialIcon'
import { FeedbackMessage } from '../../../../components/common/FeedbackMessage'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AdminNotificationButton } from '../../../../components/adminNotification/AdminNotificationButton'
import { AdminPagination } from '../../../../components/common/AdminPagination'
import { useAdminPlaceMerge } from '../hooks/useAdminPlaceMerge'
import { useAuth } from '../../../../hooks/useAuth'
import type {
  AdminPlaceDuplicateCandidateItem,
  AdminPlaceDuplicateGroupItem,
  AdminPlaceMergeHistoryItem,
} from '../types/adminPlaceMerge.types'
import * as Shell from '../../../../app/layouts/AdminShell.styles'
import * as S from './PlaceMergePage.styles'
import * as ReviewWorkspace from '../../../../shared/ui/admin/AdminReviewWorkspace.styles'

type ConfirmationState =
  | { type: 'merge' }
  | { type: 'restore'; history: AdminPlaceMergeHistoryItem }
  | null

function formatDate(value?: string | null) {
  if (!value) {
    return '정보 없음'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function formatNumber(value: number | undefined | null) {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString()
    : '확인 중'
}

function formatDistance(value: number) {
  if (!Number.isFinite(value)) {
    return '거리 정보 없음'
  }

  return value < 1000
    ? `${Math.round(value).toLocaleString()}m`
    : `${(value / 1000).toFixed(2)}km`
}

function getPlaceName(name: string, address: string) {
  const normalizedName = name.trim()

  return normalizedName && normalizedName !== address.trim()
    ? normalizedName
    : '이름 없는 장소'
}

function getGroupLabel(group: AdminPlaceDuplicateGroupItem) {
  return `중복 후보 #${group.representativePlaceId}`
}

function getRegistrantLabel(registrant: string, userId: number) {
  return registrant.trim() || `ID ${userId}`
}

function PlaceComparisonCard({
  place,
  variant,
}: {
  place: {
    id: number
    name: string
    address: string
    latitude: number
    longitude: number
    userId: number
    registrant: string
    photoCount: number
  }
  variant: 'target' | 'source'
}) {
  return (
    <S.PlaceCard $variant={variant}>
      <S.PlaceCardHeader>
        <div>
          <S.PlaceCardLabel>
            {variant === 'target' ? '유지할 장소' : '병합될 장소'}
          </S.PlaceCardLabel>
          <ReviewWorkspace.PlaceCardTitle title={place.name}>
            {getPlaceName(place.name, place.address)}
          </ReviewWorkspace.PlaceCardTitle>
        </div>
        <S.StatusTag $variant={variant}>
          {variant === 'target' ? '대표' : '후보'}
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
          <dd>{getRegistrantLabel(place.registrant, place.userId)}</dd>
        </ReviewWorkspace.MetaRow>
        <ReviewWorkspace.MetaRow>
          <dt>사진 수</dt>
          <dd>{formatNumber(place.photoCount)}장</dd>
        </ReviewWorkspace.MetaRow>
        <ReviewWorkspace.MetaRow>
          <dt>좌표</dt>
          <dd>{`${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}`}</dd>
        </ReviewWorkspace.MetaRow>
      </S.MetaList>
    </S.PlaceCard>
  )
}

function PlaceMergePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selectedGroup, setSelectedGroup] =
    useState<AdminPlaceDuplicateGroupItem | null>(null)
  const [selectedSourceId, setSelectedSourceId] = useState<number | null>(null)
  const [confirmation, setConfirmation] = useState<ConfirmationState>(null)
  const {
    duplicateGroups,
    duplicateTotalCount,
    duplicatePageInfo,
    duplicateDetail,
    mergeHistories,
    isGroupsLoading,
    isDetailLoading,
    isHistoriesLoading,
    activeAction,
    errorMessage,
    detailErrorMessage,
    historyErrorMessage,
    actionErrorMessage,
    dismissActionError,
    actionSuccessMessage,
    fetchDuplicateGroups,
    fetchDuplicateDetail,
    clearDuplicateDetail,
    fetchMergeHistories,
    mergePlaces,
    restoreMerge,
  } = useAdminPlaceMerge()

  const adminIdentifier =
    user?.username || (typeof user?.id === 'number' ? `ID ${user.id}` : '관리자 계정')
  const activeGroup = useMemo(
    () =>
      duplicateGroups.find(
        (group) =>
          group.representativePlaceId === selectedGroup?.representativePlaceId
      ) ?? null,
    [duplicateGroups, selectedGroup]
  )
  const targetPlace = useMemo(
    () =>
      duplicateDetail
        ? {
            id: duplicateDetail.id,
            name: duplicateDetail.name,
            address: duplicateDetail.address,
            latitude: duplicateDetail.latitude,
            longitude: duplicateDetail.longitude,
            userId: duplicateDetail.userId,
            registrant: duplicateDetail.registrant,
            photoCount: duplicateDetail.photoCount,
          }
        : null,
    [duplicateDetail]
  )
  const selectedSource = useMemo<AdminPlaceDuplicateCandidateItem | null>(
    () =>
      duplicateDetail?.candidates.find(
        (candidate) => candidate.id === selectedSourceId
      ) ?? null,
    [duplicateDetail, selectedSourceId]
  )
  const canMerge = Boolean(
    targetPlace &&
      selectedSource &&
      selectedSource.id !== targetPlace.id
  )

  const handleSelectGroup = useCallback(
    (group: AdminPlaceDuplicateGroupItem) => {
      setSelectedGroup(group)
      setSelectedSourceId(null)
      clearDuplicateDetail()
    },
    [clearDuplicateDetail]
  )

  useEffect(() => {
    if (!activeGroup || duplicateDetail?.id === activeGroup.representativePlaceId) {
      return
    }

    void fetchDuplicateDetail(activeGroup.representativePlaceId)
  }, [activeGroup, duplicateDetail?.id, fetchDuplicateDetail])

  useEffect(() => {
    function closeConfirmationOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && activeAction === null) {
        setConfirmation(null)
      }
    }

    if (!confirmation) {
      return
    }

    window.addEventListener('keydown', closeConfirmationOnEscape)

    return () => {
      window.removeEventListener('keydown', closeConfirmationOnEscape)
    }
  }, [activeAction, confirmation])

  const handleConfirmMerge = () => {
    if (!canMerge || !targetPlace || !selectedSource) {
      return
    }

    void mergePlaces({
      sourcePlaceId: selectedSource.id,
      targetPlaceId: targetPlace.id,
    }).then((data) => {
      if (!data) {
        return
      }

      setConfirmation(null)
      navigate('/places', { replace: true })
    })
  }

  const handleConfirmRestore = () => {
    if (confirmation?.type !== 'restore') {
      return
    }

    void restoreMerge(confirmation.history.historyId).then((data) => {
      if (data) {
        setConfirmation(null)
        navigate('/places', { replace: true })
      }
    })
  }

  const handleRefresh = () => {
    void Promise.all([fetchDuplicateGroups(), fetchMergeHistories()])
  }

  const handlePageChange = (page: number) => {
    setSelectedGroup(null)
    setSelectedSourceId(null)
    setConfirmation(null)
    clearDuplicateDetail()
    void fetchDuplicateGroups(page)
  }

  const handleSelectSource = (candidateId: number) => {
    setSelectedSourceId(candidateId)
  }

  const shouldShowHistoryPanel =
    isHistoriesLoading || Boolean(historyErrorMessage) || mergeHistories.length > 0
  const hasDuplicateGroups = duplicateGroups.length > 0

  return (
    <AdminLayout identifier={adminIdentifier} profileLabel="관리자 계정"
      header={<>
        <Shell.TopTitleGroup>
            <Shell.TopTitle>장소 병합·복구</Shell.TopTitle>
          </Shell.TopTitleGroup>
          <Shell.TopActions>
            <AdminNotificationButton />
            <Shell.IconButton
              type="button"
              aria-label="탐지 결과 새로고침"
              title="탐지 결과 새로고침"
              disabled={isGroupsLoading || isHistoriesLoading || activeAction !== null}
              onClick={handleRefresh}
            >
              <MaterialIcon aria-hidden="true">refresh</MaterialIcon>
            </Shell.IconButton>
          </Shell.TopActions>
      </>}
      overlays={<>
        {confirmation ? (
        <ReviewWorkspace.ModalOverlay
          role="presentation"
          onMouseDown={() => {
            if (activeAction === null) {
              setConfirmation(null)
            }
          }}
        >
          <ReviewWorkspace.Modal
            role="dialog"
            aria-modal="true"
            aria-labelledby="place-merge-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ReviewWorkspace.ModalHeader>
              <ReviewWorkspace.ModalTitle id="place-merge-confirm-title">
                {confirmation.type === 'merge' ? '장소 병합 확인' : '병합 복구 확인'}
              </ReviewWorkspace.ModalTitle>
              <ReviewWorkspace.ModalCloseButton
                type="button"
                aria-label="닫기"
                disabled={activeAction !== null}
                onClick={() => setConfirmation(null)}
              >
                <MaterialIcon aria-hidden="true">close</MaterialIcon>
              </ReviewWorkspace.ModalCloseButton>
            </ReviewWorkspace.ModalHeader>
            <ReviewWorkspace.ModalBody>
              {confirmation.type === 'merge' && targetPlace && selectedSource ? (
                <>
                  <ReviewWorkspace.ModalWarning>
                    <MaterialIcon aria-hidden="true">warning</MaterialIcon>
                    <span>
                      병합 후 후보 장소는 대표 장소로 통합됩니다. 실제 영향 범위는 서버 병합 결과와 이력에서 최종 확인해주세요.
                    </span>
                  </ReviewWorkspace.ModalWarning>
                  <S.ModalSummary>
                    <ReviewWorkspace.ModalSummaryItem>
                      <dt>유지할 장소</dt>
                      <dd title={targetPlace.name}>
                        #{targetPlace.id} · {getPlaceName(targetPlace.name, targetPlace.address)}
                      </dd>
                    </ReviewWorkspace.ModalSummaryItem>
                    <ReviewWorkspace.ModalSummaryItem>
                      <dt>병합될 장소</dt>
                      <dd title={selectedSource.name}>
                        #{selectedSource.id} · {getPlaceName(selectedSource.name, selectedSource.address)}
                      </dd>
                    </ReviewWorkspace.ModalSummaryItem>
                  </S.ModalSummary>
                </>
              ) : confirmation.type === 'restore' ? (
                <ReviewWorkspace.ModalWarning>
                  <MaterialIcon aria-hidden="true">restore</MaterialIcon>
                  <span>
                    병합 이력 #{confirmation.history.historyId}를 복구합니다. 복구 후에는 중복 장소 목록과 장소 관리 화면에서 결과를 확인해야 합니다.
                  </span>
                </ReviewWorkspace.ModalWarning>
              ) : null}
            </ReviewWorkspace.ModalBody>
            <ReviewWorkspace.ModalFooter>
              <ReviewWorkspace.SecondaryButton
                type="button"
                disabled={activeAction !== null}
                onClick={() => setConfirmation(null)}
              >
                취소
              </ReviewWorkspace.SecondaryButton>
              <ReviewWorkspace.PrimaryButton
                type="button"
                disabled={activeAction !== null}
                onClick={
                  confirmation.type === 'merge'
                    ? handleConfirmMerge
                    : handleConfirmRestore
                }
              >
                <MaterialIcon aria-hidden="true">
                  {confirmation.type === 'merge' ? 'merge_type' : 'restore'}
                </MaterialIcon>
                {activeAction !== null
                  ? '처리 중'
                  : confirmation.type === 'merge'
                    ? '병합 실행'
                    : '복구 실행'}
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
                <ReviewWorkspace.Eyebrow>장소 관리 &gt; 장소 병합·복구</ReviewWorkspace.Eyebrow>
                <ReviewWorkspace.PageTitle>장소 병합·복구</ReviewWorkspace.PageTitle>
                <ReviewWorkspace.PageDescription>
                  중복 장소를 비교해 병합하고, 병합 이력을 확인하거나 복구합니다.
                </ReviewWorkspace.PageDescription>
              </div>
              <ReviewWorkspace.HeaderActions>
                <ReviewWorkspace.HeaderButton type="button" onClick={() => navigate('/places')}>
                  <MaterialIcon aria-hidden="true">arrow_back</MaterialIcon>
                  장소 관리
                </ReviewWorkspace.HeaderButton>
              </ReviewWorkspace.HeaderActions>
            </ReviewWorkspace.PageHeader>

            {errorMessage ? <ReviewWorkspace.Notice $variant="error" role="alert">{errorMessage}</ReviewWorkspace.Notice> : null}
            {actionErrorMessage ? (
              <FeedbackMessage tone="error" onDismiss={dismissActionError}>{actionErrorMessage}</FeedbackMessage>
            ) : null}
            {actionSuccessMessage ? (
              <ReviewWorkspace.Notice $variant="success" role="status">{actionSuccessMessage}</ReviewWorkspace.Notice>
            ) : null}

            {isGroupsLoading && duplicateGroups.length === 0 ? (
              <ReviewWorkspace.EmptyStateCard>
                <MaterialIcon aria-hidden="true">progress_activity</MaterialIcon>
                <strong>중복 후보를 확인하는 중입니다.</strong>
              </ReviewWorkspace.EmptyStateCard>
            ) : errorMessage && !hasDuplicateGroups ? (
              <ReviewWorkspace.EmptyStateCard>
                <MaterialIcon aria-hidden="true">error_outline</MaterialIcon>
                <strong>중복 후보를 불러오지 못했습니다.</strong>
                <ReviewWorkspace.SecondaryButton
                  type="button"
                  onClick={() => void fetchDuplicateGroups()}
                >
                  다시 시도
                </ReviewWorkspace.SecondaryButton>
              </ReviewWorkspace.EmptyStateCard>
            ) : !hasDuplicateGroups ? (
              <ReviewWorkspace.EmptyStateCard>
                <MaterialIcon aria-hidden="true">task_alt</MaterialIcon>
                <strong>중복 장소 후보가 없습니다.</strong>
                <p>현재 탐지된 중복 장소가 없습니다. 새로 등록된 장소가 있다면 다시 확인해보세요.</p>
                <S.EmptyStateActions>
                  <ReviewWorkspace.PrimaryButton type="button" onClick={handleRefresh}>
                    <MaterialIcon aria-hidden="true">refresh</MaterialIcon>
                    탐지 결과 새로고침
                  </ReviewWorkspace.PrimaryButton>
                </S.EmptyStateActions>
              </ReviewWorkspace.EmptyStateCard>
            ) : (
              <ReviewWorkspace.Workspace>
                <ReviewWorkspace.Panel>
                  <ReviewWorkspace.PanelHeader>
                    <div>
                      <ReviewWorkspace.PanelTitle>중복 후보</ReviewWorkspace.PanelTitle>
                      <ReviewWorkspace.PanelDescription>
                        중복 가능성이 높은 장소 묶음을 확인합니다.
                      </ReviewWorkspace.PanelDescription>
                    </div>
                    <ReviewWorkspace.PanelCount>{duplicateTotalCount.toLocaleString()}개</ReviewWorkspace.PanelCount>
                  </ReviewWorkspace.PanelHeader>
                  <ReviewWorkspace.ScrollArea>
                    <S.GroupList>
                      {duplicateGroups.map((group) => (
                        <S.GroupButton
                          key={group.representativePlaceId}
                          type="button"
                          $selected={
                            activeGroup?.representativePlaceId ===
                            group.representativePlaceId
                          }
                          aria-pressed={
                            activeGroup?.representativePlaceId ===
                            group.representativePlaceId
                          }
                          onClick={() => handleSelectGroup(group)}
                          disabled={isGroupsLoading || activeAction !== null}
                        >
                          <S.GroupTopLine>
                            <S.GroupLabel>{getGroupLabel(group)}</S.GroupLabel>
                            <S.GroupCount>
                              후보{' '}
                              {group.duplicatePlaceIds.filter(
                                (placeId) => placeId !== group.representativePlaceId
                              ).length}
                              개
                            </S.GroupCount>
                          </S.GroupTopLine>
                          <S.GroupReasons>
                            {group.reasons.length > 0
                              ? group.reasons.join(' · ')
                              : '중복 판단 사유 정보 없음'}
                          </S.GroupReasons>
                        </S.GroupButton>
                      ))}
                    </S.GroupList>
                  </ReviewWorkspace.ScrollArea>
                  {duplicatePageInfo.totalPages > 1 ? (
                    <AdminPagination
                      page={duplicatePageInfo.page}
                      totalPages={duplicatePageInfo.totalPages}
                      hasNext={duplicatePageInfo.hasNext}
                      disabled={isGroupsLoading || activeAction !== null}
                      onPageChange={handlePageChange}
                      ariaLabel="중복 장소 목록 페이지"
                    />
                  ) : null}
                </ReviewWorkspace.Panel>

                {activeGroup ? (
                  <ReviewWorkspace.Panel>
                <ReviewWorkspace.PanelHeader>
                  <div>
                    <ReviewWorkspace.PanelTitle>장소 비교 및 병합</ReviewWorkspace.PanelTitle>
                    <ReviewWorkspace.PanelDescription>
                      유지할 장소와 병합할 장소를 비교합니다.
                    </ReviewWorkspace.PanelDescription>
                  </div>
                </ReviewWorkspace.PanelHeader>
                <ReviewWorkspace.CompareBody>
                  {!activeGroup ? (
                    <ReviewWorkspace.EmptyState>
                      <MaterialIcon aria-hidden="true">compare_arrows</MaterialIcon>
                      <strong>중복 장소를 선택해주세요.</strong>
                      <p>왼쪽 목록에서 비교할 중복 장소 그룹을 선택하면 상세 정보가 표시됩니다.</p>
                    </ReviewWorkspace.EmptyState>
                  ) : isDetailLoading ? (
                    <ReviewWorkspace.EmptyState>
                      <MaterialIcon aria-hidden="true">progress_activity</MaterialIcon>
                      <strong>후보 장소를 불러오는 중입니다.</strong>
                    </ReviewWorkspace.EmptyState>
                  ) : detailErrorMessage ? (
                    <ReviewWorkspace.EmptyState>
                      <strong>{detailErrorMessage}</strong>
                      <ReviewWorkspace.SecondaryButton
                        type="button"
                        onClick={() => void fetchDuplicateDetail(activeGroup.representativePlaceId)}
                      >
                        다시 시도
                      </ReviewWorkspace.SecondaryButton>
                    </ReviewWorkspace.EmptyState>
                  ) : duplicateDetail && targetPlace ? (
                    <>
                      <ReviewWorkspace.DetailNotice>
                        <MaterialIcon aria-hidden="true">info</MaterialIcon>
                        <div>
                          <strong>병합 대상 확인</strong>
                          병합 후 원본 장소의 연결 데이터가 대표 장소로 이동됩니다. 서버가 반환하는 병합 결과와 이력으로 처리 결과를 확인하세요.
                        </div>
                      </ReviewWorkspace.DetailNotice>

                      <S.ComparisonGrid>
                        <PlaceComparisonCard
                          place={targetPlace}
                          variant="target"
                        />
                        {selectedSource ? (
                          <PlaceComparisonCard
                            place={selectedSource}
                            variant="source"
                          />
                        ) : (
                          <S.PlaceCard $variant="source">
                            <ReviewWorkspace.EmptyState>
                              <strong>병합할 후보를 선택해주세요.</strong>
                              <p>아래 후보 목록에서 원본 장소를 선택하세요.</p>
                            </ReviewWorkspace.EmptyState>
                          </S.PlaceCard>
                        )}
                      </S.ComparisonGrid>


                      <S.CandidateSection>
                        <S.SectionTitle>
                          병합 후보 {duplicateDetail.candidates.length}개
                        </S.SectionTitle>
                        {duplicateDetail.candidates.length === 0 ? (
                          <ReviewWorkspace.EmptyState>
                            <strong>병합 가능한 후보가 없습니다.</strong>
                          </ReviewWorkspace.EmptyState>
                        ) : (
                          <S.CandidateList>
                            {duplicateDetail.candidates.map((candidate) => (
                              <S.CandidateButton
                                key={candidate.id}
                                type="button"
                                $selected={candidate.id === selectedSourceId}
                                aria-pressed={candidate.id === selectedSourceId}
                                onClick={() => handleSelectSource(candidate.id)}
                              >
                                <span>
                                  <S.CandidateName>
                                    #{candidate.id} · {getPlaceName(candidate.name, candidate.address)}
                                  </S.CandidateName>
                                  <S.CandidateMeta>
                                    {candidate.reason || '중복 판단 사유 정보 없음'} · 사진{' '}
                                    {formatNumber(candidate.photoCount)}장
                                  </S.CandidateMeta>
                                </span>
                                <S.CandidateDistance>
                                  {formatDistance(candidate.distanceMeters)}
                                </S.CandidateDistance>
                              </S.CandidateButton>
                            ))}
                          </S.CandidateList>
                        )}
                      </S.CandidateSection>

                      <S.ActionBar>
                        <S.ActionHint>
                          {selectedSource
                            ? `장소 #${selectedSource.id}을(를) 장소 #${targetPlace.id}에 병합합니다.`
                            : '병합할 후보 장소를 선택하면 병합 버튼이 활성화됩니다.'}
                        </S.ActionHint>
                        <ReviewWorkspace.PrimaryButton
                          type="button"
                          disabled={!canMerge || activeAction !== null}
                          onClick={() => setConfirmation({ type: 'merge' })}
                        >
                          <MaterialIcon aria-hidden="true">merge_type</MaterialIcon>
                          {activeAction === 'merge' ? '병합 중' : '병합 검토'}
                        </ReviewWorkspace.PrimaryButton>
                      </S.ActionBar>
                    </>
                  ) : null}
                </ReviewWorkspace.CompareBody>
                  </ReviewWorkspace.Panel>
                ) : (
                  <S.SelectionPrompt>
                    <MaterialIcon aria-hidden="true">compare_arrows</MaterialIcon>
                    <strong>비교할 중복 후보를 선택해주세요.</strong>
                    <p>왼쪽 목록에서 후보를 선택하면 장소 정보와 병합 대상을 확인할 수 있습니다.</p>
                  </S.SelectionPrompt>
                )}
              </ReviewWorkspace.Workspace>
            )}

            {shouldShowHistoryPanel ? <S.HistoryPanel>
              <ReviewWorkspace.PanelHeader>
                <div>
                  <ReviewWorkspace.PanelTitle>병합 이력</ReviewWorkspace.PanelTitle>
                  <ReviewWorkspace.PanelDescription>
                    병합된 장소와 복구 처리 여부를 확인합니다.
                  </ReviewWorkspace.PanelDescription>
                </div>
                <ReviewWorkspace.PanelCount>{mergeHistories.length.toLocaleString()}건</ReviewWorkspace.PanelCount>
              </ReviewWorkspace.PanelHeader>
              {isHistoriesLoading && mergeHistories.length === 0 ? (
                <ReviewWorkspace.EmptyState>
                  <MaterialIcon aria-hidden="true">progress_activity</MaterialIcon>
                  <strong>병합 이력을 불러오는 중입니다.</strong>
                </ReviewWorkspace.EmptyState>
              ) : historyErrorMessage ? (
                <ReviewWorkspace.EmptyState>
                  <strong>{historyErrorMessage}</strong>
                  <ReviewWorkspace.SecondaryButton type="button" onClick={() => void fetchMergeHistories()}>
                    다시 시도
                  </ReviewWorkspace.SecondaryButton>
                </ReviewWorkspace.EmptyState>
              ) : mergeHistories.length === 0 ? (
                <ReviewWorkspace.EmptyState>
                  <MaterialIcon aria-hidden="true">history</MaterialIcon>
                  <strong>병합 이력이 없습니다.</strong>
                </ReviewWorkspace.EmptyState>
              ) : (
                <S.HistoryList>
                  {mergeHistories.map((history) => (
                    <S.HistoryItem key={history.historyId}>
                      <div>
                        <S.HistoryTitle>
                          장소 #{history.sourcePlaceId} → 장소 #{history.targetPlaceId}
                        </S.HistoryTitle>
                        <S.HistoryMeta>
                          이력 #{history.historyId} · 관리자 ID {history.adminUserId} · 병합{' '}
                          {formatDate(history.mergedAt)}
                          {history.restoredAt
                            ? ` · 복구 ${formatDate(history.restoredAt)}`
                            : ''}
                        </S.HistoryMeta>
                      </div>
                      <S.HistoryActions>
                        <S.StatusTag $variant={history.restored ? 'target' : 'warning'}>
                          {history.restored ? '복구됨' : '병합됨'}
                        </S.StatusTag>
                        <ReviewWorkspace.SecondaryButton
                          type="button"
                          disabled={
                            history.restored || activeAction !== null
                          }
                          onClick={() => setConfirmation({ type: 'restore', history })}
                        >
                          <MaterialIcon aria-hidden="true">restore</MaterialIcon>
                          {activeAction === 'restore' ? '복구 중' : '복구'}
                        </ReviewWorkspace.SecondaryButton>
                      </S.HistoryActions>
                    </S.HistoryItem>
                  ))}
                </S.HistoryList>
              )}
            </S.HistoryPanel> : null}
          </ReviewWorkspace.PageStack>
        </ReviewWorkspace.Content>
      </AdminLayout>
  )
}

export default PlaceMergePage
