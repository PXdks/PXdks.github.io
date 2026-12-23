/**
 * 页面浏览量：Vercount 公共计数器（https://vercount.one）。
 *
 * 免费、免注册、无需后端；没有积分/额度门槛。访问页面时向它的日志接口
 * POST 一次，响应同时带回 page_pv（本页）、site_pv（全站）和 site_uv。
 * 同一页面路径的一次加载只请求一次（页头与页脚的两个读数共用结果），
 * UV 用与官方脚本相同的 Cookie 去重。
 *
 * 接口不可用时由调用方回退到 /views.json 里的历史基线，页面不会空白。
 */
const VERCOUNT_API = 'https://events.vercount.one/api/v2/log'
const VISITOR_COOKIE_PREFIX = 'vercount_uv_'

let current = { url: '', promise: null }
let baselinePromise = null

function cookieName () {
  const host = (window.location && window.location.host) || 'unknown-host'
  return VISITOR_COOKIE_PREFIX + host.replace(/[^a-zA-Z0-9_-]/g, '_')
}

function hasVisited () {
  const name = cookieName()
  return document.cookie.split('; ').some(item => item.startsWith(name + '='))
}

function markVisited () {
  try {
    document.cookie = `${cookieName()}=1; path=/; max-age=31536000; samesite=lax`
  } catch (error) {
    // Cookie 被禁用时只是无法去重 UV，不影响计数展示
  }
}

function pickNumber (value) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

function normalize (payload) {
  if (!payload || typeof payload !== 'object') return null
  const data = payload.data && typeof payload.data === 'object' ? payload.data : payload
  if (payload.status === 'error' && !payload.data) return null
  if (data.site_pv === undefined && data.page_pv === undefined) return null
  return {
    site_pv: pickNumber(data.site_pv),
    page_pv: pickNumber(data.page_pv),
    site_uv: pickNumber(data.site_uv)
  }
}

/**
 * 上报当前页面一次浏览并取回计数。
 * 同一 URL 的并发调用复用同一个请求；SPA 切换路由后 URL 变化会重新上报。
 */
export function fetchViewStats () {
  const { origin, pathname } = window.location
  const url = origin + pathname
  if (current.url === url && current.promise) return current.promise

  const isNewUv = !hasVisited()
  if (isNewUv) markVisited()

  const promise = fetch(VERCOUNT_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, isNewUv })
  })
    .then(res => (res.ok ? res.json() : null))
    .then(normalize)
    .catch(() => null)

  current = { url, promise }
  return promise
}

/** 读取构建产物里的历史浏览量基线（Vercount 不可用时的只读降级）。 */
export function loadViewBaseline () {
  if (baselinePromise) return baselinePromise
  baselinePromise = fetch('/views.json')
    .then(res => (res.ok ? res.json() : null))
    .catch(() => null)
  return baselinePromise
}
