import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useUnsavedNavigation } from '../../../hooks/useUnsavedChanges'
import pingdyLogo from '../assets/pingdy.svg'
import { AssistantTransportError, sendAssistantMessage } from '../api/assistantApi'
import { CHAT_INPUT_LIMIT, ChatProtocolError, createLocalChatTurn, prepareUserText, runChatTurn, type ChatTurn, type PlaceChoice } from '../model/chatProtocol'
import { useAssistantPlaceResult, useOpenAssistantPlaceAction } from '../model/AssistantDetailContext'
import { getAssistantMenu, getAssistantMenus, resolveMenuExplanation } from '../model/assistantMenus'
import { findMerchantSwitch, getMerchantSwitchQuery, readOwnedMerchantPlaceIds } from '../model/assistantMerchantSwitch'
import { getNoticeCountScope, isPeriodCountQuestion, readMerchantNoticeCount, unsupportedPeriodReply } from '../model/assistantOperationalReads'
import { getAssistantPlaceAction, getCurrentPlaceStatusLabel, type AssistantPlaceActionTarget } from '../model/assistantPlaceActions'
import { findAssistantPlace } from '../model/assistantPlaces'
import { executeAssistantTool, getAssistantPrompt, getAssistantTools, type AssistantDetail, type AssistantRole } from '../model/assistantTools'
import { AssistantReplyText } from './AssistantReplyText'
import {
  Button, ChatOptions, Composer, Dialog, ErrorText, Facts, Form, Header, Hints, InputLabel,
  Launcher, LauncherAnchor, LauncherHint, MoreButton, NewChatButton, OptionsPanel, Pending,
  MessageBubble, PlaceChoices, SendButton, StarterSuggestions, Transcript, TypingDots,
} from './PingDomAssistant.styles'

const examples = {
  ADMIN: ['상점주 장소 신청 심사 대기 몇 건이야?', '장소 정보 신고 대기 몇 건이야?', '장소 관리 열어줘'],
  MERCHANT_OWNER: ['승인 대기 예약 몇 건이야?', '노출 중인 운영 공지 몇 건이야?', '혜택·쿠폰 화면 열어줘'],
}
const placePath = (id: number) => `/places?placeId=${id}`
const merchantMenuNames = getAssistantMenus('MERCHANT_OWNER').flatMap(menu => [menu.label, ...menu.aliases])
type NavigationTask = {
  destination: string
  fromKey: string
  label: string
  turnId: number
  candidate?: boolean
  placeId?: number
  stayOnScreen?: boolean
  placeAction?: AssistantPlaceActionTarget
}
type DisplayTurn = ChatTurn & { id: number; movementReply?: string; storeChoices?: PlaceChoice[]; placeAction?: AssistantPlaceActionTarget }

function isSameScreen(destination: string, pathname: string, search: string) {
  const [path, query] = destination.split('?')
  if (path !== pathname) return false
  if (!query) return true
  const params = new URLSearchParams(search)
  return [...new URLSearchParams(query)].every(([key, value]) => params.get(key) === value)
}

function errorCopy(error: unknown) {
  if (error instanceof ChatProtocolError) {
    if (error.code === 'sensitive') return '연락처, 이메일, 인증 정보는 빼고 다시 보내주세요.'
    if (error.code === 'input') return '질문을 500자 이내로 입력해주세요.'
    if (error.code === 'limit') return '한 번에 확인할 수 있는 범위를 넘었어요. 질문을 나눠 다시 보내주세요.'
    return '답변 형식이 올바르지 않아 표시하지 못했어요. 질문을 다시 보내주세요.'
  }
  if (error instanceof AssistantTransportError) return {
    session: '로그인 상태를 확인한 뒤 다시 시도해주세요.',
    forbidden: '핑덤 AI를 사용할 권한이 없어요.',
    rate: '요청이 많아요. 잠시 후 다시 시도해주세요.',
    unavailable: '지금은 핑덤 AI에 연결할 수 없어요. 잠시 후 다시 시도해주세요.',
    timeout: '응답이 늦어지고 있어요. 잠시 후 다시 시도해주세요.',
    network: '답변을 받지 못했어요. 연결을 확인하고 다시 시도해주세요.',
  }[error.code]
  return '답변을 받지 못했어요. 잠시 후 다시 시도해주세요.'
}

