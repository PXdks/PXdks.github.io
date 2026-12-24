// 评论区轻量富文本渲染：**加粗**、*斜体*、~~删除线~~、`代码`、[文字](https://链接)、
// 行首 `> 引用`、`- 列表`、`---` 分割线与 emoji。
// 所有用户文本均作为 VNode 的字符串子节点传入（由 Vue 自动转义），不使用 innerHTML，
// 链接协议严格限制 http/https，杜绝 XSS 与 javascript: 链接。
const EMOJI_SRC = '(?:\\p{Extended_Pictographic}|[\\u2600-\\u27bf])(?:\\uFE0F|\\u200D(?:\\p{Extended_Pictographic}|[\\u2600-\\u27bf]))*(?:\\p{Emoji_Modifier})?'
const TOKEN_RE = new RegExp(
  '(`([^`\\n]+)`)|(\\*\\*([^*\\n]+)\\*\\*)|(~~([^~\\n]+)~~)|(\\*([^*\\n]+)\\*)|(\\[([^\\]\\n]{1,80})\\]\\((https?:\\/\\/[^\\s()<>]{1,500})\\))|(' + EMOJI_SRC + ')',
  'gu'
)
const LEGACY_SHORTCODE = /(\[(sad|tear)\])/gi
const SHORTCODE_MAP = { '[sad]': '😔', '[tear]': '😢' }
const QUOTE_RE = /^>\s?/
const LIST_RE = /^\s*-\s+/
const HR_RE = /^\s*(?:---|\*\*\*)\s*$/

function normalizeShortcodes (text) {
  return String(text || '').replace(LEGACY_SHORTCODE, m => SHORTCODE_MAP[m.toLowerCase()] || m)
}

export function isEmojiOnly (text) {
  const raw = normalizeShortcodes(text).replace(/\s+/g, '')
  if (!raw) return false
  const re = new RegExp('^(' + EMOJI_SRC + '){1,6}$', 'u')
  return re.test(raw)
}

function renderInline (h, raw) {
  const children = []
  let last = 0
  let m

  TOKEN_RE.lastIndex = 0
  while ((m = TOKEN_RE.exec(raw)) !== null) {
    if (m.index > last) children.push(raw.slice(last, m.index))
    if (m[1]) {
      children.push(h('code', { class: 'cc-md-code' }, [m[2]]))
    } else if (m[3]) {
      children.push(h('strong', { class: 'cc-md-strong' }, [m[4]]))
    } else if (m[5]) {
      children.push(h('del', { class: 'cc-md-del' }, [m[6]]))
    } else if (m[7]) {
      children.push(h('em', { class: 'cc-md-em' }, [m[8]]))
    } else if (m[9]) {
      children.push(h('a', {
        class: 'cc-md-link',
        attrs: {
          href: m[11],
          target: '_blank',
          rel: 'noopener noreferrer nofollow'
        }
      }, [m[10]]))
    } else if (m[12]) {
      children.push(h('span', { class: 'cc-inline-emo' }, [m[12]]))
    }
    last = m.index + m[0].length
  }
  if (last < raw.length) children.push(raw.slice(last))
  return children.length ? children : ['']
}

function renderLinesWithBreaks (h, lines) {
  const out = []
  lines.forEach((line, i) => {
    if (i > 0) out.push('\n')
    out.push(...renderInline(h, line))
  })
  return out
}

export default {
  name: 'CcRichText',
  props: {
    text: {
      type: String,
      default: ''
    },
    tag: {
      type: String,
      default: 'div'
    }
  },
  render (h) {
    const raw = normalizeShortcodes(this.text)
    const lines = raw.split('\n')
    const blocks = []
    let para = null
    let quote = null
    let list = null

    const flushPara = () => {
      if (para && para.length) {
        const trimmed = para.slice()
        while (trimmed.length > 1 && !trimmed[0]) trimmed.shift()
        while (trimmed.length > 1 && !trimmed[trimmed.length - 1]) trimmed.pop()
        blocks.push(h('p', { class: 'cc-md-p' }, renderLinesWithBreaks(h, trimmed)))
      }
      para = null
    }
    const flushQuote = () => {
      if (quote && quote.length) {
        blocks.push(h('blockquote', { class: 'cc-md-quote' }, renderLinesWithBreaks(h, quote)))
      }
      quote = null
    }
    const flushList = () => {
      if (list && list.length) {
        blocks.push(h('ul', { class: 'cc-md-list' }, list.map(item => h('li', { key: item.__k }, renderInline(h, item.text)))))
      }
      list = null
    }

    lines.forEach((line, idx) => {
      if (QUOTE_RE.test(line)) {
        flushPara()
        flushList()
        if (!quote) quote = []
        quote.push(line.replace(QUOTE_RE, ''))
      } else if (LIST_RE.test(line)) {
        flushPara()
        flushQuote()
        if (!list) list = []
        list.push({ __k: idx, text: line.replace(LIST_RE, '') })
      } else if (HR_RE.test(line)) {
        flushPara()
        flushQuote()
        flushList()
        blocks.push(h('hr', { class: 'cc-md-hr' }))
      } else {
        flushQuote()
        flushList()
        if (!para) para = []
        para.push(line)
      }
    })
    flushPara()
    flushQuote()
    flushList()

    if (!blocks.length) blocks.push('')
    return h(this.tag, { attrs: this.$attrs }, blocks)
  }
}
