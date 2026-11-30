import { getAdminPendingCounts } from '../../../api/adminPendingWorkApi'
import { getMerchantCampaigns, getMerchantOffers, getMerchantOperatingNotices, getMerchantPlaceOperating, getMerchantPlaceReviews } from '../../merchant/store/api/merchantStoreApi'
import type { ChatFact, ToolDefinition, ToolOutcome } from './chatProtocol'

const queues = {
  merchantApplications: ['merchant-place-applications'],
  visitor: ['visitor-verification-reports', 'visitor-verification-corrections'],
  visitorReports: ['visitor-verification-reports'],
  visitorCorrections: ['visitor-verification-corrections'],
  placeInformation: ['place-information-reports'],
  duplicateCandidates: ['duplicate-place-candidates'],
  duplicateGroups: ['duplicate-place-groups'],
  scouts: ['scout-profiles', 'scout-field-reports'],
  trustAnomalies: ['trust-score-anomalies'],
} as const
const shop = {
  operating: '운영 상태', reviews: '리뷰 수', campaigns: '등록한 이벤트 수', offers: '등록한 혜택·쿠폰 수',
  activeNotices: '노출 중인 운영 공지', allNotices: '전체 운영 공지',
} as const
const operating = {
  OPERATING: '운영 중', TEMPORARILY_CLOSED: '임시 휴업', PERMANENTLY_CLOSED: '영구 폐업',
}
const oneOf = (name: string, description: string, values: Record<string, unknown>): ToolDefinition => ({
  name, description, input_schema: { type: 'object', properties: { scope: { type: 'string', enum: Object.keys(values) } },
    required: ['scope'], additionalProperties: false },
})
export const adminQueueTool = oneOf('getAdminQueueCounts',
  '지금 처리 대기 건수: merchantApplications=상점주 장소 신청 심사, visitor=방문자 제보와 정정 모두, visitorReports=방문자 제보, visitorCorrections=정정 요청, placeInformation=장소 정보 검증, duplicateCandidates=중복 후보, duplicateGroups=장소 병합, scouts=탐색 후보 운영, trustAnomalies=미해결 신뢰 점수 이상치. 날짜별 조회가 아님.', queues)
export const merchantShopTool = oneOf('getMerchantShopOverview',
  '현재 선택한 매장 집계: operating=운영 상태와 현재 영업 여부, reviews=리뷰 수, campaigns=이벤트 수, offers=혜택·쿠폰 수, activeNotices=노출 중인 운영 공지 건수, allNotices=전체 운영 공지 건수. 개별 내용, 매출, 날짜별 집계는 제공하지 않음.', shop)

const fail = (status: string): ToolOutcome => ({ data: { status }, isError: true })
const asCount = (count: unknown) => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? `${count}건` : null
const reading = (facts: ChatFact[], status = 'done'): ToolOutcome => ({ data: { status, facts }, facts, isError: status === 'lookup_failed' })

export async function readAdminQueue(scope: unknown, signal: AbortSignal): Promise<ToolOutcome> {
  if (typeof scope !== 'string' || !Object.hasOwn(queues, scope)) return fail('unsupported')
  const counts = await getAdminPendingCounts(queues[scope as keyof typeof queues])
  signal.throwIfAborted()
  const failures = counts.filter(({ count }) => count === null).length
  return reading(counts.map(({ title, count }) => ({ label: title, value: asCount(count) ?? '조회하지 못함' })),
    failures === counts.length ? 'lookup_failed' : failures ? 'partial' : 'done')
}

async function countShopCampaigns(placeId: number, signal: AbortSignal) {
  // Events are owner-wide at the API; only count this store if the bounded result is complete.
  const limit = 20
  const first = await getMerchantCampaigns({ page: 1, limit }, signal)
  if (!Number.isSafeInteger(first.totalPages) || first.totalPages < 0 || first.totalPages > 5) return null
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
    getMerchantCampaigns({ page: index + 2, limit }, signal)))
  const pages = [first, ...rest]
  const items = pages.flatMap(page => page.items)
  if (pages.some((page, index) => page.page !== index + 1 || page.totalElements !== first.totalElements
    || page.hasNext !== (index < pages.length - 1)) || items.length !== first.totalElements
    || new Set(items.map(item => item.id)).size !== items.length) return null
  return items.filter(item => item.placeId === placeId).length
}

