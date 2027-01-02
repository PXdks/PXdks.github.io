// 全局界面风格切换：Apple SwiftUI 风格 <-> 经典 reco 主题
// 通过 html.swiftui-ui 类 + /swiftui-ui.css 覆盖层实现，一键切换、本地记忆、不影响明暗模式与现有功能逻辑。
// 附带：导航栏滚动加深 / 大标题折叠 / 外观中心面板（风格 + 明暗 + 字号 + 减少动效）。
const STYLE_KEY = 'pxdks-ui-style'
const FONT_KEY = 'pxdks-font-scale'
const MOTION_KEY = 'pxdks-reduce-motion'
const ACCENT_KEY = 'pxdks-accent'
const NO_BLUR_KEY = 'pxdks-no-blur'
const ACCENTS = ['blue', 'purple', 'pink', 'orange', 'green', 'graphite']
const ACCENT_LABEL = { blue: '系统蓝', purple: '紫', pink: '粉', orange: '橙', green: '绿', graphite: '石墨' }
const CSS_HREF = '/swiftui-ui.css?v=32'

function readNoBlur () {
  try {
    return localStorage.getItem(NO_BLUR_KEY) === '1'
  } catch (e) {
    return false
  }
}

function readAccent () {
  try {
    const v = localStorage.getItem(ACCENT_KEY)
    return ACCENTS.indexOf(v) !== -1 ? v : 'blue'
  } catch (e) {
    return 'blue'
  }
}

function readStyle () {
  try {
    const v = localStorage.getItem(STYLE_KEY)
    return v === 'classic' ? 'classic' : 'swiftui'
  } catch (e) {
    return 'swiftui'
  }
}

function readFontScale () {
  try {
    const v = localStorage.getItem(FONT_KEY)
    return v === 'sm' || v === 'lg' ? v : 'md'
  } catch (e) {
    return 'md'
  }
}

function readReduceMotion () {
  try {
    return localStorage.getItem(MOTION_KEY) === '1'
  } catch (e) {
    return false
  }
}

function readMode () {
  try {
    return localStorage.getItem('mode') || 'auto'
  } catch (e) {
    return 'auto'
  }
}

