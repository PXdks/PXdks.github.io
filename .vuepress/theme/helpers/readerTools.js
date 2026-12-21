/**
 * R14 阅读工具箱
 *
 * 在页面右下角提供一个可展开的悬浮工具条，聚合高频但此前散落或缺失的操作：
 *   - 阅读时长统计（按中文字数 / 英文词数估算）
 *   - 目录大纲浮动导航（长文快速跳转）
 *   - 字体/行距微调并持久化
 *   - 页面字数与预计读完时间
 *
 * 与已有能力的关系：
 *   ReadingExperience 负责文章页内的进度/专注模式/字号；
 *   命令面板（R13）负责全局搜索与跳转；
 *   这里只补「正文阅读时的即时工具」，不重复已有功能。
 *
 * 所有样式走主题 CSS 变量，浅色/暗色自动适配；
 * 尊重 prefers-reduced-motion。
 */

const STORE_KEY = 'farewell:reader-prefs'
const DOCK_ID = 'wb-reader-dock'
const OUTLINE_ID = 'wb-reader-outline'

const DEFAULTS = { fontSize: 0, lineHeight: 0, letterSpacing: 0 }

function loadPrefs () {
  try {
    return Object.assign({}, DEFAULTS, JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}'))
  } catch (e) {
    return Object.assign({}, DEFAULTS)
  }
}

function savePrefs (p) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(p))
  } catch (e) { /* 隐私模式下写入失败时静默降级 */ }
}