function PingdyLogo() {
  return <img src={pingdyLogo} width={24} height={24} alt="" />
}

function AssistantIcon({ name }: { name: 'close' | 'more' | 'new-chat' | 'send' | 'stop' }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {name === 'close' ? <path d="m6 6 12 12M18 6 6 18" />
      : name === 'more' ? <g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="12" cy="19" r="1.7" /></g>
      : name === 'new-chat' ? <path d="M20 12a8 8 0 0 1-8 8H4l1.5-3.5A8 8 0 1 1 20 12Zm-8-3v6m-3-3h6" />
      : name === 'send' ? <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
      : <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" />}
  </svg>
}

export function PingDomAssistant({ role, selectedPlaceId, readDetail, switchPlace, initialNotice }: {
  role: AssistantRole; selectedPlaceId: number | null; readDetail: () => AssistantDetail | null
  switchPlace?: (place: PlaceChoice) => void; initialNotice?: string
}) {
  const navigate = useNavigate()
  const requestNavigation = useUnsavedNavigation()
  const location = useLocation()
  const placeResult = useAssistantPlaceResult()
  const openPlaceAction = useOpenAssistantPlaceAction()
  const currentLocationKey = useRef(location.key)
  const [history, setHistory] = useState<DisplayTurn[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<{ id: number; text: string } | null>(null)
  const pendingText = pending?.text ?? ''
  const [error, setError] = useState('')
  const [isOpen, setIsOpen] = useState(Boolean(initialNotice))
  const [switchNotice, setSwitchNotice] = useState(initialNotice)
  const [switchingStore, setSwitchingStore] = useState(false)
  const storeSwitch = useRef<AbortController | null>(null)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [navigationTask, setNavigationTask] = useState<NavigationTask | null>(null)
  const moving = navigationTask !== null || switchingStore
  const loadingPlaceDetail = navigationTask?.placeId !== undefined
    && isSameScreen(navigationTask.destination, location.pathname, location.search)
  const movement = useRef<NavigationTask | null>(null)
  const inFlight = useRef<{ controller: AbortController; submittedDraft?: string } | null>(null)
  const sequence = useRef(0)
  const anchor = useRef<HTMLDivElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const options = useRef<HTMLDivElement>(null)
  const moreButton = useRef<HTMLButtonElement>(null)
  const newChatButton = useRef<HTMLButtonElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const titleId = `${id}-title`
  const inputId = `${id}-input`
  const hintId = `${id}-hint`
  const optionsId = `${id}-options`

  const settleMovement = useCallback((task: NavigationTask, text: string) => {
    if (movement.current !== task) return
    movement.current = null
    setNavigationTask(null)
    setHistory(previous => previous.map(turn => {
      if (turn.id !== task.turnId) return turn
      if (task.candidate) return { ...turn, movementReply: text }
      const question = turn.messages[0]?.content
      return task.placeAction && typeof question === 'string' ? { ...turn, ...createLocalChatTurn(question, text) } : { ...turn, text }
    }))
  }, [])

  useLayoutEffect(() => () => {
    inFlight.current?.controller.abort()
    inFlight.current = null
    movement.current = null
    storeSwitch.current?.abort()
  }, [])
  useLayoutEffect(() => {
    currentLocationKey.current = location.key
    const task = movement.current
    if (!task || navigationTask !== task || (task.fromKey === location.key && !task.stayOnScreen)) return
    const arrived = isSameScreen(task.destination, location.pathname, location.search)
    let reply: string
    if (!arrived) reply = '요청한 화면으로 이동하지 못했어요.'
    else if (task.placeId !== undefined) {
      if (placeResult?.locationKey !== location.key || placeResult.placeId !== task.placeId) return
      if (placeResult.status === 'ready' && task.placeAction) {
        const { action, label } = task.placeAction
        const placeId = task.placeId
        queueMicrotask(() => {
          if (currentLocationKey.current !== location.key || movement.current !== task) return
          const opened = openPlaceAction?.(action, location.key, placeId)
          const success = action === 'map' ? '지도에서 장소 위치를 표시했어요.'
            : `${label}${label.endsWith('창') ? '' : ' 창'}을 열었어요.`
          settleMovement(task, opened ? success
            : '요청한 창을 열지 못했어요. 다른 작업이 진행 중이라면 끝난 뒤 다시 시도해주세요.')
        })
        return
      }
      reply = placeResult.status === 'failed' ? '장소 상세를 불러오지 못했어요. 상세 패널에서 다시 시도해주세요.'
        : task.stayOnScreen ? `이미 ${task.label}을 보고 있어요.`
        : `${task.label}으로 이동했어요.`
    } else reply = `${task.label}으로 이동했어요.`
    queueMicrotask(() => {
      if (currentLocationKey.current === location.key) settleMovement(task, reply)
    })
  }, [location.key, location.pathname, location.search, navigationTask, openPlaceAction, placeResult, settleMovement])
  useLayoutEffect(() => { if (isOpen) textarea.current?.focus() }, [isOpen])
  useLayoutEffect(() => { if (optionsOpen) newChatButton.current?.focus() }, [optionsOpen])
  useLayoutEffect(() => {
    if (isOpen && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [isOpen, history, pendingText, moving, error])
  useLayoutEffect(() => {
    if (!isOpen) return
    function handleOutsideClick(event: MouseEvent) {
      const widget = anchor.current
      if (!widget) return
      const path = event.composedPath()
      if (options.current && !path.includes(options.current)) setOptionsOpen(false)
      if (path.includes(widget)) return
      if (path.some(node => node instanceof Element && node.matches('[aria-modal="true"], dialog:modal'))) return
      cancel()
      setIsOpen(false)
    }
    document.addEventListener('click', handleOutsideClick, true)
    return () => document.removeEventListener('click', handleOutsideClick, true)
  }, [isOpen])

  function cancel() {
    storeSwitch.current?.abort()
    storeSwitch.current = null
    setSwitchingStore(false)
    const request = inFlight.current
    request?.controller.abort()
    inFlight.current = null
    setPending(null)
    const submittedDraft = request?.submittedDraft
    if (submittedDraft !== undefined) setDraft(current => current || submittedDraft)
  }

  function dismiss() {
    cancel()
    setOptionsOpen(false)
    setIsOpen(false)
    launcher.current?.focus()
  }

  function startNewChat() {
    if (movement.current || storeSwitch.current) return
    cancel()
    setOptionsOpen(false)
    setHistory([])
    setSwitchNotice(undefined)
    setDraft('')
    setError('')
    textarea.current?.focus()
  }

  async function startStoreSwitch(place: PlaceChoice, turnId: number) {
    if (!switchPlace || movement.current || storeSwitch.current) return
    const report = (text: string) => setHistory(turns => turns.map(turn => {
      if (turn.id !== turnId) return turn
      if (turn.storeChoices) return { ...turn, movementReply: text }
      const question = turn.messages[0].content
      return { ...turn, ...(typeof question === 'string' ? createLocalChatTurn(question, text) : { text }) }
    }))
    if (place.id === selectedPlaceId) { report(`이미 ${place.name} 매장을 보고 있어요.`); return }
    const controller = new AbortController()
    const fromKey = currentLocationKey.current
    storeSwitch.current = controller
    setSwitchingStore(true)
    const finish = (text: string) => {
      if (storeSwitch.current !== controller || controller.signal.aborted) return
      storeSwitch.current = null
      setSwitchingStore(false)
      report(text)
    }
    try {
      const ids = await readOwnedMerchantPlaceIds(controller.signal)
      if (controller.signal.aborted) return
      if (!ids.includes(place.id)) { finish('현재 계정에 연결된 매장으로만 전환할 수 있어요.'); return }
      if (currentLocationKey.current !== fromKey) { finish('다른 화면으로 이동해서 매장 전환을 취소했어요.'); return }
      requestNavigation(() => {
        if (storeSwitch.current !== controller || controller.signal.aborted) return
        if (currentLocationKey.current !== fromKey) { finish('다른 화면으로 이동해서 매장 전환을 취소했어요.'); return }
        switchPlace(place)
      }, () => finish('매장 전환을 취소했어요.'))
    } catch {
      finish('매장 연결 상태를 확인하지 못했어요. 잠시 후 다시 시도해주세요.')
    }
  }

  function startMovement(task: NavigationTask) {
    if (movement.current) return
    movement.current = task
    if (task.stayOnScreen && task.placeAction) {
      requestNavigation(() => { if (movement.current === task) setNavigationTask(task) },
        () => settleMovement(task, '창 열기를 취소했어요.'))
      return
    }
    setNavigationTask(task)
    if (task.stayOnScreen) return
    requestNavigation(() => {
      if (movement.current !== task) return
      const fail = () => settleMovement(task, '요청한 화면으로 이동하지 못했어요.')
      try { void Promise.resolve(navigate(task.destination)).catch(fail) } catch { fail() }
    }, () => settleMovement(task, '화면 이동을 취소했어요.'))
  }

  async function submit(value: string, source: 'composer' | 'suggestion' = 'composer') {
    if (inFlight.current || movement.current || storeSwitch.current) return
    let text: string
    try { text = prepareUserText(value) } catch (error) { setError(errorCopy(error)); return }
    // The send control is replaced while pending; keep keyboard focus in the chat.
    if (source === 'composer') textarea.current?.focus({ preventScroll: true })
    const turn = { controller: new AbortController(), submittedDraft: source === 'composer' ? value : undefined }
    const detail = readDetail()
    const id = ++sequence.current
    inFlight.current = turn
    setError('')
    if (turn.submittedDraft !== undefined) setDraft('')
    setPending({ id, text })
    try {
      const { pathname, search } = location
      const signal = turn.controller.signal
      const placeAction = role === 'ADMIN' ? getAssistantPlaceAction(text) : undefined
      if (placeAction) {
        const selectedId = pathname === '/places' ? Number(new URLSearchParams(search).get('placeId')) : 0
        const typedId = /^#?\s*(\d+)$/u.exec(placeAction.query)?.[1]
        const result = placeAction.query ? await findAssistantPlace(
          { kind: typedId ? 'id' : 'keyword', query: typedId ?? placeAction.query }, text, signal,
        ) : undefined
        if (inFlight.current !== turn) return
        const match = result?.placeMatch
        const samePage = currentLocationKey.current === location.key
        const placeId = match?.kind === 'open' ? match.place.id
          : !placeAction.query && Number.isSafeInteger(selectedId) && selectedId > 0 ? selectedId : undefined
        const reply = !samePage ? '다른 화면으로 이동해서 창 열기를 취소했어요.'
          : placeId ? ''
          : match?.kind === 'choose' ? '어느 장소에서 열까요? 아래 후보에서 골라주세요.'
          : !placeAction.query ? '먼저 장소 상세를 열거나, 창을 열 장소의 이름이나 ID를 알려주세요.'
          : result?.data.status === 'lookup_failed' ? '장소를 조회하지 못했어요. 잠시 후 다시 시도해주세요.'
          : '장소를 찾지 못했어요. 이름이나 ID를 확인해주세요.'
        setHistory(previous => [...previous.slice(-9), { ...createLocalChatTurn(text, reply || '창 열기를 요청했어요.'),
          text: reply, id, placeAction, placeMatches: samePage && match?.kind === 'choose' ? [match] : undefined }])
        if (samePage && placeId) {
          const destination = placePath(placeId)
          startMovement({ destination, fromKey: location.key, label: placeAction.label, turnId: id, placeId,
            placeAction, stayOnScreen: isSameScreen(destination, pathname, search) })
        }
        return
      }
      const storeQuery = role === 'MERCHANT_OWNER' && switchPlace ? getMerchantSwitchQuery(text, merchantMenuNames) : undefined
      if (storeQuery !== undefined) {
        const result = await findMerchantSwitch(storeQuery, signal)
        if (inFlight.current !== turn) return
        const samePage = currentLocationKey.current === location.key
        const reply = samePage ? result.text : '다른 화면으로 이동해서 매장 전환을 취소했어요.'
        setHistory(previous => [...previous.slice(-9), {
          ...createLocalChatTurn(text, reply || '매장 전환을 요청했어요.'), text: reply, id, storeChoices: samePage ? result.choices : undefined,
        }])
        if (samePage && result.target) void startStoreSwitch(result.target, id)
        return
      }
      const statusLabel = role === 'ADMIN' ? getCurrentPlaceStatusLabel(text) : undefined
      const currentPlace = statusLabel && pathname === '/places' && detail?.role === 'ADMIN'
        && detail.placeId === Number(new URLSearchParams(search).get('placeId')) ? detail : null
      const status = statusLabel && currentPlace?.facts.find(fact => fact.label === statusLabel)
      const statusReply = !statusLabel ? undefined : status ? `현재 열린 장소의 ${statusLabel}: ${status.value}`
        : currentPlace ? `${statusLabel} 정보를 확인할 수 없어요.` : `${statusLabel}를 확인할 장소의 상세 화면을 먼저 열어주세요.`
      const localReply = statusReply ?? resolveMenuExplanation(role, text, pathname, search)
        ?? (isPeriodCountQuestion(text) ? unsupportedPeriodReply : undefined)
      const noticeScope = role === 'MERCHANT_OWNER' ? getNoticeCountScope(text) : undefined
      let answer: ChatTurn
      if (localReply) answer = createLocalChatTurn(text, localReply)
      else if (noticeScope === 'clarify') answer = createLocalChatTurn(text, '노출 중인 공지와 전체 운영 공지 중 어느 쪽을 확인할까요?')
      else if (noticeScope === 'unsupportedStatus') answer = createLocalChatTurn(text, '채팅에서는 노출 중인 공지와 전체 공지 건수를 확인할 수 있어요. 다른 상태의 공지는 운영 공지 화면에서 확인해주세요.')
      else if (noticeScope) {
        const outcome = await readMerchantNoticeCount(noticeScope, selectedPlaceId, signal)
        answer = createLocalChatTurn(text, outcome.approvedReply)
      } else {
        answer = await runChatTurn({
          history, userText: text, system: getAssistantPrompt(role), tools: getAssistantTools(role),
          signal, send: sendAssistantMessage,
          execute: (tool, input, toolSignal) => executeAssistantTool({
            role, selectedPlaceId, detail, tool, input, signal: toolSignal, userText: text, pathname, search,
          }),
        })
      }
      if (inFlight.current !== turn) return
      const [target] = answer.targets
      const menu = answer.targets.length === 1 ? getAssistantMenu(role, target) : undefined
      const [placeMatch] = answer.placeMatches ?? []
      const destinationCount = answer.targets.length + (answer.placeMatches?.length ?? 0)
      const place = placeMatch?.kind === 'open' ? placeMatch.place : undefined
      const destination = destinationCount === 1 ? menu?.path ?? (place ? placePath(place.id) : undefined) : undefined
      const sameScreen = destination && isSameScreen(destination, location.pathname, location.search)
      const screenChanged = currentLocationKey.current !== location.key
      const followDestination = destination && !screenChanged && (!sameScreen || place)
      const replyText = destinationCount > 1 ? '어느 화면으로 이동할까요? 한 곳만 골라주세요.'
        : destination && screenChanged ? '다른 화면으로 이동하셔서 이 요청의 화면 이동을 건너뛰었어요.'
        : followDestination ? ''
        : sameScreen ? `이미 ${menu?.label} 화면에 있어요.`
        : placeMatch?.kind === 'choose' ? (placeMatch.hasMore ? '다른 후보도 있어요. 아래에서 고르거나 장소 이름·주소를 더 자세히 알려주세요.' : '장소가 여러 곳 나왔어요. 상세를 볼 장소를 골라주세요.')
        : answer.text
      setHistory(previous => [...previous.slice(-9), { ...answer, text: replyText, id,
        placeMatches: destinationCount === 1 ? answer.placeMatches : undefined }])
      if (followDestination) {
        startMovement({ destination, fromKey: location.key, label: place ? `${place.name} 상세 화면` : `${menu?.label} 화면`,
          turnId: id, placeId: place?.id, stayOnScreen: Boolean(sameScreen) })
      }
    } catch (error) {
      if (inFlight.current === turn) {
        setError(errorCopy(error))
        const submittedDraft = turn.submittedDraft
        if (submittedDraft !== undefined) setDraft(current => current || submittedDraft)
      }
    } finally {
      if (inFlight.current === turn) { inFlight.current = null; setPending(null) }
    }
  }

  // Keep the outgoing bubble mounted when its answer arrives, so it doesn't animate twice.
  const visiblePending = pending && history.at(-1)?.id !== pending.id ? pending : null
  const messages = history.flatMap(turn => [
    <MessageBubble key={`user-${turn.id}`} $sender="user">{typeof turn.messages[0].content === 'string' ? turn.messages[0].content : ''}</MessageBubble>,
    ...(turn.text ? [<MessageBubble key={`assistant-${turn.id}`} $sender="assistant">
      <AssistantReplyText text={turn.text} />
      {turn.facts.length > 0 && <Facts>{turn.facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</Facts>}
      {turn.storeChoices && <PlaceChoices role="group" aria-label="전환할 매장">
        {turn.storeChoices.map(store => <Button type="button" key={store.id} disabled={Boolean(pendingText || moving)}
          onClick={() => { void startStoreSwitch(store, turn.id) }}>
          {store.name}<small>{store.address}{store.address ? ' · ' : ''}#{store.id}</small>
        </Button>)}
      </PlaceChoices>}
      {role === 'ADMIN' && turn.placeMatches?.[0]?.kind === 'choose' && <PlaceChoices role="group" aria-label="장소 후보">
        {turn.placeMatches[0].places.map(place => <Button type="button" key={place.id} disabled={Boolean(pendingText || moving)}
          onClick={() => {
            const destination = placePath(place.id)
            setHistory(previous => previous.map(item => item.id === turn.id ? { ...item, movementReply: undefined } : item))
            startMovement({ destination, fromKey: location.key, label: `${place.name} 상세 화면`, turnId: turn.id,
              candidate: true, placeId: place.id, placeAction: turn.placeAction,
              stayOnScreen: isSameScreen(destination, location.pathname, location.search) })
          }}>
          {place.name}<small>{place.address} · #{place.id}</small>
        </Button>)}
      </PlaceChoices>}
    </MessageBubble>] : []),
    ...(turn.movementReply ? [<MessageBubble key={`movement-${turn.id}`} $sender="assistant">
      <AssistantReplyText text={turn.movementReply} />
    </MessageBubble>] : []),
  ])
  if (visiblePending) {
    messages.push(<MessageBubble key={`user-${visiblePending.id}`} $sender="user">{visiblePending.text}</MessageBubble>)
  }

  return <LauncherAnchor ref={anchor} onKeyDown={event => {
    if (!isOpen || event.key !== 'Escape' || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    if (optionsOpen) {
      setOptionsOpen(false)
      moreButton.current?.focus()
    } else dismiss()
  }}>
    <Launcher ref={launcher} type="button" aria-label={isOpen ? '핑덤 AI 닫기' : '핑덤 AI'} aria-haspopup="dialog"
      aria-controls={id} aria-expanded={isOpen} onClick={isOpen ? dismiss : () => setIsOpen(true)}>
      {isOpen ? <AssistantIcon name="close" /> : <PingdyLogo />}
    </Launcher>
    {!isOpen && <LauncherHint aria-hidden="true">핑덤 AI</LauncherHint>}
    <Dialog id={id} open={isOpen} inert={!isOpen} aria-labelledby={titleId}>
      <Header>
        <PingdyLogo />
        <h2 id={titleId}>Pingdom AI</h2>
        <ChatOptions ref={options} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOptionsOpen(false)
        }}>
          <MoreButton ref={moreButton} type="button" aria-label="채팅 옵션" aria-controls={optionsId}
            aria-expanded={optionsOpen} onClick={() => setOptionsOpen(open => !open)}><AssistantIcon name="more" /></MoreButton>
          <OptionsPanel id={optionsId} hidden={!optionsOpen}>
            <NewChatButton ref={newChatButton} type="button" disabled={moving} onClick={startNewChat}><AssistantIcon name="new-chat" />새 채팅</NewChatButton>
          </OptionsPanel>
        </ChatOptions>
      </Header>
      <Transcript ref={transcript} role="log" aria-label="핑덤 AI 대화">
        {switchNotice && <MessageBubble $sender="assistant" role="status">{switchNotice}</MessageBubble>}
        {!history.length && !switchNotice && <StarterSuggestions role="group" aria-label="추천 질문">
          {examples[role].map(example => <Button type="button" key={example} disabled={Boolean(pendingText || moving)}
            onClick={() => { void submit(example, 'suggestion') }}>{example}</Button>)}
        </StarterSuggestions>}
        {messages}
        {(moving || visiblePending) && <Pending role="status"><TypingDots aria-hidden="true"><span /><span /><span /></TypingDots>{switchingStore ? '매장 전환 중' : loadingPlaceDetail ? '장소 상세를 불러오는 중' : moving ? '이동 중' : '답변을 준비하고 있어요.'}</Pending>}
        {error && <ErrorText role="alert">{error}</ErrorText>}
      </Transcript>
      <Form onSubmit={event => { event.preventDefault(); void submit(draft) }}>
        <InputLabel htmlFor={inputId}>질문</InputLabel>
        <Composer>
          <textarea ref={textarea} id={inputId} aria-describedby={hintId} maxLength={CHAT_INPUT_LIMIT} rows={1}
            value={draft} onChange={event => setDraft(event.target.value)} readOnly={moving}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
              event.preventDefault()
              if (!pendingText && !moving && draft.trim()) event.currentTarget.form?.requestSubmit()
            }}
            placeholder="업무에 대해 물어보세요" />
          {pendingText
            ? <SendButton key="cancel" type="button" aria-label="요청 취소" title="요청 취소" onClick={event => {
              event.preventDefault()
              cancel()
              textarea.current?.focus()
            }}><AssistantIcon name="stop" /></SendButton>
            : <SendButton key="send" type="submit" aria-label="보내기" title="보내기" disabled={moving || !draft.trim()}><AssistantIcon name="send" /></SendButton>}
        </Composer>
        <Hints id={hintId}>질문과 조회에 필요한 일부 정보가 AI로 전송됩니다. 개인정보는 입력하지 마세요.</Hints>
      </Form>
    </Dialog>
  </LauncherAnchor>
}