const noticeStatuses = new Set(['ACTIVE', 'SCHEDULED', 'EXPIRED', 'CANCELED'])
const countQuestion = /몇\s*(?:건|개|명)|건수|개수/u
const period = /오늘|어제|그제|(?:최근|지난|이번|저번|다음)\s*(?:\d|주|달|개월|월|년|분기)|\d+\s*(?:월|일간|일\s*동안|일부터|일\s*(?:기준|접수|신청|들어온))|\d{4}[-.]\d{1,2}[-.]\d{1,2}/u
export function isPeriodCountQuestion(question: string) {
  return countQuestion.test(question) && period.test(question)
}

export const unsupportedPeriodReply = '기간을 지정한 건수는 아직 채팅에서 조회할 수 없어요. 현재 대기 건수처럼 지금 상태를 기준으로는 확인할 수 있어요.'

const unsupportedNoticeCondition = /예약|예정|만료|취소|종료|비활성|미\s*노출|비\s*노출|숨김|제외|빼고|말고|아닌|않[는은]|안\s*(?:되|된|하|한|보|돼)/u
const noticeTopic = /(?:운영|매장)\s*공지|(?:노출|활성|예정|만료|취소|종료)[^.!?\n]{0,18}공지/u

export function getNoticeCountScope(question: string) {
  if (!noticeTopic.test(question) || !countQuestion.test(question) || isPeriodCountQuestion(question)) return
  // A total or current-time modifier does not override an explicitly unsupported condition.
  if (unsupportedNoticeCondition.test(question)) return 'unsupportedStatus'
  if (/노출\s*중|활성/u.test(question)) return 'activeNotices'
  if (/전체|등록된|총/u.test(question)) return 'allNotices'
  if (/지금|현재/u.test(question)) return 'activeNotices'
  return 'clarify'
}

export async function readMerchantNoticeCount(scope: 'activeNotices' | 'allNotices', placeId: number | null, signal: AbortSignal): Promise<ToolOutcome & { approvedReply: string }> {
  if (!placeId) return { ...fail('select_place_first'), approvedReply: '먼저 운영 공지를 확인할 매장을 선택해주세요.' }
  const label = shop[scope]
  try {
    const result = await getMerchantOperatingNotices(placeId, signal)
    signal.throwIfAborted()
    if (result.placeId !== placeId || !Array.isArray(result.notices)
      || result.notices.some(notice => !notice || notice.placeId !== placeId || !noticeStatuses.has(notice.status))) {
      throw new Error('Invalid notice list')
    }
    // The operating notices screen’s “노출 중” filter also uses the server’s ACTIVE status.
    const count = scope === 'activeNotices' ? result.notices.filter(notice => notice.status === 'ACTIVE').length : result.notices.length
    return { data: { status: 'done', count, scope }, approvedReply: `현재 선택한 매장의 ${label}는 ${count}건이에요.` }
  } catch {
    signal.throwIfAborted()
    return { ...fail('lookup_failed'), approvedReply: `선택한 매장의 ${label} 건수를 확인하지 못했어요. 잠시 후 다시 시도해주세요.` }
  }
}

export async function readMerchantShop(scope: unknown, placeId: number | null, signal: AbortSignal): Promise<ToolOutcome> {
  if (typeof scope !== 'string' || !Object.hasOwn(shop, scope)) return fail('unsupported')
  if (scope === 'activeNotices' || scope === 'allNotices') return readMerchantNoticeCount(scope, placeId, signal)
  if (!placeId) return fail('select_place_first')
  const label = `선택 매장 ${shop[scope as keyof typeof shop]}`
  try {
    if (scope === 'operating') {
      const data = await getMerchantPlaceOperating(placeId, signal)
      signal.throwIfAborted()
      if (data.placeId !== placeId || !Object.hasOwn(operating, data.operatingStatus)) return fail('lookup_failed')
      return reading([{ label, value: operating[data.operatingStatus] },
        ...(typeof data.currentlyOperating === 'boolean' ? [{ label: '현재 영업 여부', value: data.currentlyOperating ? '영업 중' : '영업 중 아님' }] : [])])
    }
    const count = scope === 'reviews' ? (await getMerchantPlaceReviews(placeId, 1, 1, signal)).totalElements
      : scope === 'offers' ? (await getMerchantOffers({ placeId, page: 1, limit: 1 }, signal)).totalElements
      : await countShopCampaigns(placeId, signal)
    signal.throwIfAborted()
    const value = asCount(count)
    return value === null ? reading([{ label, value: '조회하지 못함' }], 'lookup_failed') : reading([{ label, value }])
  } catch {
    signal.throwIfAborted()
    return reading([{ label, value: '조회하지 못함' }], 'lookup_failed')
  }
}
