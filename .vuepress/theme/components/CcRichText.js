// 评论区轻量富文本渲染：**加粗**、*斜体*、~~删除线~~、`代码`、[文字](https://链接)、![图](https://图片)、
// 行首 `> 引用`、`- 列表`、`---` 分割线、``` 多行代码块（语法高亮 + 行号 + 换行 + 复制）、@昵称胶囊与 emoji。
// 所有用户文本均作为 VNode 的字符串子节点传入（由 Vue 自动转义），不使用 innerHTML，
// 链接与图片协议严格限制 http/https，杜绝 XSS 与 javascript: 链接。
const EMOJI_SRC = '(?:\\p{Extended_Pictographic}|[\\u2600-\\u27bf])(?:\\uFE0F|\\u200D(?:\\p{Extended_Pictographic}|[\\u2600-\\u27bf]))*(?:\\p{Emoji_Modifier})?'
const TOKEN_RE = new RegExp(
  '(`(?<c>[^`\\n]+)`)|(\\*\\*(?<b>[^*\\n]+)\\*\\*)|(~~(?<s>[^~\\n]+)~~)|==(?<mk>[^\\n=]{1,200})==|(\\*(?<i>[^*\\n]+)\\*)|!\\[(?<imgAlt>[^\\]\\n]{0,80})\\]\\((?<imgUrl>https?:\\/\\/[^\\s()<>]{1,500})\\)|\\[(?<lt>[^\\]\\n]{1,80})\\]\\((?<lu>https?:\\/\\/[^\\s()<>]{1,500})\\)|(?<url>https?:\\/\\/[^\\s<>()（）【】\\[\\]"\'，。！？、；：]{4,500})|(?<emo>' + EMOJI_SRC + ')',
  'gu'
)
const MENTION_SCAN_RE = /@([^\s@，。！？、：,!?;:（）()\[\]【】「」“”"'<>]{1,24})/g
const LEGACY_SHORTCODE = /(\[(sad|tear)\])/gi
const SHORTCODE_MAP = { '[sad]': '😔', '[tear]': '😢' }
const QUOTE_RE = /^>\s?/
const LIST_RE = /^\s*-\s+/
const HR_RE = /^\s*(?:---|\*\*\*)\s*$/
const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/
const FENCE_OPEN_RE = /^```([\w+#.-]{0,24})\s*$/
const FENCE_CLOSE_RE = /^```\s*$/

const KW_COMMON = 'const let var function return if else for while do break continue switch case default try catch finally throw new class extends super import export from as async await yield of in typeof instanceof void delete this null undefined true false static final public private protected int long short char float double bool string number boolean self None True False pass elif lambda with is not and or global nonlocal def struct namespace template typename using auto unsigned signed'
const KW_MAP = {
  js: 'const let var function return if else for while do break continue switch case default try catch finally throw new class extends super import export from as async await yield of in typeof instanceof void delete this null undefined true false console log require module exports',
  java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null String System out println',
  c: 'int long short char float double void unsigned signed struct union enum typedef const static extern auto register volatile return if else for while do break continue switch case default sizeof goto NULL true false include define',
  py: 'def return if elif else for while in not and or is None True False import from as class pass break continue try except finally raise with lambda yield global nonlocal async await self print len range str int float list dict set tuple open'
}

function normalizeLang (lang) {
  const l = String(lang || '').toLowerCase().trim()
  if (['js', 'javascript', 'jsx', 'ts', 'typescript', 'tsx', 'vue', 'node'].includes(l)) return 'js'
  if (l === 'java') return 'java'
  if (['c', 'h', 'cpp', 'c++', 'cc', 'cxx', 'hpp', 'cs', 'csharp'].includes(l)) return 'c'
  if (['py', 'python'].includes(l)) return 'py'
  if (['sh', 'bash', 'shell', 'zsh'].includes(l)) return 'sh'
  if (['json'].includes(l)) return 'json'
  if (['html', 'xml', 'svg'].includes(l)) return 'html'
  if (['css', 'scss', 'stylus', 'less'].includes(l)) return 'css'
  if (['sql'].includes(l)) return 'sql'
  return l
}

const KW_SETS = {}
function kwSetFor (norm) {
  if (KW_SETS[norm]) return KW_SETS[norm]
  let words = KW_COMMON
  if (norm === 'js') words = KW_MAP.js
  else if (norm === 'java') words = KW_MAP.java
  else if (norm === 'c') words = KW_MAP.c
  else if (norm === 'py') words = KW_MAP.py
  else if (norm === 'sh') words = 'if then else elif fi for while in do done case esac function echo export local readonly return exit cd ls mkdir rm cat grep awk sed source set'
  else if (norm === 'sql') words = 'select from where and or not insert into values update set delete create table drop alter add primary key foreign references join left right inner outer full cross on group by order asc desc limit offset having distinct count sum avg max min null is as union all exists between like in'
  else if (norm === 'json') words = 'true false null'
  const set = new Set(words.split(/\s+/).filter(Boolean))
  KW_SETS[norm] = set
  return set
}

function highlightCodeLine (line, norm, state) {
  const kwSet = kwSetFor(norm)
  const isPy = norm === 'py' || norm === 'sh'
  const isSql = norm === 'sql'
  const isHtml = norm === 'html'
  const isCss = norm === 'css'
  const useSlash = !isPy && !isSql && !isHtml
  const useHash = isPy
  const out = []
  let plain = ''
  const flushPlain = () => { if (plain) { out.push(plain); plain = '' } }
  let i = 0
  const n = line.length

  while (i < n) {
    if (state.inBlock) {
      const closeTok = state.inBlockEnd || '*/'
      const end = line.indexOf(closeTok, i)
      flushPlain()
      if (end === -1) {
        out.push(h0span('com', line.slice(i)))
        i = n
      } else {
        out.push(h0span('com', line.slice(i, end + closeTok.length)))
        i = end + closeTok.length
        state.inBlock = false
      }
      continue
    }
    const ch = line[i]
    const next = line[i + 1]
    if (useSlash && ch === '/' && next === '/') {
      flushPlain(); out.push(h0span('com', line.slice(i))); break
    }
    if (useHash && ch === '#') {
      flushPlain(); out.push(h0span('com', line.slice(i))); break
    }
    if (isSql && ch === '-' && next === '-') {
      flushPlain(); out.push(h0span('com', line.slice(i))); break
    }
    if ((useSlash || isCss) && ch === '/' && next === '*') {
      flushPlain()
      const end = line.indexOf('*/', i + 2)
      if (end === -1) {
        out.push(h0span('com', line.slice(i)))
        state.inBlock = true
        state.inBlockEnd = '*/'
        i = n
      } else {
        out.push(h0span('com', line.slice(i, end + 2)))
        i = end + 2
      }
      continue
    }
    if (isHtml && ch === '<' && line.slice(i, i + 4) === '<!--') {
      flushPlain()
      const end = line.indexOf('-->', i + 4)
      if (end === -1) { out.push(h0span('com', line.slice(i))); state.inBlock = true; state.inBlockEnd = '-->'; i = n } else { out.push(h0span('com', line.slice(i, end + 3))); i = end + 3 }
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      flushPlain()
      let j = i + 1
      while (j < n) {
        if (line[j] === '\\') { j += 2; continue }
        if (line[j] === ch) { j++; break }
        j++
      }
      out.push(h0span('str', line.slice(i, j)))
      i = j
      continue
    }
    if (ch >= '0' && ch <= '9' && (i === 0 || !/[A-Za-z0-9_$.]/.test(line[i - 1]))) {
      const m = /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[a-zA-Z]{0,3}/.exec(line.slice(i))
      if (m) {
        flushPlain(); out.push(h0span('num', m[0])); i += m[0].length; continue
      }
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(line.slice(i))
      const word = m[0]
      if (kwSet.has(word)) {
        flushPlain(); out.push(h0span('kw', word))
      } else {
        plain += word
      }
      i += word.length
      continue
    }
    plain += ch
    i++
  }
  flushPlain()
  return out.length ? out : ['']
}

// 构造带颜色的代码 token span（纯 VNode，不拼接 HTML）
function h0span (type, text) {
  return { __tok: type, text }
}

// 把带 __tok 标记的 token 数组交给 Vue 的 h 函数
function toVNodes (h, tokens) {
  return tokens.map(t => {
    if (typeof t === 'string') return t
    return h('span', { class: 'tok-' + t.__tok }, [t.text])
  })
}

function appendPlainWithMentions (h, text, mentionSet, onMention, children) {
  if (!mentionSet || !mentionSet.size || text.indexOf('@') === -1) {
    if (text) children.push(text)
    return
  }
  MENTION_SCAN_RE.lastIndex = 0
  let last = 0
  let m
  while ((m = MENTION_SCAN_RE.exec(text)) !== null) {
    const prevChar = m.index > 0 ? text[m.index - 1] : ''
    if (prevChar && /[A-Za-z0-9_.-]/.test(prevChar)) continue
    let name = m[1]
    let matchLen = m[0].length
    if (!mentionSet.has(name) && name.indexOf(".") > -1) {
      const trimmed = name.replace(/\.+$/, "")
      if (mentionSet.has(trimmed)) { name = trimmed; matchLen = 1 + trimmed.length }
    }
    if (!mentionSet.has(name)) continue
    if (m.index > last) children.push(text.slice(last, m.index))
    children.push(h('button', {
      class: 'cc-md-mention',
      attrs: { type: 'button', title: '只看 ' + name + ' 的发言' },
      on: {
        click: ev => {
          ev.stopPropagation()
          ev.preventDefault()
          if (onMention) onMention(name)
        }
      }
    }, ['@' + name]))
    MENTION_SCAN_RE.lastIndex = m.index + matchLen
    last = m.index + matchLen
  }
  if (last < text.length) children.push(text.slice(last))
}

function normalizeShortcodes (text) {
  return String(text || '').replace(LEGACY_SHORTCODE, m => SHORTCODE_MAP[m.toLowerCase()] || m)
}

export function isEmojiOnly (text) {
  const raw = normalizeShortcodes(text).replace(/\s+/g, '')
  if (!raw) return false
  const re = new RegExp('^(' + EMOJI_SRC + '){1,6}$', 'u')
  return re.test(raw)
}

// 提取评论中真正会被渲染出来的图片（跳过 ``` 代码块，协议由 TOKEN_RE 限定为 http/https）
export function extractCommentImages (text) {
  const raw = normalizeShortcodes(text)
  const out = []
  let inFence = false
  TOKEN_RE.lastIndex = 0
  for (const line of String(raw || '').split('\n')) {
    if (inFence) {
      if (FENCE_CLOSE_RE.test(line)) inFence = false
      continue
    }
    if (FENCE_OPEN_RE.test(line)) { inFence = true; continue }
    let m
    TOKEN_RE.lastIndex = 0
    while ((m = TOKEN_RE.exec(line)) !== null) {
      const g = m.groups || {}
      if (g.imgUrl) out.push({ url: g.imgUrl, alt: g.imgAlt || '' })
    }
  }
  return out
}

function pushBareLink (h, rawUrl, trailing) {
  const out = []
  const clean = rawUrl.replace(/[.,;:!?~]+$/, '')
  const after = rawUrl.slice(clean.length)
  const shown = clean.replace(/^https?:\/\//i, '')
  const label = shown.length > 38 ? shown.slice(0, 36) + '…' : shown
  out.push(h('a', {
    class: 'cc-md-link cc-md-bare-link',
    attrs: {
      href: clean,
      title: clean,
      target: '_blank',
      rel: 'noopener noreferrer nofollow'
    }
  }, [label]))
  if (after) out.push(after)
  return out
}

function renderInline (h, raw, mentionSet, onMention, onImage) {
  const children = []
  let last = 0
  let m

  TOKEN_RE.lastIndex = 0
  while ((m = TOKEN_RE.exec(raw)) !== null) {
    const g = m.groups || {}
    if (m.index > last) appendPlainWithMentions(h, raw.slice(last, m.index), mentionSet, onMention, children)
    if (g.imgUrl) {
      children.push(h('span', {
        class: 'cc-md-img',
        attrs: { role: 'button', tabindex: '0', title: (g.imgAlt || '评论图片') + '（点击放大）' },
        on: {
          click: ev => {
            ev.stopPropagation()
            if (onImage) onImage(g.imgUrl, g.imgAlt || '')
          },
          keydown: ev => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault()
              ev.stopPropagation()
              if (onImage) onImage(g.imgUrl, g.imgAlt || '')
            }
          }
        }
      }, [
        h('img', {
          class: 'cc-md-img-el',
          attrs: { src: g.imgUrl, alt: g.imgAlt || '评论图片', loading: 'lazy', referrerpolicy: 'no-referrer' },
          on: { error: ev => { if (ev.target && ev.target.classList) ev.target.classList.add('is-broken') } }
        }),
        h('span', { class: 'cc-md-img-cap' }, [
          h('span', { class: 'cc-md-img-cap-text' }, [g.imgAlt || '评论图片']),
          h('span', { class: 'cc-md-img-zoom', attrs: { 'aria-hidden': 'true' } }, ['⤢'])
        ])
      ]))
    } else if (g.c) {
      children.push(h('code', { class: 'cc-md-code' }, [g.c]))
    } else if (g.b) {
      children.push(h('strong', { class: 'cc-md-strong' }, [g.b]))
    } else if (g.s) {
      children.push(h('del', { class: 'cc-md-del' }, [g.s]))
    } else if (g.mk) {
      children.push(h('mark', { class: 'cc-md-mark' }, [g.mk]))
    } else if (g.i) {
      children.push(h('em', { class: 'cc-md-em' }, [g.i]))
    } else if (g.lu) {
      children.push(h('a', {
        class: 'cc-md-link',
        attrs: {
          href: g.lu,
          target: '_blank',
          rel: 'noopener noreferrer nofollow'
        }
      }, [g.lt]))
    } else if (g.url) {
      children.push(...pushBareLink(h, g.url))
    } else if (g.emo) {
      children.push(h('span', { class: 'cc-inline-emo' }, [g.emo]))
    }
    last = m.index + m[0].length
  }
  if (last < raw.length) appendPlainWithMentions(h, raw.slice(last), mentionSet, onMention, children)
  return children.length ? children : ['']
}

function splitTableRow (line) {
  let s = String(line || '').trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|')) s = s.slice(0, -1)
  return s.split('|').map(c => c.trim())
}

function renderTable (h, headerLine, rows, mentionSet, onMention, onImage) {
  const heads = splitTableRow(headerLine)
  const bodyRows = rows.map(r => {
    const cells = splitTableRow(r)
    while (cells.length < heads.length) cells.push('')
    return cells.slice(0, heads.length)
  })
  return h('div', { class: 'cc-md-table-wrap' }, [
    h('table', { class: 'cc-md-table' }, [
      h('thead', [
        h('tr', heads.map((cell, ci) => h('th', { key: 'h' + ci }, renderInline(h, cell, mentionSet, onMention, onImage))))
      ]),
      h('tbody', bodyRows.map((cells, ri) =>
        h('tr', { key: 'r' + ri }, cells.map((cell, ci) => h('td', { key: ci }, renderInline(h, cell, mentionSet, onMention, onImage))))
      ))
    ])
  ])
}

function renderLinesWithBreaks (h, lines, mentionSet, onMention, onImage) {
  const out = []
  lines.forEach((line, i) => {
    if (i > 0) out.push('\n')
    out.push(...renderInline(h, line, mentionSet, onMention, onImage))
  })
  return out
}

// 搜索关键词高亮：跳过代码块、行内代码、图片与已有的 mark，避免破坏结构或嵌套 mark
function isSkipHighlight (node) {
  if (!node || !node.data) return false
  if (node.tag === 'mark') return true
  const c = node.data.class
  const cls = typeof c === 'string' ? c : (c && typeof c === 'object' ? Object.keys(c).join(' ') : '')
  return /cc-md-code|cc-md-cb-|cc-md-img/.test(cls)
}

function pushHighlightedText (h, text, qLower, out) {
  const lower = text.toLowerCase()
  let i = 0
  while (i < text.length) {
    const idx = lower.indexOf(qLower, i)
    if (idx === -1) { out.push(text.slice(i)); break }
    if (idx > i) out.push(text.slice(i, idx))
    out.push(h('mark', { class: 'cc-md-hit' }, [text.slice(idx, idx + qLower.length)]))
    i = idx + qLower.length
  }
}

function applyHighlight (h, nodes, qLower) {
  const out = []
  nodes.forEach(n => {
    if (typeof n === 'string') {
      pushHighlightedText(h, n, qLower, out)
    } else if (n && !n.tag && !n.isComment && typeof n.text === 'string') {
      // Vue 的 normalizeArrayChildren 会把字符串转成 text VNode（tag 为空、text 存内容）
      pushHighlightedText(h, n.text, qLower, out)
    } else if (n && n.tag && !isSkipHighlight(n) && Array.isArray(n.children) && n.children.length) {
      out.push(h(n.tag, n.data, applyHighlight(h, n.children, qLower)))
    } else {
      out.push(n)
    }
  })
  return out
}

function fallbackCopyText (text, cb) {
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    cb(ok)
  } catch (e) {
    cb(false)
  }
}

