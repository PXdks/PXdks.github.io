const http = require('http')
const path = require('path')
const crypto = require('crypto')
const { createStore } = require('./community-store')
const { describeDevice } = require('./device-label')
const { lookupLocation, normalizeIp } = require('./location')

const port = Number(process.env.PORT || process.env.COMMUNITY_PORT || 3001)
const host = process.env.COMMUNITY_HOST || '0.0.0.0'
const store = createStore(
  process.env.COMMUNITY_DATA_FILE || path.join(__dirname, 'data/community.json'),
  path.join(__dirname, 'seed.json')
)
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

function publicComment (c) {
  return {
    id: c.id,
    path: c.path,
    nick: c.nick,
    content: c.content,
    createdAt: c.createdAt,
    location: c.location || '未知',
    device: c.device || '未知设备',
    parentId: c.parentId || null
  }
}

function pageComments (page) {
  return store.data.comments
    .filter(c => c.path === page)
    .slice()
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .map(publicComment)
}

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
      return send(res, 200, { ok: true, comments: store.data.comments.length })
    }

    if (req.method === 'GET' && url.pathname === '/api/community/views') {
      const page = url.searchParams.get('path')
      if (!validPath(page)) return send(res, 400, { error: '页面地址无效' })
      return send(res, 200, { views: store.data.views[page] || 0 })
    }

    if (req.method === 'GET' && url.pathname === '/api/community') {
      const page = url.searchParams.get('path')
      if (!validPath(page)) return send(res, 400, { error: '页面地址无效' })
      return send(res, 200, { views: store.data.views[page] || 0, comments: pageComments(page) })
    }

    if (req.method !== 'POST' || !['/api/community/view', '/api/community/comments'].includes(url.pathname)) {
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
      if (store.data.seen[key] !== day && !limited('view:' + ip, 300, 60000)) {
        store.data.seen[key] = day
        // 只保留当天的去重记录，避免文件无限增长
        for (const k of Object.keys(store.data.seen)) if (store.data.seen[k] < day) delete store.data.seen[k]
        store.data.views[page] = (store.data.views[page] || 0) + 1
        store.save()
        counted = true
      }
      return send(res, 200, { views: store.data.views[page] || 0, counted })
    }

    // 发表评论
    const nick = clean(body.nick, 30)
    const content = clean(body.content, 2000)
    if (!nick || !content) return send(res, 400, { error: '请填写昵称和评论内容' })
    if (typeof body.content === 'string' && body.content.length > 2000) {
      return send(res, 400, { error: '评论内容请控制在 2000 字以内' })
    }
    if (store.data.comments.length >= MAX_COMMENTS) return send(res, 503, { error: '评论数量已达上限，暂时无法提交' })
    if (limited('comment:' + ip, 6, 60000)) return send(res, 429, { error: '提交过于频繁，请稍后再试' })

    let parentId = null
    if (body.parentId) {
      const target = store.data.comments.find(c => c.id === body.parentId && c.path === body.path)
      if (target) parentId = target.id
    }

    const location = clean(await lookupLocation(ip), 60) || '未知'
    const comment = {
      id: crypto.randomBytes(16).toString('hex'),
      path: body.path,
      nick,
      content,
      createdAt: new Date().toISOString(),
      location,
      device: describeDevice(req.headers['user-agent'] || ''),
      parentId
    }
    store.data.comments.push(comment)
    store.save()
    return send(res, 201, { comment: publicComment(comment) })
  } catch (error) {
    if (error && error.message === '请求过大') return send(res, 413, { error: '请求内容过大' })
    if (error instanceof SyntaxError) return send(res, 400, { error: '请求格式错误' })
    return send(res, 500, { error: '服务暂时不可用，请稍后再试' })
  }
})

server.listen(port, host, () => console.log(`Community API listening on ${host}:${port}`))
