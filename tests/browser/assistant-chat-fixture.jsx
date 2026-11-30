import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router-dom'
import { AuthContext } from '../../src/app/providers/AuthContext'
import { MerchantPlaceContext, useMerchantPlaceSelection } from '../../src/app/providers/MerchantPlaceContext'
import { AdminAssistantWorkspace, MerchantAssistantWorkspace } from '../../src/features/assistant/components/AssistantWorkspace'
import { useAssistantDetail, useReportAssistantPlaceResult } from '../../src/features/assistant/model/AssistantDetailContext'
import { UnsavedChangesProvider } from '../../src/components/common/UnsavedChangesProvider'
import { useUnsavedChanges } from '../../src/hooks/useUnsavedChanges'
import client from '../../src/api/customAxios'

const role = new URLSearchParams(location.search).get('role') === 'merchant' ? 'MERCHANT_OWNER' : 'ADMIN'
const Workspace = role === 'ADMIN' ? AdminAssistantWorkspace : MerchantAssistantWorkspace
const scopes = { ADMIN: 2, MERCHANT_OWNER: 7 }
const detail = { role, placeId: 7, facts: [{ label: '예약 상태', value: '확정' }] }
window.chatRequests = []
window.chatReads = []
window.chatRelease = null

function aiReply(content, stop_reason = 'end_turn') {
  return { type: 'message', role: 'assistant', content, stop_reason }
}
function toolBlock(name, input = {}, id = 'tool_fixture_1') {
  return { type: 'tool_use', id, name, input }
}
function tool(name, input = {}) {
  return aiReply([toolBlock(name, input)], 'tool_use')
}
function text(value) { return aiReply([{ type: 'text', text: value }]) }
client.defaults.adapter = async config => {
  let data
  if (config.method === 'post' && config.url === '/ai/chat') {
    const body = JSON.parse(config.data)
    window.chatRequests.push(body)
    const latest = body.messages.at(-1).content
    const heldReply = window.holdNextChat
      ? await new Promise(resolve => {
        window.holdNextChat = false
        window.releaseHeldChat = () => resolve('추천 질문을 받았어요.')
      })
      : null
    const navigation = Array.isArray(latest) && latest.some(item => item.content.includes('"navigation_ready"'))
    const answer = heldReply ?? (navigation ? '요청한 화면으로 이동할게요.'
      : Array.isArray(latest) && latest.some(item => item.content.includes('"place_not_found"')) ? '장소를 찾지 못했어요.'
      : Array.isArray(latest) ? '조회 결과를 확인했어요.'
      : latest === '예약 상태를 승인 대기로 바꿔줘' ? '채팅에서는 예약 상태를 변경할 수 없어요.'
      : latest === '마크다운 응답 확인' ? '### 매장 안내\n- **전환할 매장**을 고르세요.\n- 장소 #123도 선택할 수 있어요.\n\n<img src="/unexpected-chat-image.png">'
      : latest.includes('기다려') ? await new Promise(resolve => { window.chatRelease = () => resolve('이전 매장 답변') })
      : null)
    const response = answer ? text(answer)
      : latest.includes('두 화면') ? aiReply([
        toolBlock('navigateToPage', { page: 'offers' }),
        toolBlock('navigateToPage', { page: 'payments' }, 'tool_fixture_2'),
      ], 'tool_use')
      : latest.includes('다른 역할 메뉴') ? tool('navigateToPage', { page: role === 'ADMIN' ? 'offers' : 'reports' })
      : latest.includes('방문자 제보 정정 심사') ? tool('navigateToPage', { page: 'visitor-verifications' })
      : latest.includes('정정 요청 열어') ? tool('navigateToPage', { page: 'visitorCorrections' })
      : latest.includes('제보 탭 열어') ? tool('navigateToPage', { page: 'visitorReports' })
      : latest.includes('제보 정정 대기') ? tool('getAdminQueueCounts', { scope: 'visitor' })
      : latest.includes('상점주 장소 신청 심사 대기') ? tool('getAdminQueueCounts', { scope: 'merchantApplications' })
      : latest.includes('방문자 제보만') ? tool('getAdminQueueCounts', { scope: 'visitorReports' })
      : latest.includes('중복 후보 몇') ? tool('getAdminQueueCounts', { scope: 'duplicateCandidates' })
      : latest.includes('정보 검증 몇') || latest.includes('장소 정보 신고 대기') ? tool('getAdminQueueCounts', { scope: 'placeInformation' })
      : latest.includes('운영 공지 화면 열어') ? tool('navigateToPage', { page: 'merchant-operating-notices' })
      : latest.includes('장소 상세 #') ? tool('openAdminPlace', { kind: 'id', query: latest.match(/#(\d+)/)[1] })
      : latest.startsWith('장소 상세 ') ? tool('openAdminPlace', { kind: 'keyword', query: latest.slice('장소 상세 '.length) })
      : latest.includes('리뷰 몇') ? tool('getMerchantShopOverview', { scope: 'reviews' })
      : latest.includes('이벤트 몇') ? tool('getMerchantShopOverview', { scope: 'campaigns' })
      : latest.includes('혜택 몇') ? tool('getMerchantShopOverview', { scope: 'offers' })
      : latest.includes('운영 상태') || latest.includes('영업 중이야?') ? tool('getMerchantShopOverview', { scope: 'operating' })
      : latest.includes('장소 관리 열어') ? tool('navigateToPage', { page: 'places' })
      : latest.includes('쿠폰') ? tool('navigateToPage', { page: 'offers' })
      : latest.includes('신고 화면') ? tool('navigateToPage', { page: 'reports' })
      : latest.includes('요약') ? tool('summarizeCurrentDetail')
      : latest.includes('잘못된') ? tool('getPendingWork')
      : role === 'ADMIN' ? tool('getPendingWork') : tool('getPendingReservations')
    data = JSON.stringify(response)
  } else if (config.method === 'get') {
    window.chatReads.push({ url: config.url, params: config.params })
    if (config.url === '/admin/places') {
      const keyword = config.params.keyword
      const matches = keyword === '조용한 카페' ? [{ id: 23, name: keyword, address: '동구 1번길', owner: 'NOT_FOR_AI' }]
        : keyword === '핑덤 카페' ? [{ id: 61, name: keyword, address: '중구 1번길' }, { id: 62, name: keyword, address: '북구 2번길' }]
        : keyword === '넓은 검색' ? [{ id: 63, name: keyword, address: '동구 3번길' }] : []
      data = { places: matches, hasNext: keyword === '넓은 검색', totalCount: keyword === '넓은 검색' ? 11 : matches.length }
    } else if (config.url === '/admin/places/24') {
      data = { id: 24, name: '번호로 찾은 장소', address: '중구 2번길', username: 'NOT_FOR_AI' }
    } else if (config.url === '/admin/visitor-verification-reports') {
      data = { totalElements: 5, reports: [{ description: 'NOT_FOR_AI', evidenceUrl: 'DO_NOT_SHARE' }] }
    } else if (config.url === '/admin/visitor-verification-reports/corrections') {
      throw new Error('Synthetic correction failure')
    } else if (config.url === '/admin/place-information-reports') {
      data = { totalCount: 3 }
    } else if (config.url === '/admin/places/duplicate-candidates') {
      data = { total: 2, page: 1, limit: 1, totalPages: 2, hasNext: true, candidates: [] }
    } else if (config.url === '/merchant-owner/places/7/operating') {
      data = { placeId: 7, operatingStatus: 'OPERATING', currentlyOperating: true }
    } else if (config.url === '/merchant-owner/me') {
      data = { status: 'ACTIVE', placeIds: window.chatOwnedPlaceIds ?? [7, 8, 9], contactEmail: 'NOT_FOR_AI' }
    } else if (/^\/merchant-owner\/places\/[789]$/.test(config.url)) {
      const id = Number(config.url.split('/').at(-1))
      data = { id, name: id === 7 ? '핑덤 산격점' : '핑덤 중앙점', address: `합성 주소 ${id}` }
    } else if (config.url === '/merchant-owner/places/7/operating-notices') {
      if (!config.signal || config.params) throw new Error('Incorrect operating notice scope')
      if (window.failNoticeRead) throw new Error('Synthetic operating notice failure')
      data = { placeId: 7, notices: window.emptyNotices ? [] : ['ACTIVE', 'ACTIVE', 'SCHEDULED', 'EXPIRED', 'CANCELED']
        .map((status, index) => ({ placeId: 7, status, visibleNow: index === 0, message: 'NOT_FOR_AI' })) }
    } else if (config.url === '/merchant-owner/places/7/reviews') {
      data = { totalElements: 9, reviews: [{ text: 'NOT_FOR_AI' }] }
    } else if (config.url === '/merchant-owner/offers') {
      if (config.params.placeId !== 7) throw new Error('Incorrect offer scope')
      data = { totalElements: 8 }
    } else if (config.url === '/merchant-owner/campaigns') {
      const page = config.params.page
      data = { page, totalElements: 3, totalPages: 2, hasNext: page === 1,
        items: page === 1 ? [{ id: 1, placeId: 7 }, { id: 2, placeId: 8 }] : [{ id: 3, placeId: 7 }] }
    } else if (config.url === '/merchant-owner/reservations') {
      const totalElements = config.params.placeId === 8 ? 11 : 4
      data = { page: 1, limit: 1, totalElements, totalPages: totalElements, hasNext: true,
        reservations: [{ id: 101, quantity: 2, status: 'PENDING', bookerName: 'NOT_FOR_AI',
          bookerPhone: '010-1234-5678', requestNote: 'DO_NOT_SHARE' }] }
    } else if (config.url === '/admin/merchant-place-applications') {
      data = { total: 6 }
    } else if (config.url === '/admin/community-reports') {
      data = { totalCount: 0 }
    } else if (config.url === '/admin/place-review-deletion-requests') {
      throw new Error('Synthetic read failure')
    } else throw new Error('Unexpected fixture GET')
  } else throw new Error('Unexpected fixture mutation')
  return { config, data, status: 200, statusText: 'OK', headers: {} }
}

function CurrentScreen({ selectedPlaceId }) {
  const route = useLocation()
  const [dirty, setDirty] = useState(false)
  const [initialStore] = useState(selectedPlaceId)
  window.setDirty = setDirty
  useUnsavedChanges(dirty)
  useAssistantDetail(role === 'MERCHANT_OWNER' ? detail : null)
  const placeId = Number(new URLSearchParams(route.search).get('placeId'))
  useReportAssistantPlaceResult(route.key, placeId, route.pathname === '/places' && placeId ? 'ready' : null)
  return <><output aria-label="검증 경로">{route.pathname}{route.search}</output>
    <output aria-label="화면이 불러온 매장">{initialStore ?? '없음'}</output></>
}
function ContextScreen() {
  const { selectedPlaceId } = useMerchantPlaceSelection()
  return <CurrentScreen selectedPlaceId={selectedPlaceId} />
}
function Fixture() {
  const [selectedPlaceId, setSelectedPlaceId] = useState(scopes[role])
  const [accountId, setAccountId] = useState(1)
  window.switchStore = (placeId = 8) => setSelectedPlaceId(placeId)
  window.switchAccount = () => setAccountId(2)
  return <AuthContext.Provider value={{ user: { id: accountId, username: 'fixture', role } }}>
    <MerchantPlaceContext.Provider value={{ selectedPlaceId, selectPlace: setSelectedPlaceId }}>
      <UnsavedChangesProvider><Workspace><ContextScreen /></Workspace></UnsavedChangesProvider>
    </MerchantPlaceContext.Provider>
  </AuthContext.Provider>
}
const router = createMemoryRouter([{ path: '*', element: <Fixture />, loader: async ({ request }) => {
  if (window.holdNavigationTo === new URL(request.url).pathname) {
    window.holdNavigationTo = null
    await new Promise(resolve => { window.releaseNavigation = resolve })
  }
  return null
} }], { initialEntries: ['/initial'] })
createRoot(document.getElementById('root')).render(<RouterProvider router={router} />)