function applyPrefs () {
  const root = document.documentElement
  root.setAttribute('data-swiftui-font', readFontScale())
  root.setAttribute('data-accent', readAccent())
  root.classList.toggle('swiftui-reduce-motion', readReduceMotion())
  root.classList.toggle('swiftui-no-blur', readNoBlur())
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

function polishCodeBlocks () {
  document.querySelectorAll('.theme-reco-content div[class*="language-"]').forEach(el => {
    if (el.hasAttribute('data-lang')) return
    let lang = ''
    const m = String(el.className || '').match(/(?:^|\s)language-([\w-]+)/)
    if (m && m[1]) lang = m[1]
    if (!lang) {
      const code = el.querySelector('pre code')
      const cm = code ? String(code.className || '').match(/(?:^|\s)language-([\w-]+)/) : null
      if (cm && cm[1]) lang = cm[1]
    }
    if (lang && lang !== 'none' && lang !== 'text') el.setAttribute('data-lang', lang)
  })
}

/* ---------------- 正文表格：窄屏可横向滚动的包裹层 ---------------- */
function markTables () {
  if (!document.body) return
  document.querySelectorAll('.theme-reco-content table').forEach(table => {
    if (table.closest('.ui-table-wrap') || table.closest('.community-comments')) return
    const parent = table.parentNode
    if (!parent) return
    const wrap = document.createElement('div')
    wrap.className = 'ui-table-wrap'
    parent.insertBefore(wrap, table)
    wrap.appendChild(table)
  })
}

/* ---------------- 正文图片：懒加载淡入 + 点击放大预览 ---------------- */
let uiViewer = null
let uiViewerList = []
let uiViewerIndex = 0
let uiViewerReturnFocus = null
let uiViewerScale = 1
let uiViewerTx = 0
let uiViewerTy = 0
let uiViewerDrag = null

function markZoomableImages () {
  if (!document.body) return
  document.querySelectorAll('.theme-reco-content img').forEach(img => {
    if (img.closest('a') || img.closest('.community-comments') || img.closest('.ui-img-viewer')) return
    if (!img.classList.contains('ui-zoomable')) {
      img.classList.add('ui-zoomable')
      img.setAttribute('tabindex', '0')
      img.setAttribute('role', 'button')
      img.setAttribute('aria-label', '放大查看图片')
    }
    if (img.complete) {
      img.classList.add('ui-img-loaded')
    } else if (!img._uiLoadHooked) {
      img._uiLoadHooked = true
      const done = () => img.classList.add('ui-img-loaded')
      img.addEventListener('load', done, { once: true })
      img.addEventListener('error', done, { once: true })
    }
  })
}

function getViewer () {
  if (uiViewer) return uiViewer
  const el = document.createElement('div')
  el.className = 'ui-img-viewer'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-modal', 'true')
  el.setAttribute('aria-label', '图片预览')
  el.hidden = true
  el.innerHTML =
    '<button type="button" class="ui-img-close" aria-label="关闭图片预览">✕</button>' +
    '<button type="button" class="ui-img-nav ui-img-prev" aria-label="上一张图片">‹</button>' +
    '<button type="button" class="ui-img-nav ui-img-next" aria-label="下一张图片">›</button>' +
    '<figure class="ui-img-stage"><img alt="" draggable="false"><figcaption></figcaption></figure>' +
    '<span class="ui-img-count" aria-live="polite"></span>' +
    '<div class="ui-img-tools" role="group" aria-label="图片工具">' +
      '<button type="button" class="ui-img-zoom-out" aria-label="缩小" title="缩小（-）">−</button>' +
      '<span class="ui-img-zoom-label" aria-live="polite">100%</span>' +
      '<button type="button" class="ui-img-zoom-in" aria-label="放大" title="放大（+）">+</button>' +
      '<span class="ui-img-tools-sep" aria-hidden="true"></span>' +
      '<a class="ui-img-origin" target="_blank" rel="noopener" aria-label="在新窗口打开原图" title="在新窗口打开原图">原图</a>' +
      '<button type="button" class="ui-img-download" aria-label="下载原图" title="下载原图">下载</button>' +
    '</div>'
  document.body.appendChild(el)

  const stageImg = el.querySelector('.ui-img-stage img')

  el.addEventListener('click', e => {
    if (e.target.closest('.ui-img-close')) { closeViewer(); return }
    if (e.target.closest('.ui-img-prev')) { stepViewer(-1); return }
    if (e.target.closest('.ui-img-next')) { stepViewer(1); return }
    if (e.target.closest('.ui-img-zoom-in')) { zoomViewer(1.25); return }
    if (e.target.closest('.ui-img-zoom-out')) { zoomViewer(1 / 1.25); return }
    if (e.target.closest('.ui-img-download')) { downloadViewer(); return }
    if (e.target.closest('.ui-img-origin')) return
    if (e.target.closest('.ui-img-tools')) return
    if (e.target.closest('.ui-img-stage img')) return
    closeViewer()
  })

  // 双击图片：在「适应窗口」与 2.4 倍之间切换
  stageImg.addEventListener('dblclick', e => {
    e.preventDefault()
    if (uiViewerScale > 1.05) resetViewerZoom()
    else setViewerZoom(2.4)
  })

  // 滚轮缩放（需要 non-passive 才能 preventDefault）
  el.addEventListener('wheel', e => {
    if (el.hidden) return
    if (e.target.closest('.ui-img-close, .ui-img-nav, .ui-img-tools')) return
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16
    setViewerZoom(uiViewerScale * factor)
  }, { passive: false })

  // 放大后拖拽平移
  stageImg.addEventListener('pointerdown', e => {
    if (uiViewerScale <= 1.01) return
    if (typeof e.button === 'number' && e.button !== 0) return
    e.preventDefault()
    uiViewerDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: uiViewerTx, ty: uiViewerTy }
    el.classList.add('is-dragging')
    try { stageImg.setPointerCapture(e.pointerId) } catch (err) {}
  })
  stageImg.addEventListener('pointermove', e => {
    if (!uiViewerDrag) return
    uiViewerTx = uiViewerDrag.tx + (e.clientX - uiViewerDrag.x)
    uiViewerTy = uiViewerDrag.ty + (e.clientY - uiViewerDrag.y)
    clampViewerPan()
    applyViewerTransform()
  })
  const endDrag = () => {
    if (!uiViewerDrag) return
    const dragId = uiViewerDrag.id
    uiViewerDrag = null
    el.classList.remove('is-dragging')
    try { stageImg.releasePointerCapture(dragId) } catch (err) {}
  }
  stageImg.addEventListener('pointerup', endDrag)
  stageImg.addEventListener('pointercancel', endDrag)
  stageImg.addEventListener('lostpointercapture', endDrag)

  uiViewer = el
  return el
}

