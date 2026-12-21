// ============================================================
// R13 全局命令面板 + 快捷键
// ============================================================
// Ctrl/Cmd+K 打开；搜索文章与页面、执行快捷动作；全键盘操控。
// 纯 DOM 实现，不依赖 Vue 组件注册，路由切换后无需重新挂载。
// ============================================================

const PANEL_ID = 'wb-cmd'
const TRIGGER_ID = 'wb-cmd-trigger'
const HELP_ID = 'wb-keys'
const RECENT_KEY = 'farewell:cmd-recent'
const RECENT_MAX = 6

// 与 theme/components/Mode/modeOptions.js 保持一致（那份是 ES module 内部常量，不对外导出）
const MODE_OPTIONS = {
  light: {
    '--default-color-10': 'rgba(255, 255, 255, 1)',
    '--default-color-9': 'rgba(255, 255, 255, .9)',
    '--default-color-8': 'rgba(255, 255, 255, .8)',
    '--default-color-7': 'rgba(255, 255, 255, .7)',
    '--default-color-6': 'rgba(255, 255, 255, .6)',
    '--default-color-5': 'rgba(255, 255, 255, .5)',
    '--default-color-4': 'rgba(255, 255, 255, .4)',
    '--default-color-3': 'rgba(255, 255, 255, .3)',
    '--default-color-2': 'rgba(255, 255, 255, .2)',
    '--default-color-1': 'rgba(255, 255, 255, .1)',
    '--background-color': '#f3f6f2',
    '--box-shadow': '0 10px 32px 0 rgba(27, 52, 39, 0.07)',
    '--box-shadow-hover': '0 18px 44px 0 rgba(27, 52, 39, 0.13)',
    '--text-color': '#182c26',
    '--text-color-sub': '#718179',
    '--border-color': '#dfe7e0',
    '--code-color': 'rgba(26, 63, 47, 0.07)',
    '--mask-color': '#75847b'
  },
  dark: {
    '--default-color-10': 'rgba(0, 0, 0, 1)',
    '--default-color-9': 'rgba(0, 0, 0, .9)',
    '--default-color-8': 'rgba(0, 0, 0, .8)',
    '--default-color-7': 'rgba(0, 0, 0, .7)',
    '--default-color-6': 'rgba(0, 0, 0, .6)',
    '--default-color-5': 'rgba(0, 0, 0, .5)',
    '--default-color-4': 'rgba(0, 0, 0, .4)',
    '--default-color-3': 'rgba(0, 0, 0, .3)',
    '--default-color-2': 'rgba(0, 0, 0, .2)',
    '--default-color-1': 'rgba(0, 0, 0, .1)',
    '--background-color': '#10181c',
    '--box-shadow': '0 12px 34px 0 rgba(0, 0, 0, .24)',
    '--box-shadow-hover': '0 20px 48px 0 rgba(0, 0, 0, .38)',
    '--text-color': '#e4efeb',
    '--text-color-sub': '#95a69f',
    '--border-color': 'rgba(173, 204, 191, .15)',
    '--code-color': 'rgba(0, 0, 0, .27)',
    '--mask-color': '#080d10'
  }
}

const ICONS = {
  post: '<path d="M5 4h9l5 5v11H5z"/><path d="M14 4v5h5"/>',
  page: '<path d="M4 5h16v14H4z"/><path d="M4 9h16"/>',
  action: '<path d="m13 3-8 10h6l-1 8 8-10h-6z"/>',
  recent: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/>'
}