function handleCopyCode (text, btn) {
  const done = ok => {
    if (!btn) return
    btn.textContent = ok ? '已复制 ✓' : '复制失败'
    if (ok) btn.classList.add('is-copied')
    setTimeout(() => {
      btn.textContent = '复制'
      btn.classList.remove('is-copied')
    }, 1600)
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(() => fallbackCopyText(text, done))
    } else {
      fallbackCopyText(text, done)
    }
  } catch (e) {
    done(false)
  }
}

function renderCodeBlock (h, lang, codeLines, showLn, onToggleLn, wrap, onToggleWrap) {
  const codeText = codeLines.join('\n')
  const norm = normalizeLang(lang)
  const state = { inBlock: false, inBlockEnd: '*/' }
  return h('div', { class: 'cc-md-codeblock' }, [
    h('div', { class: 'cc-md-cb-bar' }, [
      h('span', { class: 'cc-md-cb-left' }, [
        h('span', { class: 'cc-md-cb-dots', attrs: { 'aria-hidden': 'true' } }, [
          h('i'), h('i'), h('i')
        ]),
        h('span', { class: 'cc-md-cb-lang' }, [lang ? lang : 'code']),
        h('span', { class: 'cc-md-cb-lines' }, [codeLines.length + ' 行'])
      ]),
      h('span', { class: 'cc-md-cb-tools' }, [
        h('button', {
          class: { 'cc-md-cb-ln-btn': true, 'cc-md-cb-wrap-btn': true, 'is-on': wrap },
          attrs: { type: 'button', 'aria-pressed': wrap ? 'true' : 'false', title: '自动换行（长代码不横向滚动）' },
          on: { click: onToggleWrap }
        }, ['换行']),
        h('button', {
          class: { 'cc-md-cb-ln-btn': true, 'is-on': showLn },
          attrs: { type: 'button', 'aria-pressed': showLn ? 'true' : 'false', title: '显示或隐藏行号' },
          on: { click: onToggleLn }
        }, ['行号']),
        h('button', {
          class: 'cc-md-cb-copy',
          attrs: { type: 'button', 'aria-label': '复制代码块内容' },
          on: { click: ev => handleCopyCode(codeText, ev.currentTarget) }
        }, ['复制'])
      ])
    ]),
    h('pre', { class: { 'cc-md-cb-pre': true, 'is-wrap': wrap } }, [
      h('code', { class: { 'cc-md-cb-code': true, 'has-ln': showLn } },
        codeLines.map(line => h('span', { class: 'cc-md-cb-line' }, toVNodes(h, highlightCodeLine(line, norm, state))))
      )
    ])
  ])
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
    },
    mentionNames: {
      type: Array,
      default: () => []
    },
    highlight: {
      type: String,
      default: ''
    }
  },
  data () {
    return {
      cbLinePref: {},
      cbWrapPref: {}
    }
  },
  render (h) {
    const raw = normalizeShortcodes(this.text)
    const lines = raw.split('\n')
    const blocks = []
    let para = null
    let quote = null
    let list = null
    let codeFence = null
    let cbIndex = 0

    const mentionSet = new Set((this.mentionNames || []).map(s => String(s || '').trim()).filter(Boolean))
    const onMention = name => this.$emit('mention-click', name)
    const onImage = (url, alt) => this.$emit('image-click', { url, alt })

    const flushPara = () => {
      if (para && para.length) {
        const trimmed = para.slice()
        while (trimmed.length > 1 && !trimmed[0]) trimmed.shift()
        while (trimmed.length > 1 && !trimmed[trimmed.length - 1]) trimmed.pop()
        blocks.push(h('p', { class: 'cc-md-p' }, renderLinesWithBreaks(h, trimmed, mentionSet, onMention, onImage)))
      }
      para = null
    }
    const flushQuote = () => {
      if (quote && quote.length) {
        blocks.push(h('blockquote', { class: 'cc-md-quote' }, renderLinesWithBreaks(h, quote, mentionSet, onMention, onImage)))
      }
      quote = null
    }
    const flushList = () => {
      if (list && list.length) {
        blocks.push(h('ul', { class: 'cc-md-list' }, list.map(item => h('li', { key: item.__k }, renderInline(h, item.text, mentionSet, onMention, onImage)))))
      }
      list = null
    }

    const pushCodeBlock = () => {
      const bi = cbIndex++
      const showLn = this.cbLinePref[bi] !== false
      const wrap = this.cbWrapPref[bi] === true
      blocks.push(renderCodeBlock(h, codeFence.lang, codeFence.lines, showLn, () => this.$set(this.cbLinePref, bi, !showLn), wrap, () => this.$set(this.cbWrapPref, bi, !wrap)))
    }

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx]
      if (codeFence) {
        if (FENCE_CLOSE_RE.test(line)) {
          pushCodeBlock()
          codeFence = null
        } else {
          codeFence.lines.push(line)
        }
        continue
      }
      const fenceMatch = FENCE_OPEN_RE.exec(line)
      if (fenceMatch) {
        flushPara()
        flushQuote()
        flushList()
        codeFence = { lang: fenceMatch[1] || '', lines: [] }
      } else if (line.indexOf('|') !== -1 && idx + 1 < lines.length && TABLE_SEP_RE.test(lines[idx + 1])) {
        flushPara()
        flushQuote()
        flushList()
        const rows = []
        idx += 2
        while (idx < lines.length && lines[idx].indexOf('|') !== -1 && lines[idx].trim()) {
          rows.push(lines[idx])
          idx++
        }
        idx--
        blocks.push(renderTable(h, line, rows, mentionSet, onMention, onImage))
      } else if (QUOTE_RE.test(line)) {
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
    }
    flushPara()
    flushQuote()
    flushList()
    if (codeFence) pushCodeBlock()

    if (!blocks.length) blocks.push('')
    const q = String(this.highlight || '').trim()
    const finalBlocks = q ? applyHighlight(h, blocks, q.toLowerCase()) : blocks
    return h(this.tag, { attrs: this.$attrs }, finalBlocks)
  }
}
