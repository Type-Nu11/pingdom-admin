import React from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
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
const places = [1, 2].map(id => ({ id, name: `합성 장소 ${id}${id === 2 ? ' 긴 장소명'.repeat(20) : ''}`,
  address: '합성 주소 123', category: '카페', latitude: 37 + id / 100, longitude: 127,
  operatingStatus: 'OPERATING', discoveryStatus: 'VISIBLE', imageUrl: id === 1 ? canvas.toDataURL() : '/missing-qa-image.png',
  regularHours: [], operatingExceptions: [], posts: [], touristCategories: [] }))
window.qaRequests = []
client.defaults.adapter = async config => {
  window.qaRequests.push({ method: config.method, url: config.url })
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
    const found = config.params?.keyword ? places.filter(place => place.name.includes(config.params.keyword)) : places
    data = { places: found, page: 1, limit: 10, totalCount: found.length, totalPages: 1, hasNext: false }
  }
  else if (/^\/admin\/places\/[12]$/.test(config.url)) {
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
  }
  else throw new Error(`Unexpected fixture API: ${config.url}`)
  return { config, data, status: 200, statusText: 'OK', headers: {} }
}
const auth = { clearAuth() {}, user: { id: 99, username: 'synthetic', role: 'ADMIN' }, isAuthenticated: true, isAuthReady: true }
const notifications = { notifications: [], unreadCount: 0, pendingWorkItems: [], pendingWorkCount: 0, status: 'success', pendingWorkStatus: 'success' }
const showAssistant = new URLSearchParams(location.search).has('assistant')
createRoot(document.getElementById('root')).render(<AuthContext.Provider value={auth}><AdminNotificationContext.Provider value={notifications}><MemoryRouter initialEntries={showAssistant ? ['/places'] : ['/']}><GlobalStyle />{showAssistant ? <AdminAssistantWorkspace><Page /></AdminAssistantWorkspace> : <Page />}</MemoryRouter></AdminNotificationContext.Provider></AuthContext.Provider>)