function applyViewerTransform () {
  if (!uiViewer) return
  const img = uiViewer.querySelector('.ui-img-stage img')
  if (!img) return
  img.style.transform = 'translate3d(' + uiViewerTx.toFixed(1) + 'px,' + uiViewerTy.toFixed(1) + 'px,0) scale(' + uiViewerScale.toFixed(3) + ')'
  uiViewer.classList.toggle('is-zoomed', uiViewerScale > 1.01)
  const label = uiViewer.querySelector('.ui-img-zoom-label')
  if (label) label.textContent = Math.round(uiViewerScale * 100) + '%'
}

function clampViewerPan () {
  if (!uiViewer) return
  if (uiViewerScale <= 1.01) { uiViewerTx = 0; uiViewerTy = 0; return }
  const img = uiViewer.querySelector('.ui-img-stage img')
  if (!img) return
  const w = img.clientWidth || 0
  const h = img.clientHeight || 0
  // 允许拖动的范围：放大后超出视口的部分 + 少量余量，避免把图片拖丢
  const maxX = Math.max(0, ((w * uiViewerScale) - window.innerWidth) / 2) + w * (uiViewerScale - 1) * 0.25
  const maxY = Math.max(0, ((h * uiViewerScale) - window.innerHeight) / 2) + h * (uiViewerScale - 1) * 0.25
  uiViewerTx = Math.max(-maxX, Math.min(maxX, uiViewerTx))
  uiViewerTy = Math.max(-maxY, Math.min(maxY, uiViewerTy))
}

function setViewerZoom (next) {
  const clamped = Math.min(6, Math.max(1, next))
  uiViewerScale = clamped <= 1.01 ? 1 : clamped
  if (uiViewerScale === 1) { uiViewerTx = 0; uiViewerTy = 0 }
  clampViewerPan()
  applyViewerTransform()
}

function zoomViewer (factor) {
  if (!uiViewer || uiViewer.hidden) return
  setViewerZoom(uiViewerScale * factor)
}

function resetViewerZoom () {
  uiViewerScale = 1
  uiViewerTx = 0
  uiViewerTy = 0
  uiViewerDrag = null
  if (uiViewer) uiViewer.classList.remove('is-dragging')
  applyViewerTransform()
}

function downloadViewer () {
  const img = uiViewerList[uiViewerIndex]
  if (!img) return
  const src = img.currentSrc || img.src
  let name = String(img.alt || 'image').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 60) || 'image'
  if (!/\.[a-z0-9]{2,5}$/i.test(name)) {
    const m = src.split('?')[0].match(/\.([a-z0-9]{2,5})$/i)
    name += '.' + (m ? m[1] : 'png')
  }
  const a = document.createElement('a')
  a.href = src
  a.download = name
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => a.remove(), 0)
}

function paintViewer () {
  if (!uiViewer) return
  const img = uiViewerList[uiViewerIndex]
  if (!img) return
  const target = uiViewer.querySelector('.ui-img-stage img')
  const cap = uiViewer.querySelector('figcaption')
  const src = img.currentSrc || img.src
  target.src = src
  target.alt = img.alt || ''
  cap.textContent = img.alt || ''
  cap.hidden = !img.alt
  const multi = uiViewerList.length > 1
  uiViewer.classList.toggle('is-single', !multi)
  uiViewer.querySelector('.ui-img-count').textContent = multi ? (uiViewerIndex + 1) + ' / ' + uiViewerList.length : ''

  // 原图 / 下载：跨域图片不提供下载，避免把当前页导航走
  const origin = uiViewer.querySelector('.ui-img-origin')
  const dl = uiViewer.querySelector('.ui-img-download')
  const isHttp = /^https?:/i.test(src)
  let sameOrigin = false
  try { sameOrigin = isHttp && new URL(src, location.href).origin === location.origin } catch (e) {}
  if (origin) {
    origin.href = src
    origin.hidden = !isHttp
  }
  if (dl) dl.hidden = !sameOrigin
  resetViewerZoom()
}

function stepViewer (delta) {
  if (!uiViewer || uiViewerList.length < 2) return
  uiViewerIndex = (uiViewerIndex + delta + uiViewerList.length) % uiViewerList.length
  paintViewer()
}

