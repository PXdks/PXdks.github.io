/**
 * 自建评论服务（server/community.js，部署在 WorkBuddy 云服务）的浏览器端封装。
 *
 * - API 地址来自 .vuepress/config.js 的 commentConfig.apiBase，可带 sharecode。
 * - 请求都在浏览器端发出：服务端据此识别访客 IP 归属地与浏览器 UA，
 *   把「时间 / 归属地 / 设备」写入每条评论，前端只负责展示。
 * - 超时、断网、5xx 都抛错，评论区组件据此自动降级到 giscus。
 */
function buildUrl (apiBase, route) {
  const raw = String(apiBase || '').trim()
  if (!raw) return ''
  try {
    const parsed = new URL(raw)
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

async function request (apiBase, route, options = {}) {
  const url = buildUrl(apiBase, route)
  if (!url) throw new Error('未配置评论服务地址')

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), options.timeout || 12000) : null
  const headers = { Accept: 'application/json', ...(options.headers || {}) }
  if (options.body) headers['Content-Type'] = 'application/json'

  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      body: options.body,
      headers,
      signal: controller ? controller.signal : undefined
    })
    let data = null
    try {
      data = await res.json()
    } catch (error) {
      // 非 JSON 响应（例如网关错误页）交给下面按状态码统一报错
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `请求失败（${res.status}）`)
      err.status = res.status
      throw err
    }
    return data || {}
  } catch (error) {
    if (error && error.name === 'AbortError') {
      const err = new Error('评论服务响应超时')
      err.timeout = true
      throw err
    }
    throw error
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function fetchCommunity (apiBase, path) {
  return request(apiBase, `/api/community?path=${encodeURIComponent(path)}`)
}

export function postComment (apiBase, path, { nick, content, parentId }) {
  return request(apiBase, '/api/community/comments', {
    method: 'POST',
    body: JSON.stringify({ path, nick, content, parentId: parentId || null })
  })
}

export function toggleCommentLike (apiBase, path, commentId) {
  return request(apiBase, '/api/community/like', {
    method: 'POST',
    body: JSON.stringify({ path, commentId }),
    timeout: 8000
  })
}
