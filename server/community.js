const http = require('http')
const crypto = require('crypto')
const store = require('./cloud-store')
const { describeDevice } = require('./device-label')
const { lookupLocation, normalizeIp } = require('./location')

const port = Number(process.env.PORT || process.env.COMMUNITY_PORT || 3001)
const host = process.env.COMMUNITY_HOST || '0.0.0.0'
// 公开站点与本地开发地址；可用 COMMUNITY_ORIGINS 覆盖（逗号分隔）
const defaultOrigins = [
  'https://pxdks.github.io',
  'https://www.pxdks.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:8099',
  'http://127.0.0.1:8099'
]
const allowed = new Set((process.env.COMMUNITY_ORIGINS || defaultOrigins.join(','))
  .split(',').map(s => s.trim()).filter(Boolean))

const limits = new Map()
const DAY = 86400000
const MAX_COMMENTS = 20000
const validPath = p => typeof p === 'string' && /^\/(?:[\p{L}\p{N}_.%-]+\/?)*$/u.test(p) && p.length <= 500 && !p.includes('..')
const clean = (s, max) => typeof s === 'string' ? s.trim().slice(0, max) : ''

function limited (key, max, period) {
  const now = Date.now()
  let entry = limits.get(key)
  if (!entry || now >= entry.until) {
    entry = { count: 0, until: now + period }
    limits.set(key, entry)
  }
  return ++entry.count > max
}
setInterval(() => {
  const now = Date.now()
  for (const [key, value] of limits) if (value.until < now) limits.delete(key)
}, 60000).unref()

function send (res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  })
  res.end(JSON.stringify(body))
}

async function readBody (req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > 16384) throw new Error('请求过大')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  const parsed = text ? JSON.parse(text) : {}
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('请求格式错误')
  return parsed
}

function clientIp (req) {
  const forwarded = req.headers['x-forwarded-for']
  const real = req.headers['x-real-ip']
  return normalizeIp(forwarded || real || req.socket.remoteAddress || '')
}

function publicComment (c, likeInfo) {
  const item = {
    id: c.id,
    path: c.path,
    nick: c.nick,
    content: c.content,
    createdAt: c.createdAt,
    location: c.location || '未知',
    device: c.device || '未知设备',
    parentId: c.parentId || null
  }
  if (likeInfo) {
    item.likes = Number(likeInfo.counts[c.id] || 0)
    item.liked = likeInfo.likedSet.has(c.id)
  }
  return item
}

function likerKeyFor (req, ip) {
  // 点赞去重只按访客 IP 哈希（加固定盐，不落库原始 IP），换浏览器也能取消自己的赞
  return crypto.createHash('sha256').update('pxdks-cc-like-v1:' + ip).digest('hex')
}

