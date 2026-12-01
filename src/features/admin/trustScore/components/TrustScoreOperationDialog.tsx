import { MaterialIcon } from '../../../../shared/ui/MaterialIcon'
import { FeedbackMessage } from '../../../../components/common/FeedbackMessage'
import * as Shared from '../../../../shared/ui/admin/AdminReviewWorkspace.styles'
import * as S from '../../../../shared/ui/admin/AdminReviewControls.styles'
import type { TrustScoreInterventionAction, TrustScoreInterventionTrigger } from '../types/adminTrustScore.types'
import type { useAdminTrustScore } from '../hooks/useAdminTrustScore'
import type { useTrustScoreDialog } from '../hooks/useTrustScoreDialog'
import { ACTIONS, TRIGGERS } from '../model/trustScoreDialog'

type Props = {
  form: ReturnType<typeof useTrustScoreDialog>
  hook: Pick<ReturnType<typeof useAdminTrustScore>, 'activeAction' | 'actionErrorMessage' | 'dismissActionError'>
}

export function TrustScoreOperationDialog({ form, hook }: Props) {
  const { dialog, setDialog, formError, setFormError, reason, setReason,
    ruleName, setRuleName, triggerType, setTriggerType, actionType, setActionType, minScore, setMinScore,
    maxScore, setMaxScore, minSubmitted, setMinSubmitted, minFalse, setMinFalse, durationDays, setDurationDays, priority, setPriority, submitDialog,
  } = form
  if (!dialog) return null
  return (
    <Shared.ModalOverlay
      role="presentation"
      onMouseDown={() => hook.activeAction === null && setDialog(null)}
    >
      <Shared.Modal
        role="dialog"
        aria-modal="true"
        aria-labelledby="trust-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <Shared.ModalHeader>
          <Shared.ModalTitle id="trust-dialog-title">
            {dialog.type === "resolve"
              ? "이상 징후 해결"
              : dialog.type === "rule"
                ? dialog.rule
                  ? "신뢰 점수 관리 규칙 수정"
                  : "신뢰 점수 관리 규칙 생성"
                : dialog.type === "toggle"
                  ? `규칙 ${dialog.rule.enabled ? "비활성화" : "활성화"}`
                  : dialog.type === "batch"
                    ? "전체 신뢰 점수 재계산"
                    : "신뢰 점수 관리 규칙 수동 평가"}
          </Shared.ModalTitle>
          <Shared.ModalCloseButton
            type="button"
            aria-label="닫기"
            disabled={hook.activeAction !== null}
            onClick={() => setDialog(null)}
          >
            <MaterialIcon aria-hidden="true">
              close
            </MaterialIcon>
          </Shared.ModalCloseButton>
        </Shared.ModalHeader>
        <Shared.ModalBody>
          {dialog.type === "rule" ? (
            <S.FormGrid>
              <S.WideField>
                규칙 이름 *
                <S.Input
                  value={ruleName}
                  maxLength={100}
                  onChange={(event) => setRuleName(event.target.value)}
                />
              </S.WideField>
              <S.Field>
                트리거
                <S.Select
                  value={triggerType}
                  onChange={(event) =>
                    setTriggerType(
                      event.target.value as TrustScoreInterventionTrigger,
                    )
                  }
                >
                  {Object.entries(TRIGGERS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </S.Select>
              </S.Field>
              <S.Field>
                액션
                <S.Select
                  value={actionType}
                  onChange={(event) =>
                    setActionType(
                      event.target.value as TrustScoreInterventionAction,
                    )
                  }
                >
                  {Object.entries(ACTIONS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </S.Select>
              </S.Field>
              <S.Field>
                최소 점수
                <S.Input
                  value={minScore}
                  inputMode="numeric"
                  onChange={(event) => setMinScore(event.target.value)}
                />
              </S.Field>
              <S.Field>
                최대 점수
                <S.Input
                  value={maxScore}
                  inputMode="numeric"
                  onChange={(event) => setMaxScore(event.target.value)}
                />
              </S.Field>
              <S.Field>
                최소 신고 수
                <S.Input
                  value={minSubmitted}
                  inputMode="numeric"
                  onChange={(event) => setMinSubmitted(event.target.value)}
                />
              </S.Field>
              <S.Field>
                최소 허위 신고 수
                <S.Input
                  value={minFalse}
                  inputMode="numeric"
                  onChange={(event) => setMinFalse(event.target.value)}
                />
              </S.Field>
              <S.Field>
                제한 기간(일)
                <S.Input
                  value={durationDays}
                  inputMode="numeric"
                  disabled={actionType !== "TEMPORARY_RESTRICT"}
                  onChange={(event) => setDurationDays(event.target.value)}
                />
              </S.Field>
              <S.Field>
                우선순위
                <S.Input
                  value={priority}
                  inputMode="numeric"
                  onChange={(event) => setPriority(event.target.value)}
                />
              </S.Field>
              <S.WideField>
                적용 사유 *
                <S.TextArea
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                />
              </S.WideField>
            </S.FormGrid>
          ) : dialog.type === "resolve" ? (
            <S.Field>
              해결 사유 *
              <S.TextArea
                value={reason}
                maxLength={500}
                onChange={(event) => {
                  setReason(event.target.value);
                  setFormError(''); hook.dismissActionError();
                }}
              />
            </S.Field>
          ) : (
            <Shared.ModalWarning>
              {dialog.type === "toggle"
                ? `${dialog.rule.ruleName} 규칙을 ${dialog.rule.enabled ? "비활성화" : "활성화"}합니다.`
                : dialog.type === "batch"
                  ? "모든 신고자의 신뢰 점수를 다시 계산하고 변경 이력을 남깁니다."
                  : `신고자 #${dialog.reporterUserId}에게 현재 활성 규칙을 즉시 평가합니다.`}
            </Shared.ModalWarning>
          )}
          {formError || hook.actionErrorMessage ? (
            <FeedbackMessage tone="error" onDismiss={() => { setFormError(''); hook.dismissActionError() }}>{formError || hook.actionErrorMessage}</FeedbackMessage>
          ) : null}
        </Shared.ModalBody>
        <Shared.ModalFooter>
          <Shared.SecondaryButton
            type="button"
            disabled={hook.activeAction !== null}
            onClick={() => setDialog(null)}
          >
            취소
          </Shared.SecondaryButton>
          <Shared.PrimaryButton
            type="button"
            disabled={hook.activeAction !== null}
            onClick={() => void submitDialog()}
          >
            {hook.activeAction ? "처리 중" : "확정"}
          </Shared.PrimaryButton>
        </Shared.ModalFooter>
      </Shared.Modal>
    </Shared.ModalOverlay>
  )
}
