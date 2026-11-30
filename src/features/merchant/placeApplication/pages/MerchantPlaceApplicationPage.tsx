import { AccessibleTabList } from '../../../../components/common/AccessibleTabList'
import { InlineExample } from '../../../../components/common/Text.styles'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useUnsavedChanges, useUnsavedNavigation } from '../../../../hooks/useUnsavedChanges'
import { useNavigate } from 'react-router-dom'
import { AttachmentTypeDropdown } from '../../common/components/AttachmentTypeDropdown'
import { MerchantConfirmationDialog } from '../../common/components/MerchantConfirmationDialog'
import { useAuth } from '../../../../hooks/useAuth'
import { useMerchantPlaceApplications } from '../hooks/useMerchantPlaceApplications'
import type {
  MerchantPlaceApplication,
  MerchantPlaceApplicationAttachment,
  MerchantPlaceApplicationRequest,
  MerchantPlaceApplicationStatus,
  MerchantPlaceSearchItem,
} from '../types/merchantPlaceApplication.types'
import * as Store from '../../common/components/MerchantSurface.styles'
import * as S from './MerchantPlaceApplicationPage.styles'

const STATUS: Record<MerchantPlaceApplicationStatus, { label: string; tone: 'draft' | 'pending' | 'active' | 'danger' | 'neutral' }> = {
  DRAFT: { label: '작성 중', tone: 'draft' },
  PENDING: { label: '심사 대기', tone: 'pending' },
  APPROVED: { label: '승인', tone: 'active' },
  REJECTED: { label: '반려', tone: 'danger' },
  COMPLETED: { label: '승인 완료', tone: 'active' },
  CANCELED: { label: '취소', tone: 'neutral' },
}

const E164_PHONE_PATTERN = /^\+[1-9]\d{7,14}$/

const ATTACHMENT_DOCUMENT_LABELS: Record<MerchantPlaceApplicationAttachment['documentType'], string> = {
  BUSINESS_REGISTRATION: '사업자등록증',
  IDENTITY_DOCUMENT: '신분증',
  REPRESENTATIVE_IMAGE: '대표 이미지',
}

const ATTACHMENT_DOCUMENT_OPTIONS: Array<{ value: MerchantPlaceApplicationAttachment['documentType']; label: string }> = [
  { value: 'BUSINESS_REGISTRATION', label: ATTACHMENT_DOCUMENT_LABELS.BUSINESS_REGISTRATION },
  { value: 'IDENTITY_DOCUMENT', label: ATTACHMENT_DOCUMENT_LABELS.IDENTITY_DOCUMENT },
  { value: 'REPRESENTATIVE_IMAGE', label: ATTACHMENT_DOCUMENT_LABELS.REPRESENTATIVE_IMAGE },
]

function formatDate(value: string | null) {
  if (!value) return '날짜 없음'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(date).replace(/\. /g, '.').replace('.', '')
}

function canEdit(application: MerchantPlaceApplication | null) {
  return !application || application.status === 'DRAFT'
}

function normalizeE164Phone(value: string) {
  return value.trim().replace(/[\s-]/g, '')
}

function formatFileSize(value: number) {
  if (!Number.isFinite(value) || value < 1) return '크기 정보 없음'
  if (value < 1024) return `${value}B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)}KB`
  return `${(value / (1024 * 1024)).toFixed(1)}MB`
}

