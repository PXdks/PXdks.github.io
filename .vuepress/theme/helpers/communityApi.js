/**
 * 评论区与浏览量共用的 API 封装。
 *
 * 线上数据由 server/ 里的独立服务保存；API 地址在 .vuepress/config.js 的
 * commentConfig.apiBase 配置。所有请求都在浏览器端发生，VuePress 构建期不访问网络。
 */
const VISITOR_KEY = 'pxdks-blog-visitor'
let sessionVisitorId = ''

function createVisitorId () {
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

/** 为本机访客生成稳定 ID，用于服务端按「页面 + 访客 + 自然日」去重计数。 */
export function getVisitorId () {
  try {
    const saved = localStorage.getItem(VISITOR_KEY)
    if (/^[a-f0-9]{32}$/.test(saved || '')) return saved
    const id = createVisitorId()
    localStorage.setItem(VISITOR_KEY, id)
    return id
  } catch (error) {
    // 无痕模式或禁用存储时退化为会话内 ID
    if (!sessionVisitorId) sessionVisitorId = createVisitorId()
    return sessionVisitorId
  }
}

function buildUrl (apiBase, route) {
  const raw = String(apiBase || '').trim()
  if (!raw) return ''
  try {
    const parsed = new URL(raw)
    // 托管服务用分享码限制访问：配置里可以直接写带 sharecode 的分享链接，
    // 每次 API 请求都把它带在查询参数里（不依赖跨站 Cookie）。
    const sharecode = parsed.searchParams.get('sharecode')
    const basePath = parsed.pathname.replace(/\/+$/, '')
    let url = parsed.origin + basePath + route
    if (sharecode) {
      url += (url.includes('?') ? '&' : '?') + 'sharecode=' + encodeURIComponent(sharecode)
    }
    return url
  } catch (error) {
    return raw.replace(/\/+$/, '') + route
  }
}

function request (apiBase, route, options = {}) {
  const url = buildUrl(apiBase, route)
  if (!url) return Promise.reject(new Error('未配置评论服务地址'))
  const headers = { Accept: 'application/json', ...(options.headers || {}) }
  if (options.body) headers['Content-Type'] = 'application/json'
  return fetch(url, { ...options, headers }).then(async res => {
    let data = null
    try {
      data = await res.json()
    } catch (error) {
      // 非 JSON 响应（例如网关错误页）统一走下面的状态码报错
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `请求失败（${res.status}）`)
      err.status = res.status
      throw err
    }
    return data || {}
  })
}

export function fetchCommunity (apiBase, path) {
  return request(apiBase, `/api/community?path=${encodeURIComponent(path)}`)
}

export function fetchViews (apiBase, path) {
  return request(apiBase, `/api/community/views?path=${encodeURIComponent(path)}`)
}

export function recordView (apiBase, path) {
  return request(apiBase, '/api/community/view', {
    method: 'POST',
    body: JSON.stringify({ path, visitor: getVisitorId() })
  })
}

export function postComment (apiBase, path, { nick, content, parentId }) {
  return request(apiBase, '/api/community/comments', {
    method: 'POST',
    body: JSON.stringify({ path, nick, content, parentId: parentId || null })
  })
}

/** 读取构建产物里的静态浏览量基线，仅在评论服务不可用时降级展示。 */
let baselinePromise = null
export function loadViewBaseline () {
  if (baselinePromise) return baselinePromise
  baselinePromise = fetch('/views.json')
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
  return baselinePromise
}
