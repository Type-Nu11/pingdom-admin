type InlineStyle = 'text' | 'strong' | 'em' | 'code'
export type ReplyInline = { style: InlineStyle; value: string }
export type ReplyBlock =
  | { type: 'paragraph' | 'heading' | 'quote'; content: ReplyInline[] }
  | { type: 'list'; ordered: boolean; start: number; items: ReplyInline[][] }

// Scope this to chat formatting: no embedded HTML, images, or executable links.
const inlinePattern = /\\([\\*_#>\x60])|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|\*([^*\n]+?)\*|\x60([^\x60\n]+?)\x60/gu
const headingPattern = /^#{1,6}[ \t]+(.+)$/u
const quotePattern = /^>[ \t]+(.+)$/u
const listPattern = /^(?:([-+*])|(\d{1,9})[.)])[ \t]+(.+)$/u

function parseInline(value: string): ReplyInline[] {
  const result: ReplyInline[] = []
  let cursor = 0
  for (const match of value.matchAll(inlinePattern)) {
    const index = match.index
    if (index > cursor) result.push({ style: 'text', value: value.slice(cursor, index) })
    const [, escaped, bold, underlineBold, italic, code] = match
    result.push({ style: escaped ? 'text' : bold || underlineBold ? 'strong' : italic ? 'em' : 'code',
      value: escaped ?? bold ?? underlineBold ?? italic ?? code })
    cursor = index + match[0].length
  }
  if (cursor < value.length) result.push({ style: 'text', value: value.slice(cursor) })
  return result
}

export function parseReplyMarkdown(text: string): ReplyBlock[] {
  const blocks: ReplyBlock[] = []
  let lines: string[] = []
  let list: Extract<ReplyBlock, { type: 'list' }> | undefined
  const flush = () => {
    if (lines.length) { blocks.push({ type: 'paragraph', content: parseInline(lines.join('\n')) }); lines = [] }
    list = undefined
  }

  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim()
    if (!line) { flush(); continue }
    const heading = headingPattern.exec(line)
    const quote = quotePattern.exec(line)
    const item = listPattern.exec(line)
    if (heading || quote) {
      flush()
      blocks.push({ type: heading ? 'heading' : 'quote', content: parseInline((heading ?? quote)![1]) })
    } else if (item) {
      const ordered = item[2] !== undefined
      if (!list || list.ordered !== ordered) {
        flush()
        list = { type: 'list', ordered, start: ordered ? Number(item[2]) : 1, items: [] }
        blocks.push(list)
      }
      list.items.push(parseInline(item[3]))
    } else {
      if (list) flush()
      lines.push(line)
    }
  }
  flush()
  return blocks
}
