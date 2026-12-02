import { MaterialIcon } from '../../../../shared/ui/MaterialIcon'
import { FeedbackMessage } from '../../../../components/common/FeedbackMessage'
import { useState } from 'react'
import { useUnsavedChanges } from '../../../../hooks/useUnsavedChanges'
import { AdminDateTimePicker } from '../../../../components/common/AdminDateTimePicker'
import { AdminPagination } from '../../../../components/common/AdminPagination'
import type { useAdminPlaceVerification } from '../hooks/useAdminPlaceVerification'
import type { PlaceInformationReverificationRequest } from '../types/adminPlaceVerification.types'
import * as Shared from '../../../../shared/ui/admin/AdminReviewWorkspace.styles'
import * as S from '../../../../shared/ui/admin/AdminReviewControls.styles'
import {
  REVERIFICATION_STATUS_LABELS,
  formatVerificationDate,
  getStatusTone,
} from '../model/placeVerificationLabels'

type VerificationHook = ReturnType<typeof useAdminPlaceVerification>
type RequestAction = 'cancel-reverification' | 'complete-reverification' | 'remind-reverification'
type Dialog = { type: 'create' } | { type: 'action'; action: RequestAction; request: PlaceInformationReverificationRequest } | null

const ACTION_LABELS: Record<RequestAction, string> = {
  'cancel-reverification': '요청 취소',
  'complete-reverification': '검토 완료',
  'remind-reverification': '알림 재전송',
}

