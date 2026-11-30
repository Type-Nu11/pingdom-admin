import type { TrustScoreAnomaly, TrustScoreInterventionAction, TrustScoreInterventionRule, TrustScoreInterventionTrigger } from '../types/adminTrustScore.types'

export type TrustScoreDialog =
  | { type: "resolve"; anomaly: TrustScoreAnomaly }
  | { type: "rule"; rule: TrustScoreInterventionRule | null }
  | { type: "toggle"; rule: TrustScoreInterventionRule }
  | { type: "batch" }
  | { type: "evaluate"; reporterUserId: number }
  | null;
export const TRIGGERS: Record<TrustScoreInterventionTrigger, string> = {
  TRUST_SCORE_RANGE: "점수 범위",
  FALSE_REPORT_COUNT: "허위 신고 수",
  ACCEPTANCE_RATE: "승인률",
  ANOMALY_DETECTED: "이상 징후 감지",
};
export const ACTIONS: Record<TrustScoreInterventionAction, string> = {
  WARN: "경고",
  REVIEW_REQUIRED: "검토 필요",
  TEMPORARY_RESTRICT: "임시 제한",
  MANUAL_REVIEW: "수동 검토",
};
export function int(value: string, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max
    ? parsed
    : null;
}