function openViewer (img) {
  if (!img) return
  const list = Array.from(document.querySelectorAll('.theme-reco-content img.ui-zoomable'))
  const idx = list.indexOf(img)
  if (idx === -1) return
  uiViewerList = list
  uiViewerIndex = idx
  uiViewerReturnFocus = document.activeElement
  const el = getViewer()
  paintViewer()
  el.hidden = false
  document.documentElement.classList.add('ui-viewer-open')
  requestAnimationFrame(() => el.classList.add('is-open'))
  const closeBtn = el.querySelector('.ui-img-close')
  if (closeBtn) setTimeout(() => closeBtn.focus({ preventScroll: true }), 60)
}

function closeViewer () {
  if (!uiViewer || uiViewer.hidden) return
  uiViewer.classList.remove('is-open')
  resetViewerZoom()
  document.documentElement.classList.remove('ui-viewer-open')
  const active = document.activeElement
  if (uiViewerReturnFocus && typeof uiViewerReturnFocus.focus === 'function') {
    uiViewerReturnFocus.focus({ preventScroll: true })
  } else if (active && uiViewer.contains(active)) {
    active.blur()
  }
  setTimeout(() => {
    if (uiViewer && !uiViewer.classList.contains('is-open')) {
      uiViewer.hidden = true
      const im = uiViewer.querySelector('.ui-img-stage img')
      if (im) im.removeAttribute('src')
    }
  }, 240)
}

function setupImageViewer () {
  document.addEventListener('click', e => {
    const img = e.target.closest ? e.target.closest('.theme-reco-content img.ui-zoomable') : null
    if (img) {
      e.preventDefault()
      openViewer(img)
    }
  })
  document.addEventListener('keydown', e => {
    const t = e.target
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    if (typing) return
    if (e.key === 'Enter' || e.key === ' ') {
      const img = t && t.classList && t.classList.contains('ui-zoomable') ? t : null
      if (img) {
        e.preventDefault()
        openViewer(img)
      }
      return
    }
    if (!uiViewer || uiViewer.hidden) return
    if (e.key === 'Escape') { e.preventDefault(); closeViewer() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepViewer(-1) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepViewer(1) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomViewer(1.25) }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomViewer(1 / 1.25) }
    else if (e.key === '0') { e.preventDefault(); resetViewerZoom() }
  })
}

/* ---------------- 导航栏：滚动加深 + 大标题折叠 ---------------- */
function ensureNavTitle () {
  if (document.querySelector('.navbar .nav-page-title')) return
  const links = document.querySelector('.navbar .links')
  if (!links) return
  const span = document.createElement('span')
  span.className = 'nav-page-title'
  const navLinks = links.querySelector('.nav-links')
  if (navLinks && navLinks.parentNode === links) links.insertBefore(span, navLinks)
  else links.appendChild(span)
}

