import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import pingdyLogo from '../assets/pingdy.svg'
import { AssistantTransportError, sendAssistantMessage } from '../api/assistantApi'
import { CHAT_INPUT_LIMIT, ChatProtocolError, prepareUserText, runChatTurn, type ChatTurn } from '../model/chatProtocol'
import { executeAssistantTool, getAssistantMenu, getAssistantPrompt, getAssistantTools, type AssistantDetail, type AssistantRole } from '../model/assistantTools'
import { AssistantReplyText } from './AssistantReplyText'
import {
  Button, ChatOptions, Composer, Dialog, ErrorText, Facts, Form, Header, Hints, InputLabel,
  Launcher, LauncherAnchor, LauncherHint, MoreButton, NewChatButton, OptionsPanel, Pending,
  MessageBubble, SendButton, StarterSuggestions, Transcript, TypingDots,
} from './PingDomAssistant.styles'

const examples = {
  ADMIN: ['심사 대기 몇 건이야?', '이 신청 요약해줘', '커뮤니티 신고 화면 열어줘'],
  MERCHANT_OWNER: ['승인 대기 예약 몇 건이야?', '이 예약 요약해줘', '쿠폰은 어디서 만들어?'],
}
type DisplayTurn = ChatTurn & { id: number }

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

export function PingDomAssistant({ role, selectedPlaceId, readDetail }: {
  role: AssistantRole; selectedPlaceId: number | null; readDetail: () => AssistantDetail | null
}) {
  const [history, setHistory] = useState<DisplayTurn[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<{ id: number; text: string } | null>(null)
  const pendingText = pending?.text ?? ''
  const [error, setError] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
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

  useLayoutEffect(() => () => {
    inFlight.current?.controller.abort()
    inFlight.current = null
  }, [])
  useLayoutEffect(() => { if (isOpen) textarea.current?.focus() }, [isOpen])
  useLayoutEffect(() => { if (optionsOpen) newChatButton.current?.focus() }, [optionsOpen])
  useLayoutEffect(() => {
    if (isOpen && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [isOpen, history, pendingText, error])
  useLayoutEffect(() => {
    if (!isOpen) return
    function handleOutsideClick(event: MouseEvent) {
      const widget = anchor.current
      if (!widget) return
      const path = event.composedPath()
      if (options.current && !path.includes(options.current)) setOptionsOpen(false)
      if (path.includes(widget)) return
      cancel()
      setIsOpen(false)
    }
    document.addEventListener('click', handleOutsideClick, true)
    return () => document.removeEventListener('click', handleOutsideClick, true)
  }, [isOpen])

  function cancel() {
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
    cancel()
    setOptionsOpen(false)
    setHistory([])
    setDraft('')
    setError('')
    textarea.current?.focus()
  }

  async function submit(value: string, source: 'composer' | 'suggestion' = 'composer') {
    if (inFlight.current) return
    let text: string
    try { text = prepareUserText(value) } catch (error) { setError(errorCopy(error)); return }
    const turn = { controller: new AbortController(), submittedDraft: source === 'composer' ? value : undefined }
    const detail = readDetail()
    const id = ++sequence.current
    inFlight.current = turn
    setError('')
    if (turn.submittedDraft !== undefined) setDraft('')
    setPending({ id, text })
    try {
      const answer = await runChatTurn({
        history, userText: text, system: getAssistantPrompt(role), tools: getAssistantTools(role),
        signal: turn.controller.signal, send: sendAssistantMessage,
        execute: (tool, input, signal) => executeAssistantTool({ role, selectedPlaceId, detail, tool, input, signal }),
      })
      if (inFlight.current !== turn) return
      setHistory(previous => [...previous.slice(-9), { ...answer, id }])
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
      {turn.targets.map(key => {
        const menu = getAssistantMenu(role, key)
        return menu && <Link key={key} to={menu.path} onClick={dismiss}>{menu.label} 열기</Link>
      })}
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
            <NewChatButton ref={newChatButton} type="button" onClick={startNewChat}><AssistantIcon name="new-chat" />새 채팅</NewChatButton>
          </OptionsPanel>
        </ChatOptions>
      </Header>
      <Transcript ref={transcript} role="log" aria-label="핑덤 AI 대화">
        {!history.length && <StarterSuggestions role="group" aria-label="추천 질문">
          {examples[role].map(example => <Button type="button" key={example} disabled={Boolean(pendingText)}
            onClick={() => { void submit(example, 'suggestion') }}>{example}</Button>)}
        </StarterSuggestions>}
        {messages}
        {visiblePending && <Pending role="status"><TypingDots aria-hidden="true"><span /><span /><span /></TypingDots>답변을 준비하고 있어요.</Pending>}
        {error && <ErrorText role="alert">{error}</ErrorText>}
      </Transcript>
      <Form onSubmit={event => { event.preventDefault(); void submit(draft) }}>
        <InputLabel htmlFor={inputId}>질문</InputLabel>
        <Composer>
          <textarea ref={textarea} id={inputId} aria-describedby={hintId} maxLength={CHAT_INPUT_LIMIT} rows={1}
            value={draft} onChange={event => setDraft(event.target.value)} readOnly={Boolean(pendingText)}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
              event.preventDefault()
              if (!pendingText && draft.trim()) event.currentTarget.form?.requestSubmit()
            }}
            placeholder="업무에 대해 물어보세요" />
          {pendingText
            ? <SendButton key="cancel" type="button" aria-label="요청 취소" title="요청 취소" onClick={event => {
              event.preventDefault()
              cancel()
              textarea.current?.focus()
            }}><AssistantIcon name="stop" /></SendButton>
            : <SendButton key="send" type="submit" aria-label="보내기" title="보내기" disabled={!draft.trim()}><AssistantIcon name="send" /></SendButton>}
        </Composer>
        <Hints id={hintId}>질문과 조회에 필요한 일부 정보가 AI로 전송됩니다. 개인정보는 입력하지 마세요.</Hints>
      </Form>
    </Dialog>
  </LauncherAnchor>
}
