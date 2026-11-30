const placeActions = [
  ['operating-status', '운영 상태 변경', /운영\s*상태(?:\s*상태)?(?:\s*(?:변경|수정))?/u],
  ['discovery-status', '탐색 상태 변경', /(?:탐색|노출)\s*상태(?:\s*(?:변경|수정))?/u],
  ['operating-schedule', '영업시간 수정', /(?:영업\s*시간|운영\s*일정)(?:\s*(?:변경|수정))?/u],
  ['notice-update', '공지 수정', /(?:운영\s*)?공지\s*수정/u],
  ['notice-cancel', '공지 취소', /(?:운영\s*)?공지\s*취소/u],
  ['notice-expire', '만료 정리', /(?:운영\s*공지\s*)?만료\s*정리/u],
  ['notice-create', '운영 공지 관리', /(?:새\s*공지|운영\s*공지)(?:\s*(?:관리|등록|작성))?/u],
  ['tourist-info', '방문객 안내 정보 수정', /(?:방문객\s*안내(?:\s*정보)?|관광\s*정보)(?:\s*(?:변경|수정))?/u],
  ['geocoding', '주소·좌표 보정', /주소(?:\s*[·와및]\s*좌표)?\s*(?:보정|변경|수정)/u],
  ['coordinates', '좌표 보정', /(?:지도\s*)?좌표(?:만)?\s*(?:보정|변경|수정)/u],
  ['basic-information', '장소 정보 보정', /(?:(?:장소|기본)\s*정보|장소명|카테고리)\s*(?:보정|변경|수정)/u],
  ['delete', '장소 삭제 확인창', /(?:장소\s*)?삭제(?:\s*확인)?/u],
  ['map', '지도 위치', /(?:지도\s*위치|위치\s*보기)/u],
] as const

export type AssistantPlaceAction = typeof placeActions[number][0]
export type AssistantPlaceActionTarget = { action: AssistantPlaceAction; label: string }
const openRequest = /(?:\s*(?<panel>창|화면|탭|메뉴)(?:을|를|으?로)?)?\s*(?<verb>열어|켜|보여|띄워|이동(?:해)?)(?:\s*(?:주세요|줘요?|줄래))?[.!?]*$/u
const editAction = /(?:변경|수정|관리|등록|작성|취소|정리|보정)$|^새\s*공지$/u
const placeStatusQuestion = /^(?:(?:지금|현재(?:\s*열린)?)\s*)?(?:장소(?:의)?\s*)?(운영|탐색|노출)\s*상태(?:가|는|를)?(?:\s*(?:보여|알려|확인해)(?:\s*(?:주세요|줘요?|줄래))?|\s*(?:어때요?|어떤가요?|뭐야|뭐예요))?[.!?]*$/u

export function getCurrentPlaceStatusLabel(question: string) {
  const match = placeStatusQuestion.exec(question.normalize('NFKC').trim())
  if (match) return match[1] === '운영' ? '운영 상태' : '탐색 상태'
}

export function getAssistantPlaceAction(question: string): (AssistantPlaceActionTarget & { query: string }) | undefined {
  const text = question.normalize('NFKC').trim()
  if (/어떻게|여는\s*법|말고|하지\s*말/u.test(text)) return
  const request = openRequest.exec(text)
  if (!request) return
  const target = text.slice(0, request.index).trim().replace(/\s*(?:으?로|을|를)$/u, '').trim()
  for (const [action, label, pattern] of placeActions) {
    const match = pattern.exec(target)
    if (!match || match.index + match[0].length !== target.length) continue
    const { panel, verb } = request.groups ?? {}
    // Reading a field is not a request to open its editor.
    if (action !== 'map' && !panel && (verb === '보여' || !editAction.test(match[0]))) return
    // Only an explicit request to open the deletion confirmation, never a deletion request.
    if (action === 'delete' && panel !== '창' && panel !== '화면') return
    const prefix = target.slice(0, match.index).trim()
    if (action === 'delete' && !prefix && !/^장소/u.test(match[0]) && !/삭제\s*확인/u.test(match[0])) return
    const query = prefix.replace(/^(?:장소\s*상세(?:\s+|$)|장소\s+(?=#|\d)|현재\s*(?:열린\s*)?장소\s*)/u, '')
      .replace(/(?:\s*의|\s+상세)$/u, '').trim()
    return { action, label, query }
  }
}