function setupNavbarScroll () {
  let ticking = false
  const update = () => {
    ticking = false
    const navbar = document.querySelector('.navbar')
    if (!navbar) return
    const y = window.scrollY || window.pageYOffset || 0
    navbar.classList.toggle('is-scrolled', y > 12)

    // 回顶按钮阅读进度环
    const doc = document.documentElement
    const max = doc.scrollHeight - window.innerHeight
    const pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0
    doc.style.setProperty('--ui-scroll-progress', pct.toFixed(1))

    const slot = navbar.querySelector('.nav-page-title')
    if (!slot) return
    const titleEl = document.querySelector(
      '.page-title .title, .page-title h1, .cat-index-head .cat-title, .timeline-content .year'
    )
    let text = ''
    if (titleEl) {
      const r = titleEl.getBoundingClientRect()
      if (r.bottom < 64) text = (titleEl.textContent || '').trim().slice(0, 42)
    }
    if (slot.textContent !== text) slot.textContent = text
    slot.classList.toggle('is-visible', !!text)
  }
  const onScroll = () => {
    if (!ticking) {
      ticking = true
      window.requestAnimationFrame(update)
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  update()
  setTimeout(update, 700)
  setTimeout(update, 2000)
}

/* ---------------- 外观中心面板 ---------------- */
const MODE_LABEL = { light: '晴昼', auto: '跟随系统', dark: '夜色' }

function buildPanel () {
  const panel = document.createElement('div')
  panel.className = 'ui-cc-panel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', '外观设置')
  panel.hidden = true
  panel.innerHTML =
    '<div class="ui-cc-head">' +
      '<span class="ui-cc-title">外观</span>' +
      '<button type="button" class="ui-cc-close" aria-label="关闭外观设置">✕</button>' +
    '</div>' +
    '<div class="ui-cc-body">' +
      '<div class="ui-cc-row">' +
        '<span class="ui-cc-label">界面风格</span>' +
        '<div class="ui-cc-seg" role="group" aria-label="界面风格">' +
          '<button type="button" data-style="swiftui">SwiftUI</button>' +
          '<button type="button" data-style="classic">经典</button>' +
        '</div>' +
      '</div>' +
      '<div class="ui-cc-row">' +
        '<span class="ui-cc-label">强调色</span>' +
        '<div class="ui-cc-dots" role="radiogroup" aria-label="强调色">' +
          ACCENTS.map(a =>
            '<button type="button" class="ui-cc-dot" data-accent="' + a + '" role="radio" aria-checked="false" aria-label="' + ACCENT_LABEL[a] + '" title="' + ACCENT_LABEL[a] + '"></button>'
          ).join('') +
        '</div>' +
      '</div>' +
      '<div class="ui-cc-row">' +
        '<span class="ui-cc-label">外观模式</span>' +
        '<div class="ui-cc-seg" role="group" aria-label="外观模式">' +
          '<button type="button" data-mode="light">晴昼</button>' +
          '<button type="button" data-mode="auto">自动</button>' +
          '<button type="button" data-mode="dark">夜色</button>' +
        '</div>' +
      '</div>' +
      '<div class="ui-cc-row">' +
        '<span class="ui-cc-label">正文字号</span>' +
        '<div class="ui-cc-seg" role="group" aria-label="正文字号">' +
          '<button type="button" data-font="sm">小</button>' +
          '<button type="button" data-font="md">标准</button>' +
          '<button type="button" data-font="lg">大</button>' +
        '</div>' +
      '</div>' +
      '<div class="ui-cc-row">' +
        '<span class="ui-cc-label">毛玻璃质感</span>' +
        '<button type="button" class="ui-cc-switch ui-cc-blur" role="switch" aria-checked="true" aria-label="毛玻璃质感"><span class="ui-cc-knob"></span></button>' +
      '</div>' +
      '<div class="ui-cc-row">' +
        '<span class="ui-cc-label">减少动态效果</span>' +
        '<button type="button" class="ui-cc-switch" role="switch" aria-checked="false" aria-label="减少动态效果"><span class="ui-cc-knob"></span></button>' +
      '</div>' +
    '</div>' +
    '<div class="ui-cc-foot">' +
      '<button type="button" class="ui-cc-reset">恢复默认设置</button>' +
      '<p class="ui-cc-tip">设置仅保存在本机浏览器</p>' +
    '</div>'
  return panel
}

let suppressOutsideClose = false
function selectThemeMode (mode) {
  // 复用主题自带的模式选择器逻辑，不改动其实现
  const items = Array.from(document.querySelectorAll('.color-mode-options li, .mode-options li'))
  const target = items.find(li => (li.textContent || '').trim() === MODE_LABEL[mode])
  if (target) {
    // 主题选择器的 li 在面板外，模拟点击会冒泡到 document 误触发「点击外部关闭」
    suppressOutsideClose = true
    try { target.click() } finally { suppressOutsideClose = false }
    return true
  }
  try { localStorage.setItem('mode', mode) } catch (e) {}
  return false
}

export function setupSwiftUITheme () {
  if (typeof document === 'undefined') return
  ensureStylesheet()
  polishSearch()
  setTimeout(polishSearch, 1200)
  polishCodeBlocks()
  setTimeout(polishCodeBlocks, 1500)
  markZoomableImages()
  setTimeout(markZoomableImages, 1500)
  markTables()
  setTimeout(markTables, 1500)
  setupImageViewer()
  applyPrefs()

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

  const panel = buildPanel()
  let trigger = null

  const syncPanel = () => {
    panel.querySelectorAll('[data-style]').forEach(b => {
      b.classList.toggle('is-active', b.getAttribute('data-style') === current)
    })
    const mode = readMode()
    panel.querySelectorAll('[data-mode]').forEach(b => {
      b.classList.toggle('is-active', b.getAttribute('data-mode') === mode)
    })
    const font = readFontScale()
    panel.querySelectorAll('[data-font]').forEach(b => {
      b.classList.toggle('is-active', b.getAttribute('data-font') === font)
    })
    const accent = readAccent()
    panel.querySelectorAll('.ui-cc-dot').forEach(b => {
      const on = b.getAttribute('data-accent') === accent
      b.classList.toggle('is-active', on)
      b.setAttribute('aria-checked', on ? 'true' : 'false')
    })
    const sw = panel.querySelector('.ui-cc-switch:not(.ui-cc-blur)')
    if (sw) sw.setAttribute('aria-checked', readReduceMotion() ? 'true' : 'false')
    const blurSw = panel.querySelector('.ui-cc-blur')
    if (blurSw) blurSw.setAttribute('aria-checked', readNoBlur() ? 'false' : 'true')
  }

  const syncButtons = () => {
    wrap.querySelectorAll('.ui-style-opt').forEach(btn => {
      const on = btn.getAttribute('data-style') === current
      btn.setAttribute('aria-pressed', on ? 'true' : 'false')
      btn.classList.toggle('is-active', on)
    })
    wrap.setAttribute('title', current === 'swiftui' ? '当前：Apple SwiftUI 风格，点击切换' : '当前：经典主题风格，点击切换')
    syncPanel()
  }

  const setStyle = next => {
    if (next === current) return
    current = next
    paint()
    syncButtons()
    try { localStorage.setItem(STYLE_KEY, current) } catch (err) {}
    showToast(current === 'swiftui' ? '已切换至 Apple SwiftUI 风格' : '已切换回经典主题风格')
  }

  wrap.addEventListener('click', e => {
    const compactBtn = e.target.closest('.ui-style-compact')
    const btn = compactBtn || e.target.closest('.ui-style-opt')
    if (!btn) return
    const next = compactBtn
      ? (current === 'swiftui' ? 'classic' : 'swiftui')
      : (btn.getAttribute('data-style') === 'classic' ? 'classic' : 'swiftui')
    setStyle(next)
  })

  /* 面板交互 */
  const placePanel = () => {
    if (!trigger) return
    const r = trigger.getBoundingClientRect()
    const w = panel.offsetWidth || 320
    const maxRight = Math.max(12, Math.round(window.innerWidth - w - 12))
    const right = Math.min(Math.max(12, Math.round(window.innerWidth - r.right)), maxRight)
    panel.style.top = Math.round(r.bottom + 10) + 'px'
    panel.style.right = right + 'px'
  }
  const openPanel = () => {
    panel.hidden = false
    syncPanel()
    placePanel()
    requestAnimationFrame(() => panel.classList.add('is-open'))
    if (trigger) trigger.setAttribute('aria-expanded', 'true')
    requestAnimationFrame(() => {
      if (!panel.classList.contains('is-open')) return
      setTimeout(() => {
        if (!panel.classList.contains('is-open')) return
        if (panel.contains(document.activeElement)) return
        const first = panel.querySelector('.ui-cc-seg button.is-active, .ui-cc-dot.is-active, .ui-cc-close')
        if (first) first.focus({ preventScroll: true })
      }, 80)
    })
  }
  const closePanel = () => {
    panel.classList.remove('is-open')
    if (trigger) trigger.setAttribute('aria-expanded', 'false')
    if (document.activeElement && panel.contains(document.activeElement) && trigger) {
      trigger.focus({ preventScroll: true })
    }
    setTimeout(() => { if (!panel.classList.contains('is-open')) panel.hidden = true }, 220)
  }
  const togglePanel = () => (panel.classList.contains('is-open') ? closePanel() : openPanel())

  panel.addEventListener('click', e => {
    const styleBtn = e.target.closest('[data-style]')
    const modeBtn = e.target.closest('[data-mode]')
    const fontBtn = e.target.closest('[data-font]')
    const switchBtn = e.target.closest('.ui-cc-switch')
    const closeBtn = e.target.closest('.ui-cc-close')
    const accentBtn = e.target.closest('.ui-cc-dot')
    const resetBtn = e.target.closest('.ui-cc-reset')
    if (styleBtn) {
      setStyle(styleBtn.getAttribute('data-style') === 'classic' ? 'classic' : 'swiftui')
    } else if (accentBtn) {
      const a = accentBtn.getAttribute('data-accent')
      const next = ACCENTS.indexOf(a) !== -1 ? a : 'blue'
      try { localStorage.setItem(ACCENT_KEY, next) } catch (err) {}
      applyPrefs()
      syncPanel()
      showToast('强调色：' + ACCENT_LABEL[next])
    } else if (resetBtn) {
      try {
        localStorage.removeItem(FONT_KEY)
        localStorage.removeItem(MOTION_KEY)
        localStorage.removeItem(ACCENT_KEY)
        localStorage.removeItem(NO_BLUR_KEY)
      } catch (err) {}
      setStyle('swiftui')
      applyPrefs()
      selectThemeMode('auto')
      syncPanel()
      showToast('已恢复默认外观设置')
    } else if (modeBtn) {
      const mode = modeBtn.getAttribute('data-mode')
      const ok = selectThemeMode(mode)
      setTimeout(syncPanel, 60)
      showToast(ok ? '外观模式：' + MODE_LABEL[mode] : '外观模式已保存，刷新后生效')
    } else if (fontBtn) {
      const f = fontBtn.getAttribute('data-font')
      try { localStorage.setItem(FONT_KEY, f === 'sm' || f === 'lg' ? f : 'md') } catch (err) {}
      applyPrefs()
      syncPanel()
    } else if (switchBtn) {
      if (switchBtn.classList.contains('ui-cc-blur')) {
        const next = !readNoBlur()
        try { localStorage.setItem(NO_BLUR_KEY, next ? '1' : '0') } catch (err) {}
        applyPrefs()
        syncPanel()
        showToast(next ? '已关闭毛玻璃质感' : '已开启毛玻璃质感')
      } else {
        const next = !readReduceMotion()
        try { localStorage.setItem(MOTION_KEY, next ? '1' : '0') } catch (err) {}
        applyPrefs()
        syncPanel()
        showToast(next ? '已开启减少动态效果' : '已恢复动态效果')
      }
    } else if (closeBtn) {
      closePanel()
    }
  })

  document.addEventListener('click', e => {
    if (suppressOutsideClose) return
    if (!panel.classList.contains('is-open')) return
    if (panel.contains(e.target) || (trigger && trigger.contains(e.target))) return
    closePanel()
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel.classList.contains('is-open')) closePanel()
  })
  window.addEventListener('resize', () => { if (panel.classList.contains('is-open')) placePanel() }, { passive: true })

  const ensureTrigger = () => {
    const exist = document.querySelector('.ui-cc-trigger')
    if (exist) {
      trigger = exist
      return true
    }
    const links = document.querySelector('.navbar .links')
    if (!links) return false
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'ui-cc-trigger'
    btn.setAttribute('aria-label', '外观设置')
    btn.setAttribute('aria-expanded', 'false')
    btn.setAttribute('title', '外观设置')
    btn.innerHTML =
      '<svg viewBox="0 0 20 20" aria-hidden="true">' +
      '<circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<circle cx="10" cy="6.4" r="1.25" fill="currentColor"/>' +
      '<circle cx="13.4" cy="10" r="1.25" fill="currentColor"/>' +
      '<circle cx="10" cy="13.6" r="1.25" fill="currentColor"/>' +
      '<circle cx="6.6" cy="10" r="1.25" fill="currentColor"/>' +
      '</svg>'
    btn.addEventListener('click', e => { e.stopPropagation(); togglePanel() })
    links.insertBefore(btn, links.firstChild)
    trigger = btn
    return true
  }

  const mount = () => {
    if (document.body && !wrap.parentNode) document.body.appendChild(wrap)
    if (document.body && !panel.parentNode) document.body.appendChild(panel)
    ensureTrigger()
    ensureNavTitle()
    syncButtons()
  }
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount, { once: true })
  syncButtons()

  // SPA 路由切换后内容重建：用 MutationObserver 做节流补挂（比定时轮询更稳）
  let moTimer = null
  const syncDom = () => {
    moTimer = null
    polishCodeBlocks()
    markZoomableImages()
    markTables()
    ensureNavTitle()
    ensureTrigger()
  }
  if (typeof MutationObserver !== 'undefined' && document.body) {
    const mo = new MutationObserver(() => {
      if (moTimer) return
      moTimer = setTimeout(syncDom, 320)
    })
    mo.observe(document.body, { childList: true, subtree: true })
  }
  let retries = 0
  const timer = setInterval(() => {
    retries++
    syncDom()
    if (retries > 40) clearInterval(timer)
  }, 3000)

  setupNavbarScroll()
}