export function PlaceInformationReverificationPanel({
  verificationHook,
  loadedPlaceId,
  hasSelectedPlace = false,
}: {
  verificationHook: VerificationHook
  loadedPlaceId: number | null
  hasSelectedPlace?: boolean
}) {
  const {
    reverificationRequests,
    reverificationPage,
    reverificationTotalPages,
    reverificationHasNext,
    isReverificationLoading,
    activeAction,
    reverificationErrorMessage,
    actionErrorMessage,
    dismissActionError,
    actionSuccessMessage,
    fetchReverificationRequests,
    createReverification,
    runReverificationAction,
  } = verificationHook
  const [dialog, setDialog] = useState<Dialog>(null)
  const [reason, setReason] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [formError, setFormError] = useState('')
  const guard = useUnsavedChanges(dialog?.type === 'create' && (reason !== '' || dueAt !== ''), Boolean(dialog) && activeAction !== null)
  const closeDialog = () => guard.request(() => setDialog(null))

  const openCreate = () => {
    setReason('')
    setDueAt('')
    setFormError(''); dismissActionError()
    setDialog({ type: 'create' })
  }

  const submitCreate = async () => {
    if (!loadedPlaceId || activeAction) return
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setFormError('재확인 요청 사유를 입력해주세요.')
      return
    }
    if (!dueAt || Number.isNaN(new Date(dueAt).getTime()) || new Date(dueAt).getTime() <= Date.now()) {
      setFormError('현재보다 이후인 응답 기한을 선택해주세요.')
      return
    }
    const result = await createReverification(loadedPlaceId, {
      reason: trimmedReason,
      dueAt,
    })
    if (result) { guard.markClean(); setDialog(null) }
  }

  const submitAction = async () => {
    if (!loadedPlaceId || dialog?.type !== 'action' || activeAction) return
    const result = await runReverificationAction(
      dialog.action,
      loadedPlaceId,
      dialog.request.requestId
    )
    if (result) { guard.markClean(); setDialog(null) }
  }

  return (
    <>
      {actionErrorMessage ? <FeedbackMessage tone="error" onDismiss={dismissActionError}>{actionErrorMessage}</FeedbackMessage> : null}
      {actionSuccessMessage ? <Shared.Notice $variant="success" role="status">{actionSuccessMessage}</Shared.Notice> : null}
      {!loadedPlaceId ? (
        <Shared.EmptyStateCard>
          <MaterialIcon aria-hidden="true">sync_problem</MaterialIcon>
          <strong>{hasSelectedPlace ? '선택한 장소의 정보를 조회해주세요.' : '확인할 장소를 선택해주세요.'}</strong>
          <p>상점주에게 요청한 정보 재확인 상태를 추적할 수 있습니다.</p>
        </Shared.EmptyStateCard>
      ) : (
        <Shared.Panel>
          <Shared.PanelHeader>
            <div>
              <Shared.PanelTitle>장소 #{loadedPlaceId} 재확인 요청</Shared.PanelTitle>
              <Shared.PanelDescription>상점주 응답 기한과 후속 조치를 관리합니다.</Shared.PanelDescription>
            </div>
            <Shared.HeaderActions>
              <Shared.SecondaryButton type="button" disabled={isReverificationLoading || activeAction !== null} onClick={() => void fetchReverificationRequests(loadedPlaceId, reverificationPage)}>새로고침</Shared.SecondaryButton>
              <Shared.PrimaryButton type="button" disabled={activeAction !== null} onClick={openCreate}>재확인 요청</Shared.PrimaryButton>
            </Shared.HeaderActions>
          </Shared.PanelHeader>
          <Shared.CompareBody>
            {reverificationErrorMessage ? <Shared.Notice $variant="error" role="alert">{reverificationErrorMessage}<Shared.SecondaryButton type="button" disabled={isReverificationLoading || activeAction !== null} onClick={() => void fetchReverificationRequests(loadedPlaceId, reverificationPage)}>다시 시도</Shared.SecondaryButton></Shared.Notice> : isReverificationLoading ? (
              <Shared.EmptyState><strong>재확인 요청을 불러오는 중입니다.</strong></Shared.EmptyState>
            ) : reverificationRequests.length === 0 ? (
              <Shared.EmptyState><strong>재확인 요청이 없습니다.</strong><p>정보 갱신이 필요하면 상점주에게 새 요청을 보내주세요.</p></Shared.EmptyState>
            ) : (
              <S.CardList>
                {reverificationRequests.map((request) => (
                  <S.RecordCard key={request.requestId}>
                    <S.RecordHeader>
                      <div>
                        <S.RecordTitle>재확인 요청 #{request.requestId}</S.RecordTitle>
                        <S.RecordMeta>상점주 #{request.merchantOwnerUserId} · 요청 {formatVerificationDate(request.requestedAt)}</S.RecordMeta>
                      </div>
                      <S.StatusBadge $tone={getStatusTone(request.status)}>{REVERIFICATION_STATUS_LABELS[request.status]}</S.StatusBadge>
                    </S.RecordHeader>
                    <S.RecordDescription>{request.reason}</S.RecordDescription>
                    <S.DetailGrid>
                      <S.DetailItem><dt>응답 기한</dt><dd>{formatVerificationDate(request.dueAt)}</dd></S.DetailItem>
                      <S.DetailItem><dt>알림</dt><dd>{request.reminderCount.toLocaleString()}회 · {formatVerificationDate(request.lastRemindedAt)}</dd></S.DetailItem>
                      <S.DetailItem><dt>응답 시각</dt><dd>{formatVerificationDate(request.respondedAt)}</dd></S.DetailItem>
                      <S.DetailItem><dt>응답 내용</dt><dd>{request.responseNote || '아직 응답하지 않음'}</dd></S.DetailItem>
                    </S.DetailGrid>
                    {['REQUESTED', 'RESPONDED'].includes(request.status) ? (
                      <S.InlineActions>
                        {request.status === 'REQUESTED' ? (
                          <Shared.SecondaryButton type="button" disabled={activeAction !== null} onClick={() => setDialog({ type: 'action', action: 'remind-reverification', request })}>알림 재전송</Shared.SecondaryButton>
                        ) : null}
                        <Shared.SecondaryButton type="button" disabled={activeAction !== null} onClick={() => setDialog({ type: 'action', action: 'cancel-reverification', request })}>요청 취소</Shared.SecondaryButton>
                        <Shared.PrimaryButton type="button" disabled={activeAction !== null} onClick={() => setDialog({ type: 'action', action: 'complete-reverification', request })}>검토 완료</Shared.PrimaryButton>
                      </S.InlineActions>
                    ) : null}
                  </S.RecordCard>
                ))}
              </S.CardList>
            )}
          </Shared.CompareBody>
          {reverificationTotalPages > 1 ? <AdminPagination ariaLabel="재확인 요청 목록 페이지네이션" page={reverificationPage} totalPages={reverificationTotalPages} hasNext={reverificationHasNext} disabled={isReverificationLoading} onPageChange={(nextPage) => void fetchReverificationRequests(loadedPlaceId, nextPage)} /> : null}
        </Shared.Panel>
      )}

      {dialog ? (
        <Shared.ModalOverlay role="presentation" onKeyDown={(event) => { if (event.key === 'Escape' && activeAction === null) { event.stopPropagation(); closeDialog() } }} onMouseDown={() => activeAction === null && closeDialog()}>
          <Shared.Modal role="dialog" aria-modal="true" aria-labelledby="reverification-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
            <Shared.ModalHeader>
              <Shared.ModalTitle id="reverification-dialog-title">{dialog.type === 'create' ? '장소 정보 재확인 요청' : ACTION_LABELS[dialog.action]}</Shared.ModalTitle>
              <Shared.ModalCloseButton type="button" aria-label="닫기" disabled={activeAction !== null} onClick={closeDialog}><MaterialIcon aria-hidden="true">close</MaterialIcon></Shared.ModalCloseButton>
            </Shared.ModalHeader>
            <Shared.ModalBody>
              {dialog.type === 'create' ? (
                <S.FormGrid>
                  <S.WideField>요청 사유 *
                    <S.TextArea value={reason} maxLength={500} disabled={activeAction !== null} onChange={(event) => { setReason(event.target.value); setFormError(''); dismissActionError() }} />
                    <small>{reason.length}/500</small>
                  </S.WideField>
                  <S.WideField>응답 기한 *
                    <AdminDateTimePicker ariaLabel="재확인 응답 기한" value={dueAt} disabled={activeAction !== null} onChange={(value) => { setDueAt(value); setFormError(''); dismissActionError() }} />
                  </S.WideField>
                </S.FormGrid>
              ) : (
                <Shared.ModalWarning>
                  요청 #{dialog.request.requestId}을(를) {ACTION_LABELS[dialog.action]} 처리합니다. 서버의 현재 상태 검증을 통과한 경우에만 반영됩니다.
                </Shared.ModalWarning>
              )}
              {formError || actionErrorMessage ? <FeedbackMessage tone="error" onDismiss={() => { setFormError(''); dismissActionError() }}>{formError || actionErrorMessage}</FeedbackMessage> : null}
            </Shared.ModalBody>
            <Shared.ModalFooter>
              <Shared.SecondaryButton type="button" disabled={activeAction !== null} onClick={closeDialog}>취소</Shared.SecondaryButton>
              <Shared.PrimaryButton type="button" disabled={activeAction !== null} onClick={() => void (dialog.type === 'create' ? submitCreate() : submitAction())}>{activeAction ? '처리 중' : dialog.type === 'create' ? '요청 보내기' : ACTION_LABELS[dialog.action]}</Shared.PrimaryButton>
            </Shared.ModalFooter>
          </Shared.Modal>
        </Shared.ModalOverlay>
      ) : null}
    </>
  )
}
