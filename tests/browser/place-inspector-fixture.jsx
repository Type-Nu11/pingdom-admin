import React from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AuthContext } from '../../src/app/providers/AuthContext'
import { AdminNotificationContext } from '../../src/app/providers/AdminNotificationContext'
import { AdminAssistantWorkspace } from '../../src/features/assistant/components/AssistantWorkspace'
import Page from '../../src/features/admin/places/pages/PlaceManagePage'
import { GlobalStyle } from '../../src/styles/globalStyle'
import client from '../../src/api/customAxios'

const canvas = document.createElement('canvas')
canvas.width = 640; canvas.height = 480
const ctx = canvas.getContext('2d')
ctx.fillStyle = '#26805c'; ctx.fillRect(0, 0, 640, 480)
ctx.fillStyle = '#fff'; ctx.font = '32px sans-serif'; ctx.fillText('Synthetic place', 60, 100)
const params = new URLSearchParams(location.search)
const showAssistant = params.has('assistant')
const listFlow = params.has('list-flow')
const places = Array.from({ length: listFlow ? 13 : 2 }, (_, index) => index + 1)
  .map(id => ({ id, name: `합성 장소 ${id}${id === 2 && !listFlow ? ' 긴 장소명'.repeat(20) : ''}`,
  address: '합성 주소 123', category: listFlow && id > 10 ? '음식점' : '카페',
  latitude: listFlow && id === 13 ? 999 : 37 + id / (listFlow ? 1000 : 100), longitude: 127 + (listFlow ? (id % 2) * 0.009 : 0),
  operatingStatus: 'OPERATING', discoveryStatus: 'VISIBLE', imageUrl: id === 1 ? canvas.toDataURL() : '/missing-qa-image.png',
  regularHours: [], operatingExceptions: [], posts: [], touristCategories: [] }))
window.qaRequests = []
window.qaPending = {}
client.defaults.adapter = async config => {
  const request = { method: config.method, url: config.url, params: config.params, aborted: false }
  window.qaRequests.push(request)
  if (listFlow) {
    config.signal?.addEventListener('abort', () => { request.aborted = true }, { once: true })
    const key = config.url === '/admin/places' ? `list:${config.params.keyword}:${config.params.page}` : config.url
    if (window.qaHold === key) {
      window.qaHold = null
      const failed = await new Promise(resolve => { window.qaPending[key] = resolve })
      delete window.qaPending[key]
      if (failed) throw new Error('Synthetic delayed response failure')
    }
  }
  if (showAssistant && config.method === 'post' && config.url === '/ai/chat') {
    const message = JSON.parse(config.data).messages.at(-1)
    const isToolResult = Array.isArray(message.content)
    const content = isToolResult
      ? [{ type: 'text', text: '장소 정보를 확인했어요.' }]
      : [{ type: 'tool_use', name: String(message.content).includes('요약') ? 'summarizeCurrentDetail' : 'openAdminPlace',
        id: 'tool-place', input: String(message.content).includes('요약') ? {} : { kind: 'id', query: '1' } }]
    return { config, data: JSON.stringify({ type: 'message', role: 'assistant',
      stop_reason: isToolResult ? 'end_turn' : 'tool_use', content }), status: 200, statusText: 'OK', headers: {} }
  }
  if (config.method !== 'get') throw new Error('Mutation forbidden in browser fixture')
  let data
  if (config.url === '/admin/places') {
    const { page, limit, keyword, category, sortParam } = config.params
    const found = places.filter(place => (!keyword || place.name.includes(keyword)) && (!listFlow || !category || place.category === category))
    if (listFlow && sortParam === 'OLDEST') found.reverse()
    const totalPages = Math.max(1, Math.ceil(found.length / limit))
    data = { places: found.slice((page - 1) * limit, page * limit), page, limit,
      totalCount: found.length, totalPages, hasNext: page < totalPages }
  }
  else if (/^\/admin\/places\/\d+$/.test(config.url)) {
    const id = Number(config.url.split('/').at(-1))
    const hold = window.qaHoldDetail
    if (showAssistant && hold?.id === id) {
      if (hold.skip > 0) hold.skip--
      else {
        window.qaHoldDetail = null
        const status = await new Promise(resolve => { window.qaResolveDetail = resolve })
        window.qaResolveDetail = null
        if (status === 'failed') throw new Error('Synthetic detail failure')
      }
    }
    data = places[id - 1]
    if (!data) throw new Error('Synthetic place not found')
  }
  else throw new Error(`Unexpected fixture API: ${config.url}`)
  return { config, data, status: 200, statusText: 'OK', headers: {} }
}
const auth = { clearAuth() {}, user: { id: 99, username: 'synthetic', role: 'ADMIN' }, isAuthenticated: true, isAuthReady: true }
const notifications = { notifications: [], unreadCount: 0, pendingWorkItems: [], pendingWorkCount: 0, status: 'success', pendingWorkStatus: 'success' }
function ListFlowRoutes() {
  const location = useLocation()
  window.qaPath = location.pathname + location.search
  window.qaNavigate = useNavigate()
  return <Routes><Route path="/places" element={<Page />} /><Route path="/away" element={<p>장소 화면에서 나왔어요.</p>} /></Routes>
}
const initial = listFlow ? `/places?fixture=1${params.has('opened') ? '&placeId=' + params.get('opened') : ''}` : showAssistant ? '/places' : '/'
createRoot(document.getElementById('root')).render(<AuthContext.Provider value={auth}><AdminNotificationContext.Provider value={notifications}><MemoryRouter initialEntries={[initial]}><GlobalStyle />{listFlow ? <ListFlowRoutes /> : showAssistant ? <AdminAssistantWorkspace><Page /></AdminAssistantWorkspace> : <Page />}</MemoryRouter></AdminNotificationContext.Provider></AuthContext.Provider>)
