import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const LETTER_MS = 22
const MAX_REVEAL_MS = 2200
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko') : null

export function AssistantReplyText({ text }: { text: string }) {
  const [visibleText, setVisibleText] = useState(() => window.matchMedia(REDUCED_MOTION).matches ? text : '')
  const paragraph = useRef<HTMLParagraphElement>(null)
  const followScroll = useRef(false)
  const typing = visibleText !== text

  useLayoutEffect(() => {
    const log = paragraph.current?.closest('[role="log"]')
    if (log && followScroll.current) log.scrollTop = log.scrollHeight
    followScroll.current = false
  }, [visibleText])

  useEffect(() => {
    if (!typing) return
    const letters = segmenter ? Array.from(segmenter.segment(text), item => item.segment) : Array.from(text)
    const duration = Math.min(MAX_REVEAL_MS, letters.length * LETTER_MS)
    const start = performance.now()
    const preference = window.matchMedia(REDUCED_MOTION)
    let frame = 0
    let shown = 0
    let prefix = ''

    function reveal(now: number) {
      const count = preference.matches ? letters.length
        : Math.min(letters.length, Math.max(1, Math.floor((now - start) / duration * letters.length)))
      if (count > shown) {
        const log = paragraph.current?.closest('[role="log"]')
        followScroll.current = Boolean(log && log.scrollHeight - log.scrollTop - log.clientHeight < 32)
        prefix += letters.slice(shown, count).join('')
        shown = count
        setVisibleText(prefix)
      }
      if (count < letters.length) frame = requestAnimationFrame(reveal)
    }
    frame = requestAnimationFrame(reveal)
    return () => cancelAnimationFrame(frame)
  }, [text, typing])

  return <p ref={paragraph} aria-live={typing ? 'off' : undefined}>{visibleText}</p>
}
