import { createElement, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { parseReplyMarkdown, type ReplyInline } from '../model/replyMarkdown'
import { ReplyBody } from './PingDomAssistant.styles'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const LETTER_MS = 22
const MAX_REVEAL_MS = 2200
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko') : null

function prepareReply(text: string) {
  let length = 0
  const prepareLine = (line: ReplyInline[]) => line.map(({ style, value }) => {
    const letters = segmenter ? Array.from(segmenter.segment(value), item => item.segment) : Array.from(value)
    const start = length
    length += letters.length
    return { style, letters, start }
  })
  const blocks = parseReplyMarkdown(text).map(block => block.type === 'list'
    ? { ...block, items: block.items.map(prepareLine) }
    : { ...block, content: prepareLine(block.content) })
  return { blocks, length }
}

export function AssistantReplyText({ text }: { text: string }) {
  const plan = useMemo(() => prepareReply(text), [text])
  const [progress, setProgress] = useState(() => ({
    text, count: window.matchMedia(REDUCED_MOTION).matches ? plan.length : 0,
  }))
  const visibleCount = progress.text === text ? progress.count : 0
  const body = useRef<HTMLDivElement>(null)
  const followScroll = useRef(false)
  const typing = visibleCount < plan.length

  useLayoutEffect(() => {
    const log = body.current?.closest('[role="log"]')
    if (log && followScroll.current) log.scrollTop = log.scrollHeight
    followScroll.current = false
  }, [visibleCount])

  useEffect(() => {
    if (!typing) return
    const duration = Math.min(MAX_REVEAL_MS, plan.length * LETTER_MS)
    const start = performance.now()
    const preference = window.matchMedia(REDUCED_MOTION)
    let frame = 0
    let shown = 0
    function reveal(now: number) {
      const count = preference.matches ? plan.length
        : Math.min(plan.length, Math.max(1, Math.floor((now - start) / duration * plan.length)))
      if (count > shown) {
        const log = body.current?.closest('[role="log"]')
        followScroll.current = Boolean(log && log.scrollHeight - log.scrollTop - log.clientHeight < 32)
        shown = count
        setProgress({ text, count })
      }
      if (count < plan.length) frame = requestAnimationFrame(reveal)
    }
    frame = requestAnimationFrame(reveal)
    return () => cancelAnimationFrame(frame)
  }, [plan, text, typing])

  function renderLine(line: { style: ReplyInline['style']; letters: string[]; start: number }[]) {
    return line.flatMap<ReactNode>(({ style, letters, start }, index) => {
      if (start >= visibleCount) return []
      const value = letters.slice(0, visibleCount - start).join('')
      return [style === 'text' ? value : createElement(style, { key: index }, value)]
    })
  }

  return <ReplyBody ref={body} aria-live={typing ? 'off' : undefined} data-assistant-reply="">
    {plan.blocks.map((block, index) => {
      if (block.type === 'list') {
        const items = block.items.map((line, key) => {
          const content = renderLine(line)
          return content.length ? <li key={key}>{content}</li> : null
        }).filter(Boolean)
        if (!items.length) return null
        return block.ordered ? <ol key={index} start={block.start}>{items}</ol> : <ul key={index}>{items}</ul>
      }
      const content = renderLine(block.content)
      if (!content.length) return null
      const tag = block.type === 'heading' ? 'h3' : block.type === 'quote' ? 'blockquote' : 'p'
      return createElement(tag, { key: index }, content)
    })}
  </ReplyBody>
}
