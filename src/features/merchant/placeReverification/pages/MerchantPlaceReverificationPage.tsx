import { useId, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUnsavedChanges } from '../../../../hooks/useUnsavedChanges'
import { useAuth } from '../../../../hooks/useAuth'
import { AdminPagination } from '../../../../components/common/AdminPagination'
import { AppDialog } from '../../../../components/common/AppDialog'
import { MerchantPlaceIdentitySummary } from '../../common/components/MerchantPlaceIdentitySummary'
import { useMerchantPlaceIdentity } from '../../store/hooks/useMerchantPlaceIdentity'
import { useMerchantPlaceReverification } from '../hooks/useMerchantPlaceReverification'
import type {
  MerchantPlaceReverificationRequest,
  MerchantPlaceReverificationStatus,
} from '../../store/types/merchantStore.types'
import * as Store from '../../common/components/MerchantSurface.styles'
import * as S from '../../common/components/MerchantWorkspace.styles'

const STATUS: Record<MerchantPlaceReverificationStatus, { label: string; tone: 'draft' | 'published' | 'closed' }> = {
  REQUESTED: { label: '응답 대기', tone: 'draft' },
  RESPONDED: { label: '응답 제출', tone: 'published' },
  COMPLETED: { label: '완료', tone: 'published' },
  CANCELED: { label: '취소', tone: 'closed' },
  EXPIRED: { label: '기한 만료', tone: 'closed' },
}

