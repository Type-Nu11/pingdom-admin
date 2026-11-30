import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AxiosError } from 'axios'
import { AuthContext } from '../../src/app/providers/AuthContext'
import { GlobalStyle } from '../../src/styles/globalStyle'
import { MerchantLayout } from '../../src/app/router/MerchantLayout'
import Claim from '../../src/features/merchant/placeApplication/pages/MerchantPlaceApplicationPage'
import Registration from '../../src/features/merchant/placeRegistration/pages/MerchantPlaceRegistrationPage'
import client from '../../src/api/customAxios'
const isNew = location.search.includes('new')
const fresh = location.search.includes('fresh')
const withShell = new URLSearchParams(location.search).has('shell')
const base = '/users/me/merchant-place-applications'
window.qaCalls = []
window.qaFailSave = false
window.qaFailSubmit = false
window.qaFailRecovery = false
window.qaFailUploadType = null
window.qaCreated = false
window.qaApplication = {
  id: 1, applicantUserId: 1, status: 'DRAFT', applicationType: isNew ? 'NEW_PLACE' : 'EXISTING_PLACE_CLAIM',
  legalName: '테스트 신청자', businessName: '테스트 사업자', merchantDisplayName: '테스트 매장',
  merchantContactEmail: 'test@example.com', merchantContactPhone: '+821012345678',
  merchantDescription: '', existingPlaceId: 7, placeName: '합성 신청 장소', claimReason: '운영자입니다.',
  updatedAt: '2026-09-30T10:00:00', createdAt: '2026-09-30T10:00:00',
  attachments: ['BUSINESS_REGISTRATION', 'IDENTITY_DOCUMENT', 'REPRESENTATIVE_IMAGE'].map((documentType, i) => ({ id: i + 1, documentType, originalFilename: documentType + '.png', fileSize: 100, displayOrder: i })),
  newPlace: { placeName: '합성 신청 장소', category: 'RESTAURANT', latitude: 37.5, longitude: 127, roadAddress: '서울 테스트로 1', jibunAddress: '서울 테스트동 1', postalCode: '12345', description: '매장 소개', businessContactPhone: '+821012345678', applicantContactPhone: '+821012345678', tags: [], timezone: 'Asia/Tokyo', operatingDays: [{ dayOfWeek: 'MONDAY', status: 'OPEN', opensAt: '10:00:00', closesAt: '20:00:00', breakTimes: [{ opensAt: '14:00:00', closesAt: '15:00:00' }] }] },
}
client.defaults.adapter = async config => {
  const payload = typeof config.data === 'string' ? JSON.parse(config.data) : undefined
  window.qaCalls.push({ method: config.method, url: config.url, payload })
  let data
  if (config.url === '/users/me/merchant-owner-profile') data = { status: 'PENDING', businessName: '테스트 사업자', placeIds: [] }
  else if (config.url === base && config.method === 'post') {
    window.qaCreated = true
    window.qaApplication = { ...window.qaApplication, ...payload, attachments: [] }
    data = window.qaApplication
  }
  else if (config.url === base) data = { items: fresh && !window.qaCreated ? [] : [window.qaApplication], page: 1, hasNext: false }
  else if (config.url === base + '/1' && config.method === 'put') {
    if (window.qaFailSave) throw new AxiosError('conflict', 'ERR_BAD_REQUEST', config, null, { status: 409, data: { code: 'INVALID_STATE' }, config, headers: {} })
    window.qaApplication = { ...window.qaApplication, ...payload }
    data = window.qaApplication
  } else if (config.url === base + '/1/attachments') {
    if (window.qaFailUploadType === config.params.documentType) throw new Error('Synthetic upload failure')
    data = { id: window.qaApplication.attachments.length + 1, documentType: config.params.documentType, originalFilename: 'proof.png', fileSize: 10, displayOrder: window.qaApplication.attachments.length }
    window.qaApplication = { ...window.qaApplication, attachments: [...window.qaApplication.attachments, data] }
  } else if (config.url === base + '/1/submit') {
    if (window.qaFailSubmit) throw new Error('Synthetic submit failure')
    window.qaApplication = { ...window.qaApplication, status: 'PENDING' }; data = window.qaApplication
  } else if (config.url === base + '/1') {
    if (window.qaFailRecovery) throw new Error('Synthetic recovery failure')
    data = window.qaApplication
  }
  else throw new Error('Unexpected fixture request: ' + config.url)
  return { config, data: structuredClone(data), status: 200, statusText: 'OK', headers: {} }
}
const auth = { user: { id: 1, username: 'synthetic', role: 'USER' }, clearAuth() {}, logout() {} }
const page = isNew ? <Registration/> : <Claim/>
createRoot(document.getElementById('root')).render(<AuthContext.Provider value={auth}><BrowserRouter><GlobalStyle/>{withShell ? <Routes><Route element={<MerchantLayout/>}><Route path="*" element={page}/></Route></Routes> : page}</BrowserRouter></AuthContext.Provider>)
