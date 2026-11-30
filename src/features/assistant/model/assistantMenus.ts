import { ADMIN_NAVIGATION_ITEMS, MERCHANT_NAVIGATION_ITEMS } from '../../../components/navigation/navigationConfig'

export type AssistantRole = 'ADMIN' | 'MERCHANT_OWNER'

const existingKeys: Record<string, string> = {
  '/dashboard': 'dashboard', '/places': 'places', '/merchant-place-applications': 'applications',
  '/community-reports': 'reports', '/review-deletion-requests': 'reviewDeletion', '/reservations/review': 'reservations',
  '/merchant': 'store', '/merchant/reservations': 'reservations', '/merchant/reservations/setup': 'reservationSetup',
  '/merchant/menus': 'menus', '/merchant/offers': 'offers', '/merchant/payments': 'payments',
}

const adminTabs = [
  { key: 'visitorReports', path: '/visitor-verifications?tab=reports', label: '방문자 제보 탭', aliases: ['방문자 제보', '현장 제보'],
    description: '관리자가 방문자가 제출한 장소 현장 정보와 근거를 검토하고 제보를 수락하거나 반려하는 탭이에요.' },
  { key: 'visitorCorrections', path: '/visitor-verifications?tab=corrections', label: '방문자 정정 요청 탭', aliases: ['방문자 정정 요청', '정정 요청 탭'],
    description: '관리자가 기존 방문자 제보에 대한 정정 요청과 근거를 확인하고 요청을 수락하거나 반려하는 탭이에요.' },
]

const aliasesByPath: Record<string, string[]> = {
  '/visitor-verifications': ['방문자 심사', '방문자 검증'],
  '/merchant/operating-notices': ['운영 공지 관리', '매장 공지'],
  '/merchant/place-reverification': ['장소 정보 재확인'],
  '/merchant/offers': ['쿠폰 관리', '혜택 관리'],
  '/operations/notifications': ['알림 발송 이력'],
  '/operations/history': ['감사 로그', '개인정보 처리 이력'],
}
const buildMenus = (items: typeof ADMIN_NAVIGATION_ITEMS) => items.map(({ path, label, description }) => ({
  key: existingKeys[path] ?? path.slice(1).replaceAll('/', '-'), path, label, description, aliases: aliasesByPath[path] ?? [],
}))

const menus = {
  ADMIN: [...buildMenus(ADMIN_NAVIGATION_ITEMS), ...adminTabs],
  MERCHANT_OWNER: buildMenus(MERCHANT_NAVIGATION_ITEMS),
}

export function getAssistantMenus(role: AssistantRole) { return menus[role] }

export function getAssistantMenu(role: AssistantRole, key: string) {
  return menus[role].find(menu => menu.key === key)
}

export function getCurrentAssistantMenu(role: AssistantRole, pathname: string, search = '') {
  const tab = new URLSearchParams(search).get('tab')
  return menus[role].find(menu => menu.path === `${pathname}?tab=${tab}`)
    ?? menus[role].find(menu => menu.path === pathname)
}

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s·.,!?&]/gu, '')
const menuHelp = /뭐\s*(?:하는|야|예요|에요|임|지)|무슨\s*(?:화면|메뉴|페이지|기능|용도|곳)|어떤\s*(?:화면|메뉴|페이지|기능|용도|곳)|(?:어떤|뭘|뭐를)\s*할\s*수|(?:설명|소개)(?:\s*(?:해|좀|부탁)|[?!.]*$)|what\s+(?:is|does)/iu
const currentScreen = /(?:이|현재|지금)\s*(?:열린\s*|보고\s*있는\s*)?(?:화면|메뉴|페이지)|여기|이곳|this\s+(?:page|screen|menu)/iu
const navigationRequest = /열어\s*(?:줘|주세요|줄래)|이동\s*(?:해|시켜|좀|부탁)|가\s*(?:줘|주세요|줄래)|\b(?:open|go to)\b/iu
const liveQuestion = /몇\s*(?:건|개|명)|얼마나|건수|개수|\bhow many\b/iu

export function resolveMenuExplanation(role: AssistantRole, question: string, pathname: string, search = '') {
  if (!menuHelp.test(question) || navigationRequest.test(question) || liveQuestion.test(question)) return
  const text = normalize(question)
  const matches = menus[role].flatMap(menu => [menu.label, ...menu.aliases].map(normalize)
    .filter(label => text.includes(label)).map(label => ({ menu, label })))
  // A longer name contains a shorter one, e.g. 장소 관리 vs. 장소 관리 supplemented by a tab alias.
  const choices = [...new Set(matches.filter(({ label }) =>
    !matches.some(other => other.label.length > label.length && other.label.includes(label))).map(({ menu }) => menu))]
  if (choices.length > 1) return `어느 메뉴를 설명할까요? ${choices.map(menu => menu.label).join(', ')} 중에서 골라주세요.`
  if (choices.length === 1) return choices[0].description
  if (currentScreen.test(question)) {
    return getCurrentAssistantMenu(role, pathname, search)?.description ?? '어떤 메뉴인지 이름을 알려주시면 설명해드릴게요.'
  }
}