function formatDateTime(value: string | null) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function MerchantPlaceReverificationPage() {
  const navigate = useNavigate()
  const { logout, user } = useAuth()
  const reverification = useMerchantPlaceReverification({ persistActionError: true })
  const [selectedRequest, setSelectedRequest] = useState<MerchantPlaceReverificationRequest | null>(null)
  const [responseNote, setResponseNote] = useState('')
  const [formError, setFormError] = useState('')
  const protection = useUnsavedChanges(Boolean(selectedRequest) && responseNote !== '', reverification.respondingRequestId !== null)
  const formId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const identity = useMerchantPlaceIdentity([...new Set([
    ...reverification.requests.map(request => request.placeId),
    ...(selectedRequest ? [selectedRequest.placeId] : []),
  ])])

  const handleLogout = () => {
    void logout()
    navigate('/login', { replace: true })
  }

  const closeResponseModal = (force = false) => {
    if (!force && reverification.respondingRequestId !== null) return
    const close = () => {
      protection.markClean()
      setSelectedRequest(null)
      setResponseNote('')
      setFormError('')
    }
    if (force) close()
    else protection.request(close)
  }

  const openResponseModal = (request: MerchantPlaceReverificationRequest) => {
    reverification.clearActionError()
    setSelectedRequest(request)
    setResponseNote('')
    setFormError('')
  }

  const submitResponse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedRequest || reverification.respondingRequestId !== null) return
    if (!responseNote.trim()) {
      setFormError('응답 내용을 입력해주세요.')
      return
    }
    const next = await reverification.submitResponse(selectedRequest, responseNote)
    if (next) closeResponseModal(true)
  }

  if (reverification.status === 'error') {
    return <Store.Page><Store.Header><Store.BrandLogo src={`${import.meta.env.BASE_URL}pingdom-logo.png`} alt="PingDom" /><Store.LogoutButton type="button" onClick={handleLogout}>로그아웃</Store.LogoutButton></Store.Header><Store.Content><Store.PageIntro><div><Store.PageTitle ref={headingRef} tabIndex={-1}>정보 재확인</Store.PageTitle></div></Store.PageIntro><Store.Notice $tone="error" role="alert"><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{reverification.errorMessage}</Store.Notice><div style={{ marginTop: 16 }}><Store.RetryButton type="button" onClick={() => void reverification.fetchRequests(1, true)}>다시 시도</Store.RetryButton></div></Store.Content></Store.Page>
  }

  return <Store.Page><Store.Header><Store.BrandLogo src={`${import.meta.env.BASE_URL}pingdom-logo.png`} alt="PingDom" /><Store.HeaderUser><Store.AccountIcon aria-hidden="true">storefront</Store.AccountIcon><strong>{user?.username || '상점주'}</strong><Store.LogoutButton type="button" onClick={handleLogout}>로그아웃</Store.LogoutButton></Store.HeaderUser></Store.Header><Store.Content><Store.PageIntro><div><Store.PageTitle ref={headingRef} tabIndex={-1}>정보 재확인</Store.PageTitle><Store.PageDescription>관리자가 요청한 장소 정보 재확인을 확인하고 응답을 제출합니다.</Store.PageDescription></div><S.HeaderActions><S.HeaderButton type="button" disabled={reverification.isLoading || reverification.respondingRequestId !== null} onClick={() => void reverification.fetchRequests(reverification.pageInfo.page)}>새로고침</S.HeaderButton></S.HeaderActions></Store.PageIntro>
    {reverification.sectionErrorMessage ? <Store.Notice $tone="error" role="alert" style={{ marginBottom: 16 }}><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{reverification.sectionErrorMessage}</Store.Notice> : null}
    {!selectedRequest && reverification.actionErrorMessage ? <Store.Notice $tone="error" role="alert" style={{ marginBottom: 16 }}><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{reverification.actionErrorMessage}</Store.Notice> : null}
    {reverification.successMessage ? <Store.Notice $tone="success" role="status" style={{ marginBottom: 16 }}><Store.NoticeIcon aria-hidden="true">check_circle</Store.NoticeIcon>{reverification.successMessage}</Store.Notice> : null}
    {reverification.status === 'loading' || reverification.isLoading ? <Store.LoadingSummary aria-label="장소 정보 재확인 요청을 불러오는 중"><Store.Skeleton $height={420} /></Store.LoadingSummary> : <S.Panel><S.PanelHeader><div><S.PanelTitle>재확인 요청 목록</S.PanelTitle><S.PanelDescription>응답 대기 상태의 요청에만 응답 내용을 제출할 수 있습니다.</S.PanelDescription></div></S.PanelHeader><S.ResultMeta>총 {reverification.pageInfo.totalCount.toLocaleString()}건</S.ResultMeta>{reverification.requests.length === 0 ? <S.Empty>현재 확인할 재확인 요청이 없습니다.</S.Empty> : <S.CampaignList>{reverification.requests.map((request) => {
      const status = STATUS[request.status]
      return <S.CampaignItem as="div" key={request.requestId} $selected={false}>
        <S.CampaignTop><S.CampaignTitle>요청 #{request.requestId}</S.CampaignTitle><S.StatusBadge $tone={status.tone}>{status.label}</S.StatusBadge></S.CampaignTop>
        <MerchantPlaceIdentitySummary placeId={request.placeId} identity={identity.places[request.placeId]} onRetry={identity.retry} disabled={reverification.respondingRequestId !== null} />
        <S.CampaignMeta>요청 사유: {request.reason}</S.CampaignMeta><S.CampaignMeta>요청 {formatDateTime(request.requestedAt)} · 응답 기한 {formatDateTime(request.dueAt)}</S.CampaignMeta>
        {request.responseNote ? <S.CampaignMeta>제출한 응답: {request.responseNote}</S.CampaignMeta> : null}
        {request.status === 'REQUESTED' ? <S.FormActions><S.ActionButton type="button" disabled={reverification.respondingRequestId !== null} $variant="primary" onClick={() => openResponseModal(request)}>응답 작성</S.ActionButton></S.FormActions> : null}
      </S.CampaignItem>
    })}</S.CampaignList>}{reverification.pageInfo.totalPages > 1 ? <AdminPagination ariaLabel="장소 정보 재확인 요청 목록 페이지네이션" page={reverification.pageInfo.page} totalPages={reverification.pageInfo.totalPages} hasNext={reverification.pageInfo.hasNext} disabled={reverification.isLoading} onPageChange={(nextPage) => void reverification.fetchRequests(nextPage)} /> : null}</S.Panel>}
  </Store.Content>{selectedRequest ? <AppDialog title="재확인 요청 응답" description="요청 사유와 응답 기한을 확인한 뒤 작성해주세요." isDismissible={reverification.respondingRequestId === null} fallbackFocusRef={headingRef} onClose={() => closeResponseModal()}
    footer={<>
      <S.ActionButton type="button" disabled={reverification.respondingRequestId !== null} onClick={() => closeResponseModal()}>취소</S.ActionButton>
      <S.ActionButton type="submit" form={formId} disabled={reverification.respondingRequestId !== null} $variant="primary">{reverification.respondingRequestId === selectedRequest.requestId ? '제출 중' : '응답 제출'}</S.ActionButton>
    </>}>
    <MerchantPlaceIdentitySummary placeId={selectedRequest.placeId} identity={identity.places[selectedRequest.placeId]} onRetry={identity.retry} disabled={reverification.respondingRequestId !== null} />
    <S.ReadonlyNotice>요청 #{selectedRequest.requestId} · 요청 사유: {selectedRequest.reason}<br />응답 기한: {formatDateTime(selectedRequest.dueAt)}</S.ReadonlyNotice>
    <S.Form id={formId} onSubmit={submitResponse}>
      <S.Field $wide>응답 내용<S.Textarea value={responseNote} maxLength={1000} disabled={reverification.respondingRequestId !== null} onChange={(event) => setResponseNote(event.target.value)} /></S.Field>
      {formError ? <S.FormError role="alert">{formError}</S.FormError> : null}
    </S.Form>
    {reverification.actionErrorMessage ? <Store.Notice $tone="error" role="alert"><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{reverification.actionErrorMessage}</Store.Notice> : null}
  </AppDialog> : null}</Store.Page>
}

export default MerchantPlaceReverificationPage