function ApplicationForm({
  application,
  profile,
  suggestions,
  isSearching,
  activeAction,
  onSearch,
  onResetSearch,
  onSave,
  onSubmit,
  onReopen,
  onCancel,
  onUpload,
  onDelete,
  onReorder,
}: {
  application: MerchantPlaceApplication | null
  profile: ReturnType<typeof useMerchantPlaceApplications>['profile']
  suggestions: MerchantPlaceSearchItem[]
  isSearching: boolean
  activeAction: ReturnType<typeof useMerchantPlaceApplications>['activeAction']
  onSearch: (keyword: string) => void
  onResetSearch: () => void
  onSave: (applicationId: number | null, request: MerchantPlaceApplicationRequest) => Promise<MerchantPlaceApplication | null>
  onSubmit: (applicationId: number) => Promise<MerchantPlaceApplication | null>
  onReopen: (applicationId: number) => Promise<MerchantPlaceApplication | null>
  onCancel: (applicationId: number) => Promise<MerchantPlaceApplication | null>
  onUpload: (applicationId: number, documentType: MerchantPlaceApplicationAttachment['documentType'], file: File) => Promise<unknown>
  onDelete: (applicationId: number, attachmentId: number) => Promise<unknown>
  onReorder: (applicationId: number, attachmentIds: number[]) => Promise<unknown>
}) {
  const hasExistingAttachments = (application?.attachments.length ?? 0) > 0
  const editable = canEdit(application)
  const canSubmitExistingAttachments = application?.status === 'DRAFT' && hasExistingAttachments
  const activeBusinessName = profile?.status === 'ACTIVE' && profile.businessName.trim()
    ? profile.businessName.trim()
    : null
  const hasBusinessNameMismatch = Boolean(
    activeBusinessName
    && application?.businessName.trim()
    && application.businessName.trim() !== activeBusinessName,
  )
  const [legalName, setLegalName] = useState(application?.legalName ?? '')
  const [businessName, setBusinessName] = useState(activeBusinessName ?? application?.businessName ?? '')
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState('')
  const [displayName, setDisplayName] = useState(application?.merchantDisplayName ?? '')
  const [email, setEmail] = useState(application?.merchantContactEmail ?? '')
  const [phone, setPhone] = useState(application?.merchantContactPhone ?? '')
  const [description, setDescription] = useState(application?.merchantDescription ?? '')
  const [reason, setReason] = useState(application?.claimReason ?? '')
  const [keyword, setKeyword] = useState('')
  const [selectedPlace, setSelectedPlace] = useState<MerchantPlaceSearchItem | null>(
    application?.existingPlaceId
      ? { id: application.existingPlaceId, name: application.placeName ?? `장소 #${application.existingPlaceId}`, englishName: null, address: '', roadAddress: null, category: '', operatingStatus: 'OPERATING' }
      : null,
  )
  const [formError, setFormError] = useState('')
  const draft = useSavedDraft(JSON.stringify([legalName, businessName, businessRegistrationNumber, displayName, email, phone, description, reason, selectedPlace?.id]), { enabled: editable, busy: activeAction !== null })
  const [attachmentDocumentType, setAttachmentDocumentType] = useState<MerchantPlaceApplicationAttachment['documentType']>('BUSINESS_REGISTRATION')
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  useUnsavedChanges(editable && Boolean(attachmentFile), editable && activeAction !== null)
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const attachmentInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => onSearch(keyword), 250)
    return () => { window.clearTimeout(timer); onResetSearch() }
  }, [keyword, onSearch, onResetSearch])

  const buildRequest = (): MerchantPlaceApplicationRequest | null => {
    const requestBusinessName = activeBusinessName ?? businessName.trim()

    if (!legalName.trim() || !requestBusinessName || !businessRegistrationNumber.trim() || !displayName.trim() || !email.trim() || !phone.trim()) {
      setFormError('필수 항목을 모두 입력해주세요.')
      return null
    }
    if (!email.includes('@')) {
      setFormError('이메일 형식을 확인해주세요.')
      return null
    }
    const normalizedPhone = normalizeE164Phone(phone)
    if (!E164_PHONE_PATTERN.test(normalizedPhone)) {
      setFormError('연락처는 국가번호를 포함한 국제 형식으로 입력해주세요. 예: +82-10-1234-5678')
      return null
    }
    if (!selectedPlace || !reason.trim()) {
      setFormError('운영할 장소와 신청 사유를 입력해주세요.')
      return null
    }
    setFormError('')
    return {
      applicationType: 'EXISTING_PLACE_CLAIM',
      legalName: legalName.trim(),
      businessName: requestBusinessName,
      businessRegistrationNumber: businessRegistrationNumber.trim(),
      merchantDisplayName: displayName.trim(),
      merchantDescription: description.trim() || null,
      merchantContactEmail: email.trim(),
      merchantContactPhone: normalizedPhone,
      existingPlaceId: selectedPlace.id,
      claimReason: reason.trim(),
    }
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editable || activeAction !== null) return
    const request = buildRequest()
    if (!request) return
    if (await onSave(application?.id ?? null, request)) draft.markSaved()
  }

  const choosePlace = (place: MerchantPlaceSearchItem) => {
    setSelectedPlace(place)
    onResetSearch()
    setKeyword('')
    setFormError('')
  }

  const uploadAttachment = async () => {
    if (!application || !attachmentFile) {
      setFormError('임시 저장 후 업로드할 파일을 선택해주세요.')
      return
    }
    const uploaded = await onUpload(application.id, attachmentDocumentType, attachmentFile)
    if (!uploaded) return
    clearAttachmentFile()
  }

  const clearAttachmentFile = () => {
    setAttachmentFile(null)
    if (attachmentInputRef.current) attachmentInputRef.current.value = ''
  }

  const confirmCancellation = async () => {
    if (!application) return
    const canceled = await onCancel(application.id)
    if (canceled) setIsCancelDialogOpen(false)
  }

  const moveRepresentativeImage = async (attachmentId: number, direction: -1 | 1) => {
    if (!application) return
    const images = application.attachments
      .filter((attachment) => attachment.documentType === 'REPRESENTATIVE_IMAGE')
      .sort((first, second) => first.displayOrder - second.displayOrder)
    const currentIndex = images.findIndex((attachment) => attachment.id === attachmentId)
    const targetIndex = currentIndex + direction
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= images.length) return
    const reordered = [...images]
    ;[reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[currentIndex]]
    await onReorder(application.id, reordered.map((attachment) => attachment.id))
  }

  return (
    <Store.Form onSubmit={save}>
      {application && !editable ? <S.ReadonlyBlock>
        <strong>{STATUS[application.status].label}</strong><br />
        {application.status === 'PENDING' ? '심사 대기 중인 신청서는 수정할 수 없습니다.' : application.status === 'REJECTED' ? '반려 사유를 확인하고 신청서를 다시 열어 내용을 보완해주세요.' : '처리 완료된 신청서입니다.'}
        {application.reviewReason ? <><br />검토 의견: {application.reviewReason}</> : null}
      </S.ReadonlyBlock> : null}
      {hasBusinessNameMismatch ? <Store.Notice $tone="error" role="alert"><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>현재 신청서의 사업자명이 활성 상점주 정보와 달라 승인할 수 없습니다. 신청을 취소한 뒤 현재 사업자명으로 다시 작성해주세요.</Store.Notice> : null}
      <Store.Field>
        법적 성명 (필수)
        <Store.Input value={legalName} maxLength={100} disabled={!editable || activeAction !== null} onChange={(event) => setLegalName(event.target.value)} />
      </Store.Field>
      <Store.Field>
        사업자명 (필수)
        <Store.Input value={activeBusinessName ?? businessName} maxLength={100} disabled={!editable || activeAction !== null || Boolean(activeBusinessName)} onChange={(event) => setBusinessName(event.target.value)} />
        {activeBusinessName ? <S.SearchHint>활성 상점주의 사업자명은 장소 신청에서 변경할 수 없습니다.</S.SearchHint> : null}
      </Store.Field>
      <Store.Field>
        사업자등록번호 (필수)
        <Store.Input value={businessRegistrationNumber} inputMode="numeric" maxLength={30} placeholder={application ? '수정·재신청 시 다시 입력하세요.' : '사업자등록번호를 입력하세요.'} disabled={!editable || activeAction !== null} onChange={(event) => setBusinessRegistrationNumber(event.target.value)} />
      </Store.Field>
      <Store.Field>
        상점주 노출명 (필수)
        <Store.Input value={displayName} maxLength={100} disabled={!editable || activeAction !== null} onChange={(event) => setDisplayName(event.target.value)} />
      </Store.Field>
      <Store.Field>
        연락 이메일 (필수)
        <Store.Input type="email" value={email} maxLength={255} disabled={!editable || activeAction !== null} onChange={(event) => setEmail(event.target.value)} />
      </Store.Field>
      <Store.Field>
        연락처 (필수)
        <Store.Input type="tel" value={phone} inputMode="tel" maxLength={30} placeholder="+82-10-1234-5678" disabled={!editable || activeAction !== null} onChange={(event) => setPhone(event.target.value)} />
        <S.SearchHint>국가번호를 포함해 입력하세요. <InlineExample>예: +82-10-1234-5678</InlineExample></S.SearchHint>
      </Store.Field>
      <Store.Field $wide>
        운영할 장소 (필수)
        <S.SearchWrap>
          <Store.Input value={keyword} placeholder="가게명 또는 주소로 검색" disabled={!editable || activeAction !== null} onChange={(event) => { onResetSearch(); setKeyword(event.target.value) }} />
          {editable && keyword.trim().length >= 2 && (isSearching || suggestions.length > 0) ? <S.SearchResults>{isSearching ? <S.SearchResult type="button" disabled><strong>검색 중</strong></S.SearchResult> : suggestions.map((place) => <S.SearchResult type="button" key={place.id} onClick={() => choosePlace(place)}><strong>{place.name}</strong><span>{place.address} · {place.category}</span></S.SearchResult>)}</S.SearchResults> : null}
        </S.SearchWrap>
        <S.SearchHint>등록된 장소만 선택할 수 있습니다. 이름이 비슷한 경우 주소와 카테고리를 함께 확인해주세요.</S.SearchHint>
        {selectedPlace ? <S.SelectedPlace><span aria-hidden="true">storefront</span><div><strong>{selectedPlace.name}</strong><p>{selectedPlace.address || `장소 ID ${selectedPlace.id}`}{selectedPlace.category ? ` · ${selectedPlace.category}` : ''}</p></div></S.SelectedPlace> : null}
      </Store.Field>
      <Store.Field $wide>
        운영 권한 신청 사유 (필수)
        <Store.Textarea value={reason} maxLength={500} placeholder="해당 장소를 운영하는 근거와 관리 권한을 신청하는 이유를 입력하세요." disabled={!editable || activeAction !== null} onChange={(event) => setReason(event.target.value)} />
        <S.SearchHint>{reason.length}/500</S.SearchHint>
      </Store.Field>
      <Store.Field $wide>
        상점 소개 (선택)
        <Store.Textarea value={description} maxLength={1000} placeholder="방문자에게 보여줄 가게 소개를 입력하세요. 선택 항목입니다." disabled={!editable || activeAction !== null} onChange={(event) => setDescription(event.target.value)} />
        <S.SearchHint>{description.length}/1000</S.SearchHint>
      </Store.Field>
      <S.AttachmentNotice>
        <S.AttachmentHeading>
          <span aria-hidden="true">attach_file</span>
          <div>
            <strong>증빙 파일</strong>
            <p>사업자등록증, 신분증, 대표 이미지를 첨부하세요. 심사 요청 전까지 신청 내용을 수정할 수 있으며 기존 첨부는 유지됩니다.</p>
          </div>
        </S.AttachmentHeading>
        {!application ? <S.AttachmentPending>신청서를 임시 저장한 뒤 증빙 파일을 첨부할 수 있습니다.</S.AttachmentPending> : null}
        {application?.status === 'DRAFT' ? <S.AttachmentUploader>
          <AttachmentTypeDropdown ariaLabel="증빙 파일 종류" value={attachmentDocumentType} options={ATTACHMENT_DOCUMENT_OPTIONS} disabled={activeAction !== null} onChange={setAttachmentDocumentType} />
          <S.FilePicker $hasFile={Boolean(attachmentFile)} $disabled={activeAction !== null}>
            <input ref={attachmentInputRef} type="file" disabled={activeAction !== null} onChange={(event) => setAttachmentFile(event.target.files?.[0] ?? null)} />
            <span aria-hidden="true">{attachmentFile ? 'description' : 'upload_file'}</span>
            <div>
              <strong>{attachmentFile?.name || '증빙 파일 선택'}</strong>
              <small>{attachmentFile ? `${formatFileSize(attachmentFile.size)} · 다시 클릭해 파일 변경` : '업로드할 파일을 선택하세요.'}</small>
            </div>
          </S.FilePicker>
          <S.SecondaryButton type="button" disabled={activeAction !== null || !attachmentFile} onClick={() => void uploadAttachment()}>{activeAction === 'upload' ? '업로드 중' : '파일 추가'}</S.SecondaryButton>
        </S.AttachmentUploader> : null}
        {application?.attachments.length ? <S.AttachmentList>{application.attachments.map((attachment) => <li key={attachment.id}>
          <S.AttachmentFileInfo>
            <span aria-hidden="true">{attachment.documentType === 'REPRESENTATIVE_IMAGE' ? 'image' : 'description'}</span>
            <div><strong>{attachment.originalFilename}</strong><small>{ATTACHMENT_DOCUMENT_LABELS[attachment.documentType]} · {formatFileSize(attachment.fileSize)}</small></div>
          </S.AttachmentFileInfo>
          {application.status === 'DRAFT' ? <S.AttachmentActions>
            <S.SecondaryButton type="button" disabled={activeAction !== null} onClick={() => void onDelete(application.id, attachment.id)}>삭제</S.SecondaryButton>
            {attachment.documentType === 'REPRESENTATIVE_IMAGE' ? <>
              <S.SecondaryButton type="button" aria-label={`${attachment.originalFilename} 순서 위로`} disabled={activeAction !== null} onClick={() => void moveRepresentativeImage(attachment.id, -1)}>위로</S.SecondaryButton>
              <S.SecondaryButton type="button" aria-label={`${attachment.originalFilename} 순서 아래로`} disabled={activeAction !== null} onClick={() => void moveRepresentativeImage(attachment.id, 1)}>아래로</S.SecondaryButton>
            </> : null}
          </S.AttachmentActions> : null}
        </li>)}</S.AttachmentList> : application?.status === 'DRAFT' ? <S.AttachmentEmpty>아직 첨부한 증빙 파일이 없습니다.</S.AttachmentEmpty> : null}
      </S.AttachmentNotice>
      {formError ? <Store.Notice $tone="error" role="alert"><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{formError}</Store.Notice> : null}
      <S.FormActions>
        {editable && draft.isDirty ? <S.SearchHint>변경한 내용을 임시 저장한 뒤 심사를 요청해주세요.</S.SearchHint> : null}
        {application?.status === 'REJECTED' ? <S.SecondaryButton type="button" disabled={activeAction !== null} onClick={() => void onReopen(application.id)}>{activeAction === 'reopen' ? '다시 여는 중' : '신청서 다시 열기'}</S.SecondaryButton> : null}
        {application && (application.status === 'DRAFT' || application.status === 'PENDING') ? <S.DangerButton type="button" disabled={activeAction !== null} onClick={() => setIsCancelDialogOpen(true)}>{activeAction === 'cancel' ? '취소 중' : '신청 취소'}</S.DangerButton> : null}
        {editable ? <S.SecondaryButton type="submit" disabled={activeAction !== null}>{activeAction === 'save' ? '저장 중' : '임시 저장'}</S.SecondaryButton> : null}
        {canSubmitExistingAttachments ? <Store.SaveButton type="button" disabled={activeAction !== null || draft.isDirty} onClick={() => { if (!draft.isDirty && activeAction === null) void onSubmit(application.id) }}>{activeAction === 'submit' ? '제출 중' : '심사 요청'}</Store.SaveButton> : null}
      </S.FormActions>
      {application && isCancelDialogOpen ? <MerchantConfirmationDialog title="운영 장소 신청을 취소할까요?" description="취소한 신청은 심사 대상에서 제외되며 다시 되돌릴 수 없습니다." confirmLabel="신청 취소" isPending={activeAction === 'cancel'} onClose={() => setIsCancelDialogOpen(false)} onConfirm={() => void confirmCancellation()} /> : null}
    </Store.Form>
  )
}