function svg (name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.post}</svg>`
}

function escapeHtml (str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function normalize (str) {
  return String(str || '').toLowerCase().trim()
}

/** 简单打分：标题命中 > 标签 > 摘要。返回 0 表示不匹配。 */
function score (post, q) {
  if (!q) return 1
  const title = normalize(post.title)
  const tags = (post.tags || []).map(normalize).join(' ')
  const cats = (post.categories || []).map(normalize).join(' ')
  const summary = normalize(post.summary)

  if (title === q) return 100
  if (title.startsWith(q)) return 80
  if (title.includes(q)) return 60
  if (tags.includes(q)) return 40
  if (cats.includes(q)) return 30
  if (summary.includes(q)) return 15
  // 多关键词：每个词都要命中
  const words = q.split(/\s+/).filter(Boolean)
  if (words.length > 1) {
    const hay = `${title} ${tags} ${cats} ${summary}`
    if (words.every((w) => hay.includes(w))) return 20
  }
  return 0
}

export function setupCommandPalette (router) {
  if (typeof window === 'undefined') return
  if (window.__cmdPaletteReady) return
  window.__cmdPaletteReady = true

  const state = {
    open: false,
    query: '',
    items: [],
    index: 0,
    posts: [],
    pages: [],
    actions: [],
    helpOpen: false
  }

  let root = null
  let input = null
  let listEl = null
  let hintEl = null
  let trigger = null
  let helpEl = null
  let lastFocus = null

  // ---------- 数据 ----------
  function getPages () {
    // VuePress 1.x 不暴露 window.__VUEPRESS__.siteData，文章数据在根实例的 $site 里
    const app = document.querySelector('#app')
    const vm = app && app.__vue__
    if (vm && vm.$site && Array.isArray(vm.$site.pages)) return vm.$site.pages
    const vp = window.__VUEPRESS__
    if (vp && vp.siteData && Array.isArray(vp.siteData.pages)) return vp.siteData.pages
    return []
  }

  function collect () {
    const pages = getPages()

    state.posts = pages
      .filter((p) => {
        const fm = p.frontmatter || {}
        return p.title && fm.home !== true && fm.publish !== false && !/^\/(tag|categories|timeline|docs)\/?$/.test(p.path)
      })
      .map((p) => {
        const fm = p.frontmatter || {}
        return {
          title: p.title,
          path: p.path,
          summary: (fm.description || p.summary || '').replace(/<[^>]+>/g, '').slice(0, 80),
          tags: Array.isArray(fm.tags) ? fm.tags : (fm.tags ? [fm.tags] : []),
          categories: Array.isArray(fm.categories) ? fm.categories : (fm.categories ? [fm.categories] : []),
          date: fm.date ? String(fm.date).slice(0, 10) : ''
        }
      })

    state.pages = [
      { title: '首页', path: '/', hint: '回到博客首页' },
      { title: '时间轴归档', path: '/timeline/', hint: '按年份浏览全部文章' },
      { title: '分类总览', path: '/categories/', hint: '按分类浏览' },
      { title: '标签', path: '/tag/', hint: '按标签浏览' },
      { title: '文档', path: '/docs/', hint: '文档中心' }
    ].filter((p) => p.path === '/' || pages.some((s) => s.path === p.path) || pages.some((s) => s.path.startsWith(p.path)))

    state.actions = [
      { title: '随机逛一篇', hint: '手气不错', run: openRandom, keys: 'R' },
      { title: '切换日间 / 夜间主题', hint: '切换外观', run: toggleMode, keys: 'T' },
      { title: '回到顶部', hint: '回到页面顶部', run: () => window.scrollTo({ top: 0, behavior: 'smooth' }), keys: 'Home' },
      { title: '复制当前页面链接', hint: '分享给朋友', run: copyCurrentLink },
      { title: '查看快捷键', hint: '显示全部快捷键', run: () => { close(); openHelp() }, keys: '?' }
    ]
  }

  function readRecent () {
    try {
      const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]')
      return Array.isArray(raw) ? raw.filter((r) => r && r.path).slice(0, RECENT_MAX) : []
    } catch (e) {
      return []
    }
  }

  function pushRecent (path, title) {
    try {
      const list = readRecent().filter((r) => r.path !== path)
      list.unshift({ path, title })
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)))
    } catch (e) { /* 隐私模式下 localStorage 可能不可用 */ }
  }

  // ---------- 动作 ----------
  function openRandom () {
    const pool = state.posts
    if (!pool.length) return
    const pick = pool[Math.floor(Math.random() * pool.length)]
    go(pick.path, pick.title)
  }

  function toggleMode () {
    const cur = window.localStorage.getItem('mode') || 'auto'
    const next = cur === 'dark' ? 'light' : 'dark'
    try {
      window.localStorage.setItem('mode', next)
    } catch (e) { /* ignore */ }

    // 主题的 applyMode 没有导出、ModePicker 也没有稳定的 __vue__ 入口，
    // 这里按 applyMode.js 的同样逻辑写 CSS 变量 + class，保证两者一致。
    const rootEl = document.documentElement
    const options = MODE_OPTIONS[next]
    const opposite = next === 'dark' ? 'light' : 'dark'
    if (options) {
      for (const k in options) rootEl.style.setProperty(k, options[k])
    }
    rootEl.classList.remove(opposite)
    rootEl.classList.add(next)

    // 同步 ModePicker 的选中态（若能拿到实例）
    const picker = document.querySelector('.color-mode-options')
    const vm = picker && picker.__vue__
    if (vm && vm.currentMode !== undefined) vm.currentMode = next

    toast(next === 'dark' ? '已切换到夜间模式' : '已切换到日间模式')
  }

  function copyCurrentLink () {
    const url = window.location.href
    const done = () => toast('链接已复制')
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done))
    } else {
      fallbackCopy(url, done)
    }
  }

  function fallbackCopy (text, cb) {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:-999px;opacity:0'
    document.body.appendChild(ta)
    ta.select()
    try { document.execCommand('copy'); if (cb) cb() } catch (e) { /* ignore */ }
    document.body.removeChild(ta)
  }

  let toastTimer = null
  function toast (msg) {
    let el = document.getElementById('wb-toast')
    if (!el) {
      el = document.createElement('div')
      el.id = 'wb-toast'
      el.className = 'wb-toast'
      el.setAttribute('role', 'status')
      el.setAttribute('aria-live', 'polite')
      document.body.appendChild(el)
    }
    el.textContent = msg
    el.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000)
  }

  function go (path, title) {
    if (title) pushRecent(path, title)
    close()
    if (router && router.push) router.push(path)
    else window.location.href = path
  }

  // ---------- 检索 ----------
  function build (q) {
    const out = []
    const recent = readRecent()

    if (!q) {
      if (recent.length) {
        out.push({ group: '最近访问', items: recent.map((r) => ({ icon: 'recent', title: r.title, hint: r.path, path: r.path, kind: 'nav' })) })
      }
      out.push({ group: '快捷动作', items: state.actions.map((a) => ({ icon: 'action', title: a.title, hint: a.hint, run: a.run, keys: a.keys, kind: 'run' })) })
      out.push({ group: '页面', items: state.pages.map((p) => ({ icon: 'page', title: p.title, hint: p.hint, path: p.path, kind: 'nav' })) })
      out.push({ group: '文章', items: state.posts.slice(0, 8).map((p) => ({ icon: 'post', title: p.title, hint: p.date || p.summary, path: p.path, kind: 'nav' })) })
    } else {
      const matched = state.posts
        .map((p) => ({ p, s: score(p, q) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 12)

      const pageHits = state.pages.filter((p) => normalize(p.title).includes(q) || normalize(p.hint).includes(q))
      const actionHits = state.actions.filter((a) => normalize(a.title).includes(q) || normalize(a.hint).includes(q))

      if (pageHits.length) out.push({ group: '页面', items: pageHits.map((p) => ({ icon: 'page', title: p.title, hint: p.hint, path: p.path, kind: 'nav' })) })
      if (actionHits.length) out.push({ group: '快捷动作', items: actionHits.map((a) => ({ icon: 'action', title: a.title, hint: a.hint, run: a.run, keys: a.keys, kind: 'run' })) })
      if (matched.length) {
        out.push({
          group: `文章 · ${matched.length} 篇`,
          items: matched.map(({ p }) => ({ icon: 'post', title: p.title, hint: p.date || p.summary, path: p.path, kind: 'nav', tags: p.tags.slice(0, 3) }))
        })
      }
    }

    // 扁平化并编号
    let i = 0
    for (const g of out) for (const it of g.items) it._i = i++
    state.items = out
    state.total = i
    return out
  }

  // ---------- 渲染 ----------
  function highlight (text, q) {
    const safe = escapeHtml(text)
    if (!q) return safe
    const words = q.split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    if (!words.length) return safe
    return safe.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<mark>$1</mark>')
  }

  function render () {
    const q = normalize(state.query)
    const groups = build(q)
    listEl.innerHTML = ''

    if (!state.total) {
      listEl.innerHTML = '<li class="wb-cmd-empty"><span>没有匹配的结果</span><small>换个关键词，或按 Esc 关闭</small></li>'
      hintEl.textContent = ''
      return
    }

    for (const g of groups) {
      const head = document.createElement('li')
      head.className = 'wb-cmd-group'
      head.setAttribute('role', 'presentation')
      head.textContent = g.group
      listEl.appendChild(head)

      for (const it of g.items) {
        const li = document.createElement('li')
        li.className = 'wb-cmd-item'
        li.setAttribute('role', 'option')
        li.setAttribute('data-i', String(it._i))
        li.setAttribute('aria-selected', it._i === state.index ? 'true' : 'false')
        if (it._i === state.index) li.classList.add('active')

        const tags = it.tags && it.tags.length
          ? `<span class="wb-cmd-tags">${it.tags.map((t) => `<em>${escapeHtml(t)}</em>`).join('')}</span>`
          : ''
        const keys = it.keys ? `<kbd>${escapeHtml(it.keys)}</kbd>` : ''

        li.innerHTML =
          `<span class="wb-cmd-icon">${svg(it.icon)}</span>` +
          `<span class="wb-cmd-main"><strong>${highlight(it.title, q)}</strong>` +
          `<small>${highlight(it.hint || '', q)}</small></span>` +
          tags + keys

        li.addEventListener('click', () => exec(it))
        li.addEventListener('mouseenter', () => select(it._i, false))
        listEl.appendChild(li)
      }
    }

    if (state.index >= state.total) state.index = 0
    scrollActiveIntoView()
    hintEl.innerHTML = '<span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span>'
  }

  function scrollActiveIntoView () {
    const el = listEl.querySelector('.wb-cmd-item.active')
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }

  function select (i, shouldScroll = true) {
    if (!state.total) return
    state.index = (i + state.total) % state.total
    listEl.querySelectorAll('.wb-cmd-item').forEach((el) => {
      const on = Number(el.getAttribute('data-i')) === state.index
      el.classList.toggle('active', on)
      el.setAttribute('aria-selected', on ? 'true' : 'false')
    })
    if (shouldScroll) scrollActiveIntoView()
  }

  function exec (it) {
    if (!it) return
    if (it.kind === 'run' && it.run) { it.run(); return }
    if (it.path) go(it.path, it.title)
  }

  // ---------- 面板 ----------
  function mount () {
    root = document.createElement('div')
    root.id = PANEL_ID
    root.className = 'wb-cmd'
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-label', '命令面板')
    root.hidden = true
    root.innerHTML =
      '<div class="wb-cmd-backdrop" data-close="1"></div>' +
      '<div class="wb-cmd-panel" role="combobox" aria-expanded="true" aria-haspopup="listbox">' +
        '<div class="wb-cmd-head">' +
          `<span class="wb-cmd-search-icon">${svg('search')}</span>` +
          '<input class="wb-cmd-input" type="text" autocomplete="off" spellcheck="false" ' +
            'placeholder="搜索文章、页面，或执行动作…" aria-label="搜索文章、页面，或执行动作" aria-autocomplete="list">' +
          '<button class="wb-cmd-esc" type="button" aria-label="关闭命令面板" data-close="1">Esc</button>' +
        '</div>' +
        '<ul class="wb-cmd-list" role="listbox" aria-label="搜索结果"></ul>' +
        '<div class="wb-cmd-foot"><div class="wb-cmd-hint"></div>' +
          '<button class="wb-cmd-help-link" type="button" data-help="1">快捷键 <kbd>?</kbd></button></div>' +
      '</div>'
    document.body.appendChild(root)

    input = root.querySelector('.wb-cmd-input')
    listEl = root.querySelector('.wb-cmd-list')
    hintEl = root.querySelector('.wb-cmd-hint')

    input.addEventListener('input', () => {
      state.query = input.value
      state.index = 0
      render()
    })

    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { close(); return }
      if (e.target.closest('[data-help]')) { close(); openHelp() }
    })

    // 悬浮触发按钮（移动端和鼠标用户都能用）
    trigger = document.createElement('button')
    trigger.id = TRIGGER_ID
    trigger.className = 'wb-cmd-trigger'
    trigger.type = 'button'
    trigger.setAttribute('aria-label', '打开命令面板')
    trigger.title = '命令面板 (Ctrl+K)'
    trigger.innerHTML = `${svg('search')}<span>搜索</span><kbd>Ctrl K</kbd>`
    trigger.addEventListener('click', () => open())
    document.body.appendChild(trigger)
  }

  function open () {
    if (state.open) return
    collect()
    lastFocus = document.activeElement
    state.open = true
    state.query = ''
    state.index = 0
    root.hidden = false
    // 触发入场动画
    requestAnimationFrame(() => root.classList.add('show'))
    input.value = ''
    render()
    document.documentElement.classList.add('wb-cmd-lock')
    setTimeout(() => input.focus(), 30)
  }

  function close () {
    if (!state.open) return
    state.open = false
    root.classList.remove('show')
    document.documentElement.classList.remove('wb-cmd-lock')
    setTimeout(() => { if (!state.open) root.hidden = true }, 180)
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus() } catch (e) { /* ignore */ } }
  }

  // ---------- 快捷键说明 ----------
  const KEYS = [
    ['Ctrl / ⌘ + K', '打开命令面板'],
    ['/', '打开命令面板并聚焦搜索'],
    ['↑ ↓', '上下选择结果'],
    ['Enter', '打开选中项'],
    ['Esc', '关闭面板'],
    ['R', '随机逛一篇'],
    ['T', '切换日间 / 夜间'],
    ['Home', '回到页面顶部'],
    ['?', '显示本帮助']
  ]

  function mountHelp () {
    helpEl = document.createElement('div')
    helpEl.id = HELP_ID
    helpEl.className = 'wb-keys'
    helpEl.setAttribute('role', 'dialog')
    helpEl.setAttribute('aria-modal', 'true')
    helpEl.setAttribute('aria-label', '快捷键说明')
    helpEl.hidden = true
    helpEl.innerHTML =
      '<div class="wb-keys-backdrop" data-close="1"></div>' +
      '<div class="wb-keys-panel">' +
        '<div class="wb-keys-head"><h2>键盘快捷键</h2>' +
          '<button type="button" class="wb-keys-close" aria-label="关闭" data-close="1">×</button></div>' +
        '<dl class="wb-keys-list">' +
          KEYS.map(([k, d]) => `<div><dt>${k.split(' ').map((part) => part === '/' || part === '+' ? part : `<kbd>${part}</kbd>`).join(' ')}</dt><dd>${d}</dd></div>`).join('') +
        '</dl>' +
        '<p class="wb-keys-note">在输入框内打字时，单键快捷键不会触发。</p>' +
      '</div>'
    document.body.appendChild(helpEl)
    helpEl.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeHelp() })
  }

  function openHelp () {
    if (!helpEl) mountHelp()
    state.helpOpen = true
    helpEl.hidden = false
    requestAnimationFrame(() => helpEl.classList.add('show'))
    const btn = helpEl.querySelector('.wb-keys-close')
    if (btn) btn.focus()
  }

  function closeHelp () {
    if (!state.helpOpen) return
    state.helpOpen = false
    helpEl.classList.remove('show')
    setTimeout(() => { if (!state.helpOpen) helpEl.hidden = true }, 180)
  }

  // ---------- 全局键盘 ----------
  function isTyping (el) {
    if (!el) return false
    const tag = (el.tagName || '').toLowerCase()
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable
  }

  function onKeydown (e) {
    const key = e.key

    // Ctrl/Cmd + K 任何时候都能开
    if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === 'k') {
      e.preventDefault()
      state.open ? close() : open()
      return
    }

    if (state.open) {
      if (key === 'Escape') { e.preventDefault(); close(); return }
      if (key === 'ArrowDown') { e.preventDefault(); select(state.index + 1); return }
      if (key === 'ArrowUp') { e.preventDefault(); select(state.index - 1); return }
      if (key === 'Enter') {
        e.preventDefault()
        const flat = []
        for (const g of state.items) for (const it of g.items) flat.push(it)
        exec(flat[state.index])
        return
      }
      if (key === 'Home') { e.preventDefault(); select(0); return }
      if (key === 'End') { e.preventDefault(); select(state.total - 1); return }
      return
    }

    if (state.helpOpen) {
      if (key === 'Escape') { e.preventDefault(); closeHelp() }
      return
    }

    // 输入框内不拦截单键
    if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return

    if (key === '/') { e.preventDefault(); open(); return }
    if (key === '?') { e.preventDefault(); openHelp(); return }
    if (key === 'r' || key === 'R') { e.preventDefault(); collect(); openRandom(); return }
    if (key === 't' || key === 'T') { e.preventDefault(); toggleMode(); return }
    if (key === 'Home') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
  }

  mount()
  document.addEventListener('keydown', onKeydown)

  // 路由切换后收起面板
  if (router && router.afterEach) {
    router.afterEach(() => { close(); closeHelp() })
  }
}
