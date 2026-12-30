// 全局界面风格切换：Apple SwiftUI 风格 <-> 经典 reco 主题
// 通过 html.swiftui-ui 类 + /swiftui-ui.css 覆盖层实现，一键切换、本地记忆、不影响明暗模式与现有功能逻辑。
const STYLE_KEY = 'pxdks-ui-style'
const CSS_HREF = '/swiftui-ui.css?v=20'

function readStyle () {
  try {
    const v = localStorage.getItem(STYLE_KEY)
    return v === 'classic' ? 'classic' : 'swiftui'
  } catch (e) {
    return 'swiftui'
  }
}

function ensureStylesheet () {
  if (document.getElementById('swiftui-ui-style')) return
  const exist = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .find(l => (l.getAttribute('href') || '').indexOf('swiftui-ui.css') !== -1)
  if (exist) {
    exist.id = 'swiftui-ui-style'
    // 移到 head 末尾，保证晚于 webpack 注入的样式
    document.head.appendChild(exist)
    return
  }
  const link = document.createElement('link')
  link.id = 'swiftui-ui-style'
  link.rel = 'stylesheet'
  link.href = CSS_HREF
  document.head.appendChild(link)
}

function showToast (text) {
  let el = document.getElementById('swiftui-ui-toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'swiftui-ui-toast'
    el.className = 'ui-style-toast'
    el.setAttribute('role', 'status')
    document.body.appendChild(el)
  }
  el.textContent = text
  el.classList.add('is-visible')
  clearTimeout(el._timer)
  el._timer = setTimeout(() => el.classList.remove('is-visible'), 2200)
}

function polishSearch () {
  const input = document.querySelector('.navbar .search-box input')
  if (input && !input.getAttribute('placeholder')) {
    input.setAttribute('placeholder', '搜索文章…')
  }
}

export function setupSwiftUITheme () {
  if (typeof document === 'undefined') return
  ensureStylesheet()
  polishSearch()
  setTimeout(polishSearch, 1200)

  let current = readStyle()
  const root = document.documentElement
  const paint = () => root.classList.toggle('swiftui-ui', current === 'swiftui')
  paint()
  try { localStorage.setItem(STYLE_KEY, current) } catch (err) {}

  const wrap = document.createElement('div')
  wrap.className = 'ui-style-switch'
  wrap.setAttribute('role', 'group')
  wrap.setAttribute('aria-label', '界面风格切换')
  wrap.innerHTML =
    '<button type="button" class="ui-style-opt" data-style="swiftui" aria-pressed="false" title="Apple SwiftUI 风格">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M9.7 1.6c.1 1.2-.4 2.2-1.2 2.9-.8.8-1.9 1.2-3 1.1-.1-1.1.4-2.2 1.2-2.9.8-.8 1.9-1.1 3-1.1Zm3.4 4.1c-1.2.1-2.2-.4-3-1.2-.8-.8-1.1-1.9-1-3 1.2-.1 2.3.4 3.1 1.2.7.8 1.1 1.9 1 3ZM4.1 8.2c1.3-.2 2.5.3 3.4 1.2.9.9 1.3 2.1 1.1 3.4-1.3.2-2.6-.3-3.5-1.2-.8-.9-1.2-2.1-1-3.4Zm4.9 1.4c1.6-.2 3.1.5 4.1 1.7-1.3 1.6-3.1 2.6-5.1 2.6-.3 0-.6 0-.9-.1-.1-1.5.4-3 1.4-4.1.1-.1.3-.1.5-.1Z"/></svg>' +
      '<span>SwiftUI</span>' +
    '</button>' +
    '<button type="button" class="ui-style-opt" data-style="classic" aria-pressed="false" title="经典主题风格">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5.2" height="5.2" rx="1.3" fill="currentColor" opacity=".9"/><rect x="8.8" y="2" width="5.2" height="5.2" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2" y="8.8" width="5.2" height="5.2" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="8.8" y="8.8" width="5.2" height="5.2" rx="1.3" fill="currentColor" opacity=".9"/></svg>' +
      '<span>经典</span>' +
    '</button>' +
    '<button type="button" class="ui-style-compact" aria-label="切换界面风格" title="切换 Apple SwiftUI / 经典风格">' +
      '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 2a8 8 0 1 0 0 16V2Z"/><path fill="none" stroke="currentColor" stroke-width="1.6" d="M10 2a8 8 0 0 1 0 16"/></svg>' +
    '</button>'

  const syncButtons = () => {
    wrap.querySelectorAll('.ui-style-opt').forEach(btn => {
      const on = btn.getAttribute('data-style') === current
      btn.setAttribute('aria-pressed', on ? 'true' : 'false')
      btn.classList.toggle('is-active', on)
    })
    wrap.setAttribute('title', current === 'swiftui' ? '当前：Apple SwiftUI 风格，点击切换' : '当前：经典主题风格，点击切换')
  }

  wrap.addEventListener('click', e => {
    const compactBtn = e.target.closest('.ui-style-compact')
    const btn = compactBtn || e.target.closest('.ui-style-opt')
    if (!btn) return
    const next = compactBtn
      ? (current === 'swiftui' ? 'classic' : 'swiftui')
      : (btn.getAttribute('data-style') === 'classic' ? 'classic' : 'swiftui')
    if (next === current) return
    current = next
    paint()
    syncButtons()
    try { localStorage.setItem(STYLE_KEY, current) } catch (err) {}
    showToast(current === 'swiftui' ? '已切换至 Apple SwiftUI 风格' : '已切换回经典主题风格')
  })

  const mount = () => {
    if (document.body && !wrap.parentNode) document.body.appendChild(wrap)
    syncButtons()
  }
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount, { once: true })
  syncButtons()
}