function MerchantPlaceApplicationPage() {
  const navigate = useNavigate()
  const requestTransition = useUnsavedNavigation()
  const { logout, user } = useAuth()
  const claim = useMerchantPlaceApplications()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [newApplicationFormVersion, setNewApplicationFormVersion] = useState(0)
  const [applicationListView, setApplicationListView] = useState<'applications' | 'canceled'>('applications')
  const claimApplications = useMemo(
    () => claim.applications.filter((application) => application.applicationType === 'EXISTING_PLACE_CLAIM'),
    [claim.applications],
  )
  const applications = useMemo(
    () => claimApplications.filter((application) => applicationListView === 'canceled'
      ? application.status === 'CANCELED'
      : application.status !== 'CANCELED'),
    [applicationListView, claimApplications],
  )
  const canceledApplicationCount = claimApplications.length - claimApplications.filter((application) => application.status !== 'CANCELED').length
  const selectedApplication = useMemo(
    () => applications.find((application) => application.id === selectedId) ?? null,
    [applications, selectedId],
  )

  const handleLogout = () => {
    void logout()
    navigate('/login', { replace: true })
  }

  const resetToNewApplication = () => {
    setSelectedId(null)
    setNewApplicationFormVersion((current) => current + 1)
  }

  const refreshApplications = () => {
    resetToNewApplication()
    void claim.fetchApplications()
  }

  const changeApplicationListView = (nextView: 'applications' | 'canceled') => {
    setApplicationListView(nextView)
    resetToNewApplication()
  }

  const startNewApplication = () => {
    setApplicationListView('applications')
    resetToNewApplication()
  }

  if (claim.status === 'error') {
    return <Store.Page><Store.Header><Store.BrandLogo src={`${import.meta.env.BASE_URL}pingdom-logo.png`} alt="PingDom" /><Store.LogoutButton type="button" onClick={handleLogout}>로그아웃</Store.LogoutButton></Store.Header><Store.Content><Store.PageIntro><div><Store.PageTitle>기존 장소 운영 권한 신청</Store.PageTitle></div></Store.PageIntro><Store.Notice $tone="error" role="alert"><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{claim.error}</Store.Notice><div style={{ marginTop: 16 }}><Store.RetryButton type="button" onClick={() => void claim.fetchApplications()}>다시 시도</Store.RetryButton></div></Store.Content></Store.Page>
  }

  return (
    <Store.Page>
      <Store.Header><Store.BrandLogo src={`${import.meta.env.BASE_URL}pingdom-logo.png`} alt="PingDom" /><Store.HeaderUser><Store.AccountIcon aria-hidden="true">storefront</Store.AccountIcon><strong>{claim.profile?.displayName || user?.username || '상점주'}</strong><Store.LogoutButton type="button" onClick={handleLogout}>로그아웃</Store.LogoutButton></Store.HeaderUser></Store.Header>
      <Store.Content>
        <Store.PageIntro><div><Store.PageTitle>기존 장소 운영 권한 신청</Store.PageTitle><Store.PageDescription>이미 등록된 장소를 선택하고 운영 권한을 신청하세요. 승인되면 상점주 권한과 장소 연결이 자동으로 완료됩니다.</Store.PageDescription></div><Store.QuickLinks aria-label="상점주 바로가기"><Store.QuickLink type="button" onClick={() => requestTransition(refreshApplications)}>새로고침</Store.QuickLink></Store.QuickLinks></Store.PageIntro>
        {claim.error ? <Store.Notice $tone="error" role="alert" style={{ marginBottom: 16 }}><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{claim.error}</Store.Notice> : null}
        {claim.actionError ? <Store.Notice $tone="error" role="alert" style={{ marginBottom: 16 }}><Store.NoticeIcon aria-hidden="true">error_outline</Store.NoticeIcon>{claim.actionError}</Store.Notice> : null}
        {claim.successMessage ? <Store.Notice $tone="success" role="status" style={{ marginBottom: 16 }}><Store.NoticeIcon aria-hidden="true">check_circle</Store.NoticeIcon>{claim.successMessage}</Store.Notice> : null}
        <S.Layout>
          <S.Panel>
            <S.PanelHeading><div><S.PanelTitle>신청 내역</S.PanelTitle><S.PanelDescription>제출 후에는 심사 상태와 검토 의견을 확인할 수 있습니다.</S.PanelDescription></div><S.HistoryTabs as={AccessibleTabList} panelId="claim-history-panel" role="tablist" aria-label="운영 장소 신청 내역"><S.HistoryTab type="button" role="tab" aria-selected={applicationListView === 'applications'} $active={applicationListView === 'applications'} onClick={() => { if (applicationListView !== 'applications') requestTransition(() => changeApplicationListView('applications')) }}>신청 내역</S.HistoryTab><S.HistoryTab type="button" role="tab" aria-selected={applicationListView === 'canceled'} $active={applicationListView === 'canceled'} onClick={() => { if (applicationListView !== 'canceled') requestTransition(() => changeApplicationListView('canceled')) }}>취소 내역 ({canceledApplicationCount})</S.HistoryTab></S.HistoryTabs></S.PanelHeading>
<div id="claim-history-panel" role="tabpanel" aria-labelledby={`claim-history-panel-tab-${applicationListView === 'applications' ? 0 : 1}`} tabIndex={0} style={{ display: 'flex', flexDirection: 'column', gap: 'inherit', minWidth: 0 }}>
            {claim.status === 'loading' ? <Store.Empty>신청 내역을 불러오는 중입니다.</Store.Empty> : applications.length === 0 ? <S.Empty>{applicationListView === 'canceled' ? '취소한 기존 장소 운영 권한 신청이 없습니다.' : '아직 기존 장소 운영 권한 신청이 없습니다. 등록된 장소를 검색해 첫 신청서를 작성하세요.'}</S.Empty> : <S.ApplicationList>{applications.map((application) => <S.ApplicationItem type="button" key={application.id} $selected={application.id === selectedId} onClick={() => { if (selectedId !== application.id) requestTransition(() => setSelectedId(application.id)) }}><S.ApplicationTop><S.ApplicationName>{application.placeName || `장소 #${application.existingPlaceId ?? '-'}`}</S.ApplicationName><S.StatusBadge $tone={STATUS[application.status].tone}>{STATUS[application.status].label}</S.StatusBadge></S.ApplicationTop><S.ApplicationMeta>{application.businessName} · {formatDate(application.updatedAt)}</S.ApplicationMeta></S.ApplicationItem>)}</S.ApplicationList>}
            </div>
            <S.NewApplicationButton type="button" onClick={() => requestTransition(startNewApplication)}>새 운영 장소 신청</S.NewApplicationButton>
          </S.Panel>
          <S.Panel>
            <S.PanelHeading><div><S.PanelTitle>{selectedApplication ? '운영 장소 신청 상세' : '새 운영 장소 신청'}</S.PanelTitle><S.PanelDescription>{selectedApplication ? `신청 번호 #${selectedApplication.id} · 마지막 수정 ${formatDate(selectedApplication.updatedAt)}` : '장소 검색부터 심사 요청까지 한 신청서에서 진행합니다.'}</S.PanelDescription></div>{selectedApplication ? <S.StatusBadge $tone={STATUS[selectedApplication.status].tone}>{STATUS[selectedApplication.status].label}</S.StatusBadge> : null}</S.PanelHeading>
            <ApplicationForm key={selectedApplication?.id ?? `new-${newApplicationFormVersion}`} application={selectedApplication} profile={claim.profile} suggestions={claim.suggestions} isSearching={claim.isSearching} activeAction={claim.activeAction} onSearch={claim.searchPlaces} onResetSearch={claim.resetSearch} onSave={async (id, request) => { const next = await claim.saveApplication(id, request); if (next) setSelectedId(next.id); return next }} onSubmit={claim.submitApplication} onReopen={claim.reopenApplication} onCancel={async (applicationId) => { const canceled = await claim.cancelApplication(applicationId); if (canceled) resetToNewApplication(); return canceled }} onUpload={claim.uploadAttachment} onDelete={claim.deleteAttachment} onReorder={claim.reorderAttachments} />
          </S.Panel>
        </S.Layout>
      </Store.Content>
    </Store.Page>
  )
}

export default MerchantPlaceApplicationPage
import { useSavedDraft } from '../../../../hooks/useSavedDraft'