/** 估算正文字数：中日韩字符逐个计，英文按词计 */
function countWords (text) {
  const cjk = (text.match(/[\u4e00-\u9fa5\u3040-\u30ff]/g) || []).length
  const latin = (text.replace(/[\u4e00-\u9fa5\u3040-\u30ff]/g, ' ')
    .match(/[A-Za-z0-9_'-]+/g) || []).length
  return cjk + latin
}

function toast (msg) {
  let el = document.getElementById('wb-reader-toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'wb-reader-toast'
    el.className = 'wb-reader-toast'
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    document.body.appendChild(el)
  }
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(el.__t)
  el.__t = setTimeout(() => el.classList.remove('show'), 1800)
}

function injectStyle () {
  if (document.getElementById('wb-reader-style')) return
  const style = document.createElement('style')
  style.id = 'wb-reader-style'
  style.textContent = `
.wb-reader-dock{position:fixed;right:18px;bottom:196px;z-index:880;display:flex;flex-direction:column;align-items:flex-end;gap:10px;font-size:13px}
.wb-reader-dock *{box-sizing:border-box}
.wb-reader-panel{display:none;width:248px;padding:14px 16px;border-radius:14px;background:var(--background-color,#fff);border:1px solid var(--border-color,rgba(0,0,0,.1));box-shadow:0 10px 30px rgba(0,0,0,.12);color:var(--text-color,#333)}
.wb-reader-panel.show{display:block}
.wb-reader-panel h4{margin:0 0 12px;font-size:13px;font-weight:600;letter-spacing:.02em;display:flex;align-items:center;justify-content:space-between}
.wb-reader-stat{display:flex;justify-content:space-between;align-items:baseline;padding:7px 0;font-size:12.5px;color:var(--text-color,#333);opacity:.86}
.wb-reader-stat b{font-size:15px;font-weight:600;opacity:1;font-variant-numeric:tabular-nums}
.wb-reader-stat + .wb-reader-stat{border-top:1px dashed var(--border-color,rgba(0,0,0,.1))}
.wb-reader-row{display:flex;align-items:center;gap:8px;margin-top:11px}
.wb-reader-row label{flex:0 0 42px;font-size:12px;opacity:.75}
.wb-reader-row input[type=range]{flex:1;min-width:0;height:4px;accent-color:var(--accent-color,#3eaf7c);cursor:pointer}
.wb-reader-row span{flex:0 0 34px;text-align:right;font-size:11.5px;opacity:.7;font-variant-numeric:tabular-nums}
.wb-reader-reset{margin-top:12px;width:100%;padding:7px 0;border-radius:8px;border:1px solid var(--border-color,rgba(0,0,0,.1));background:transparent;color:inherit;font-size:12px;cursor:pointer;transition:background .18s}
.wb-reader-reset:hover{background:var(--code-color,rgba(0,0,0,.05))}
.wb-reader-fab{width:42px;height:42px;border-radius:50%;border:1px solid var(--border-color,rgba(0,0,0,.1));background:var(--background-color,#fff);color:var(--text-color,#333);cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.12);transition:transform .2s,box-shadow .2s}
.wb-reader-fab:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.16)}
.wb-reader-fab svg{width:19px;height:19px}
.wb-reader-fab[aria-expanded="true"]{background:var(--accent-color,#3eaf7c);color:#fff;border-color:transparent}
.wb-reader-toast{position:fixed;right:18px;bottom:252px;z-index:890;padding:8px 14px;border-radius:10px;background:rgba(20,20,20,.86);color:#fff;font-size:12.5px;opacity:0;transform:translateY(8px);pointer-events:none;transition:opacity .2s,transform .2s}
.wb-reader-toast.show{opacity:1;transform:translateY(0)}
.wb-reader-outline{position:fixed;left:18px;top:50%;transform:translateY(-50%);z-index:870;max-width:206px;max-height:60vh;overflow-y:auto;padding:10px 12px;border-radius:12px;background:var(--background-color,#fff);border:1px solid var(--border-color,rgba(0,0,0,.1));box-shadow:0 6px 20px rgba(0,0,0,.1);font-size:12.5px;display:none}
.wb-reader-outline.show{display:block}
.wb-reader-outline a{display:block;padding:4px 0 4px 8px;color:var(--text-color,#333);text-decoration:none;opacity:.62;border-left:2px solid transparent;line-height:1.45;transition:opacity .16s,border-color .16s,padding-left .16s}
.wb-reader-outline a:hover{opacity:1}
.wb-reader-outline a.active{opacity:1;border-left-color:var(--accent-color,#3eaf7c);padding-left:11px;font-weight:600}
.wb-reader-outline a[data-level="3"]{padding-left:18px;font-size:12px}
.wb-reader-outline a[data-level="3"].active{padding-left:21px}
.wb-reader-outline a[data-level="4"]{padding-left:28px;font-size:11.5px}
.wb-reader-outline::-webkit-scrollbar{width:4px}
.wb-reader-outline::-webkit-scrollbar-thumb{background:var(--border-color,rgba(0,0,0,.2));border-radius:4px}
html.wb-reader-font .theme-reco-content{font-size:calc(1em + var(--wb-font,0px))!important;line-height:calc(1.75 + var(--wb-lh,0))!important;letter-spacing:calc(var(--wb-ls,0) * 1px)!important}
html.wb-reader-font .theme-reco-content p{margin-bottom:calc(1.1em + var(--wb-lh,0) * .4em)}
@media (max-width:1180px){.wb-reader-outline{display:none!important}}
@media (max-width:719px){.wb-reader-dock{right:12px;bottom:132px}.wb-reader-panel{width:226px}}
@media (prefers-reduced-motion:reduce){.wb-reader-fab,.wb-reader-toast,.wb-reader-outline a{transition:none}}
`
  document.head.appendChild(style)
}

function el (tag, cls, html) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (html != null) node.innerHTML = html
  return node
}

const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h13"/></svg>'

export function setupReaderTools () {
  if (typeof document === 'undefined' || document.getElementById(DOCK_ID)) return
  injectStyle()

  const prefs = loadPrefs()
  const root = document.documentElement

  const applyPrefs = () => {
    root.classList.add('wb-reader-font')
    root.style.setProperty('--wb-font', prefs.fontSize + 'px')
    root.style.setProperty('--wb-lh', String(prefs.lineHeight))
    root.style.setProperty('--wb-ls', String(prefs.letterSpacing))
  }

  const dock = el('div', 'wb-reader-dock')
  dock.id = DOCK_ID
  const panel = el('div', 'wb-reader-panel')
  const fab = el('button', 'wb-reader-fab', ICON)
  fab.type = 'button'
  fab.title = '阅读工具'
  fab.setAttribute('aria-label', '阅读工具')
  fab.setAttribute('aria-expanded', 'false')

  dock.appendChild(panel)
  dock.appendChild(fab)
  document.body.appendChild(dock)

  // 统计区（每次进页面重算）
  const statBox = el('div')
  panel.appendChild(el('h4', null, '<span>阅读工具</span>'))
  panel.appendChild(statBox)

  const sliders = [
    { key: 'fontSize', label: '字号', min: -2, max: 6, step: 0.5, unit: 'px' },
    { key: 'lineHeight', label: '行距', min: -0.2, max: 0.6, step: 0.05, unit: '' },
    { key: 'letterSpacing', label: '字距', min: 0, max: 2, step: 0.1, unit: 'px' }
  ]

  sliders.forEach((s) => {
    const row = el('div', 'wb-reader-row')
    const lab = el('label', null, s.label)
    const input = el('input')
    input.type = 'range'
    input.min = s.min
    input.max = s.max
    input.step = s.step
    input.value = prefs[s.key]
    input.setAttribute('aria-label', s.label)
    const out = el('span', null, (prefs[s.key] > 0 ? '+' : '') + prefs[s.key] + s.unit)
    input.addEventListener('input', () => {
      prefs[s.key] = Number(input.value)
      out.textContent = (prefs[s.key] > 0 ? '+' : '') + prefs[s.key] + s.unit
      applyPrefs()
      savePrefs(prefs)
    })
    row.appendChild(lab)
    row.appendChild(input)
    row.appendChild(out)
    panel.appendChild(row)
  })

  const reset = el('button', 'wb-reader-reset', '恢复默认排版')
  reset.type = 'button'
  reset.addEventListener('click', () => {
    Object.assign(prefs, DEFAULTS)
    savePrefs(prefs)
    applyPrefs()
    panel.querySelectorAll('input[type=range]').forEach((inp, i) => {
      const s = sliders[i]
      inp.value = prefs[s.key]
      inp.parentNode.querySelector('span').textContent =
        (prefs[s.key] > 0 ? '+' : '') + prefs[s.key] + s.unit
    })
    toast('已恢复默认排版')
  })
  panel.appendChild(reset)

  const toggle = (force) => {
    const open = force != null ? force : !panel.classList.contains('show')
    panel.classList.toggle('show', open)
    fab.setAttribute('aria-expanded', String(open))
    if (open) refreshStats()
  }
  fab.addEventListener('click', () => toggle())
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('show')) toggle(false)
  })
  document.addEventListener('click', (e) => {
    if (!dock.contains(e.target) && panel.classList.contains('show')) toggle(false)
  })

  // ---------- 目录大纲 ----------
  let outline = null
  let headings = []

  function buildOutline () {
    if (outline) { outline.remove(); outline = null }
    headings = []
    const content = document.querySelector('.theme-reco-content')
    if (!content) return
    const found = content.querySelectorAll('h2, h3, h4')
    if (found.length < 2) return

    found.forEach((h, i) => {
      if (!h.id) h.id = 'wb-h-' + i
      headings.push(h)
    })

    // 右侧 sidebar 已经提供了文章目录，此时再挂一个浮动大纲是重复信息。
    // 只有 sidebar 目录不可见（窄屏、被折叠）时才渲染浮动大纲。
    const sideToc = document.querySelector('.sub-sidebar-wrapper, .sidebar-links')
    if (sideToc && sideToc.getBoundingClientRect().width > 0) return

    outline = el('nav', 'wb-reader-outline')
    outline.id = OUTLINE_ID
    outline.setAttribute('aria-label', '文章目录')
    found.forEach((h) => {
      // 标题里带 .header-anchor 锚点符号（#），取文本时要排除掉
      const anchor = h.querySelector('.header-anchor')
      const label = (anchor
        ? (h.textContent || '').replace(anchor.textContent || '', '')
        : (h.textContent || '')).trim()
      const a = el('a', null, label)
      a.href = '#' + h.id
      a.dataset.level = h.tagName.slice(1)
      a.addEventListener('click', (ev) => {
        ev.preventDefault()
        const top = h.getBoundingClientRect().top + window.scrollY - 76
        window.scrollTo({ top, behavior: 'smooth' })
        history.replaceState(null, '', '#' + h.id)
      })
      outline.appendChild(a)
    })
    document.body.appendChild(outline)
    outline.classList.add('show')
  }

  function syncOutline () {
    if (!outline || !headings.length) return
    let current = null
    const y = window.scrollY + 110
    for (const h of headings) {
      if (h.getBoundingClientRect().top + window.scrollY <= y) current = h
      else break
    }
    const links = outline.querySelectorAll('a')
    links.forEach((a) => {
      const isActive = current && a.getAttribute('href') === '#' + current.id
      a.classList.toggle('active', !!isActive)
    })
  }
  function refreshStats () {
    const content = document.querySelector('.theme-reco-content')
    if (!content) {
      statBox.innerHTML = '<div class="wb-reader-stat"><span>当前页</span><b>—</b></div>'
      return
    }
    const words = countWords(content.innerText || '')
    const minutes = Math.max(1, Math.round(words / 320))
    const isArticle = !!document.querySelector('.theme-reco-content h2, .theme-reco-content p')
    statBox.innerHTML =
      '<div class="wb-reader-stat"><span>字数</span><b>' + words.toLocaleString() + '</b></div>' +
      '<div class="wb-reader-stat"><span>预计阅读</span><b>' + (isArticle ? minutes + ' 分钟' : '—') + '</b></div>' +
      '<div class="wb-reader-stat"><span>小节</span><b>' + headings.length + '</b></div>'
  }

  applyPrefs()

  const onRoute = () => {
    setTimeout(() => {
      buildOutline()
      refreshStats()
      syncOutline()
    }, 320)
  }
  onRoute()
  window.addEventListener('scroll', syncOutline, { passive: true })
  window.addEventListener('resize', syncOutline, { passive: true })
  return { onRoute }
}