let lastCleanupDay = 0

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin
  // 只允许博客自身与本地开发地址跨站调用
  if (origin && !allowed.has(origin)) return send(res, 403, { error: '来源不允许' })
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }

  try {
    const url = new URL(req.url, 'http://localhost')
    if (req.method === 'GET' && (url.pathname === '/health' || url.pathname === '/api/community/health')) {
      return send(res, 200, { ok: true, comments: await store.countComments() })
    }

    if (req.method === 'GET' && url.pathname === '/api/community/views') {
      const page = url.searchParams.get('path')
      if (!validPath(page)) return send(res, 400, { error: '页面地址无效' })
      return send(res, 200, { views: await store.getViews(page) })
    }

    if (req.method === 'GET' && url.pathname === '/api/community') {
      const page = url.searchParams.get('path')
      if (!validPath(page)) return send(res, 400, { error: '页面地址无效' })
      const ip = clientIp(req)
      const { views, comments } = await store.getPage(page)
      // 点赞查询失败不影响评论列表返回
      let likeInfo = null
      try {
        const raw = await store.getLikes(page, likerKeyFor(req, ip))
        likeInfo = { counts: raw.counts, likedSet: new Set(raw.liked) }
      } catch (e) {
        console.error('[community] likes read skipped:', e && e.message)
      }
      return send(res, 200, { views, comments: comments.map(c => publicComment(c, likeInfo)) })
    }

    if (req.method !== 'POST' || !['/api/community/view', '/api/community/comments', '/api/community/like'].includes(url.pathname)) {
      return send(res, 404, { error: '接口不存在' })
    }
    if (!(req.headers['content-type'] || '').startsWith('application/json')) {
      return send(res, 415, { error: '需要 JSON 请求' })
    }

    const body = await readBody(req)
    if (!validPath(body.path)) return send(res, 400, { error: '页面地址无效' })
    const ip = clientIp(req)

    if (url.pathname === '/api/community/view') {
      if (!/^[a-f0-9]{32,64}$/.test(body.visitor || '')) return send(res, 400, { error: '访客标识无效' })
      const page = body.path
      const key = crypto.createHash('sha256').update(page + ':' + body.visitor).digest('hex')
      const day = Math.floor(Date.now() / DAY)
      let counted = false
      let views = await store.getViews(page)
      if (!(await store.seenToday(key, day)) && !limited('view:' + ip, 300, 60000)) {
        await store.markSeen(key, day)
        views = await store.incrementViews(page)
        counted = true
      }
      if (lastCleanupDay !== day) {
        lastCleanupDay = day
        store.cleanupSeen(day).catch(() => {})
      }
      return send(res, 200, { views, counted })
    }

    // 点赞 / 取消点赞（切换式）
    if (url.pathname === '/api/community/like') {
      if (limited('like:' + ip, 30, 60000)) return send(res, 429, { error: '操作过于频繁，请稍后再试' })
      const commentId = clean(body.commentId, 64)
      if (!commentId || !/^[a-zA-Z0-9_-]+$/.test(commentId)) {
        return send(res, 400, { error: '评论标识无效' })
      }
      const samePage = await store.listComments(body.path)
      if (!samePage.some(c => c.id === commentId)) {
        return send(res, 404, { error: '评论不存在' })
      }
      const result = await store.toggleLike(commentId, likerKeyFor(req, ip))
      return send(res, 200, result)
    }

    // 发表评论
    const nick = clean(body.nick, 30)
    const content = clean(body.content, 2000)
    if (!nick || !content) return send(res, 400, { error: '请填写昵称和评论内容' })
    if (typeof body.content === 'string' && body.content.length > 2000) {
      return send(res, 400, { error: '评论内容请控制在 2000 字以内' })
    }
    if ((await store.countComments()) >= MAX_COMMENTS) {
      return send(res, 503, { error: '评论数量已达上限，暂时无法提交' })
    }
    if (limited('comment:' + ip, 6, 60000)) return send(res, 429, { error: '提交过于频繁，请稍后再试' })

    let parentId = null
    if (body.parentId) {
      const samePage = await store.listComments(body.path)
      const target = samePage.find(c => c.id === body.parentId)
      if (target) parentId = target.id
    }

    const location = clean(await lookupLocation(ip), 60) || '未知'
    const saved = await store.addComment({
      id: crypto.randomBytes(16).toString('hex'),
      path: body.path,
      nick,
      content,
      createdAt: new Date().toISOString(),
      location,
      device: describeDevice(req.headers['user-agent'] || ''),
      parentId
    })
    return send(res, 201, { comment: publicComment(saved) })
  } catch (error) {
    if (error && error.message === '请求过大') return send(res, 413, { error: '请求内容过大' })
    if (error instanceof SyntaxError) return send(res, 400, { error: '请求格式错误' })
    console.error('[community] request failed:', (error && error.code) || '', error && error.message)
    return send(res, 500, { error: '服务暂时不可用，请稍后再试' })
  }
})

server.listen(port, host, () => console.log(`Community API listening on ${host}:${port}`))
