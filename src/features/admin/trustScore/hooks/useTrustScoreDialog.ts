import { useState } from 'react'
import type { useAdminTrustScore } from './useAdminTrustScore'
import type { TrustScoreInterventionAction, TrustScoreInterventionRule, TrustScoreInterventionTrigger } from '../types/adminTrustScore.types'
import { int, type TrustScoreDialog } from '../model/trustScoreDialog'

export function useTrustScoreDialog(hook: Pick<ReturnType<typeof useAdminTrustScore>, 'activeAction' | 'dismissActionError' | 'resolveAnomaly' | 'toggleRule' | 'recalculate' | 'evaluateReporter' | 'saveRule'>) {
  const [dialog, setDialog] = useState<TrustScoreDialog>(null);
  const [formError, setFormError] = useState("");
  const [reason, setReason] = useState("");
  const [ruleName, setRuleName] = useState("");
  const [triggerType, setTriggerType] =
    useState<TrustScoreInterventionTrigger>("TRUST_SCORE_RANGE");
  const [actionType, setActionType] =
    useState<TrustScoreInterventionAction>("WARN");
  const [minScore, setMinScore] = useState("0");
  const [maxScore, setMaxScore] = useState("100");
  const [minSubmitted, setMinSubmitted] = useState("0");
  const [minFalse, setMinFalse] = useState("0");
  const [durationDays, setDurationDays] = useState("");
  const [priority, setPriority] = useState("10");

  const openRule = (rule: TrustScoreInterventionRule | null) => {
    setDialog({ type: "rule", rule });
    setFormError(''); hook.dismissActionError();
    setRuleName(rule?.ruleName ?? "");
    setTriggerType(rule?.triggerType ?? "TRUST_SCORE_RANGE");
    setActionType(rule?.actionType ?? "WARN");
    setMinScore(String(rule?.minTrustScore ?? 0));
    setMaxScore(String(rule?.maxTrustScore ?? 100));
    setMinSubmitted(String(rule?.minSubmittedCount ?? 0));
    setMinFalse(String(rule?.minFalseReportCount ?? 0));
    setDurationDays(rule?.durationDays ? String(rule.durationDays) : "");
    setPriority(String(rule?.priority ?? 10));
    setReason(rule?.reason ?? "");
  };
  const submitDialog = async () => {
    if (!dialog || hook.activeAction) return;
    if (dialog.type === "resolve") {
      if (!reason.trim()) {
        setFormError("해결 사유를 입력해주세요.");
        return;
      }
      if (await hook.resolveAnomaly(dialog.anomaly.id, reason.trim()))
        setDialog(null);
      return;
    }
    if (dialog.type === "toggle") {
      if (await hook.toggleRule(dialog.rule.id, !dialog.rule.enabled))
        setDialog(null);
      return;
    }
    if (dialog.type === "batch") {
      if (await hook.recalculate()) setDialog(null);
      return;
    }
    if (dialog.type === "evaluate") {
      if (await hook.evaluateReporter(dialog.reporterUserId)) setDialog(null);
      return;
    }
    const values = {
      min: int(minScore, 0, 100),
      max: int(maxScore, 0, 100),
      submitted: int(minSubmitted),
      falseCount: int(minFalse),
      duration: durationDays ? int(durationDays, 1) : undefined,
      priority: int(priority),
    };
    if (!ruleName.trim() || !reason.trim()) {
      setFormError("규칙 이름과 적용 사유를 입력해주세요.");
      return;
    }
    if (
      Object.values(values).some((value) => value === null) ||
      values.min! > values.max!
    ) {
      setFormError("점수·횟수·우선순위 입력 범위를 확인해주세요.");
      return;
    }
    if (actionType === "TEMPORARY_RESTRICT" && !values.duration) {
      setFormError("임시 제한 액션에는 제한 기간이 필요합니다.");
      return;
    }
    if (
      await hook.saveRule(dialog.rule?.id ?? null, {
        ruleName: ruleName.trim(),
        triggerType,
        actionType,
        minTrustScore: values.min!,
        maxTrustScore: values.max!,
        minSubmittedCount: values.submitted!,
        minFalseReportCount: values.falseCount!,
        durationDays:
          actionType === "TEMPORARY_RESTRICT"
            ? (values.duration ?? undefined)
            : undefined,
        priority: values.priority!,
        reason: reason.trim(),
      })
    )
      setDialog(null);
  };

  return { dialog, setDialog, formError, setFormError, reason, setReason,
    ruleName, setRuleName, triggerType, setTriggerType, actionType, setActionType, minScore, setMinScore,
    maxScore, setMaxScore, minSubmitted, setMinSubmitted, minFalse, setMinFalse, durationDays, setDurationDays, priority, setPriority, openRule, submitDialog,
  }
}
