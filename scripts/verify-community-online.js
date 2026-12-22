/**
 * 只读验证（不改评论数据）：历史评论渲染、地点/设备字段、浏览量累加去重、无失败请求。
 * 用法：PREVIEW_BASE=https://pxdks.github.io node scripts/verify-community-online.js
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')
const fs = require('fs')

const PORT = 9338
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const sleep = ms => new Promise(r => setTimeout(r, ms))

function httpGet (url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let b = ''
      res.on('data', d => (b += d))
      res.on('end', () => { try { resolve(JSON.parse(b)) } catch (e) { reject(e) } })
    }).on('error', reject)
  })
}
async function waitForDevtools () {
  for (let i = 0; i < 60; i++) {
    try { return await httpGet(`http://127.0.0.1:${PORT}/json/version`) } catch (e) { await sleep(500) }
  }
  throw new Error('devtools not ready')
}
class CDP {
  constructor (ws) {
    this.ws = ws; this.id = 0; this.pending = new Map()
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      }
    })
  }
  send (method, params = {}) {
    const id = ++this.id
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }
  async eval (expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.exceptionDetails).slice(0, 600))
    return r.result.value
  }
  async waitFor (expression, timeout = 15000) {
    const end = Date.now() + timeout
    while (Date.now() < end) {
      if (await this.eval(expression)) return true
      await sleep(300)
    }
    return false
  }
}

const PAGES = [
  ['/blogs/datastructure/shun-xu-biao-de-cao-zuo.html', 5],
  ['/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html', 3],
  ['/blogs/thoughts/first.html', 1]
]

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-community-online-' + Date.now())
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-gpu', '--disable-extensions', '--window-size=1280,1000', 'about:blank'
  ], { stdio: 'ignore' })
  try {
    await waitForDevtools()
    const targets = await httpGet(`http://127.0.0.1:${PORT}/json/list`)
    const page = targets.find(t => t.type === 'page')
    const ws = new WebSocket(page.webSocketDebuggerUrl)
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej) })
    const cdp = new CDP(ws)
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Network.enable')

    const failed = []
    const apiRequests = []
    const exceptions = []
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data)
      if (m.method === 'Network.requestWillBeSent' && /\/api\/community/.test(m.params.request.url)) apiRequests.push(m.params.request.url)
      if (m.method === 'Network.loadingFailed') failed.push(m.params.errorText + ' ' + (m.params.requestId || ''))
      if (m.method === 'Runtime.exceptionThrown') exceptions.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text)
    })

    console.log('测试站点:', BASE)
    let firstPageViews = null
    for (const [p, expected] of PAGES) {
      await cdp.send('Page.navigate', { url: BASE + p })
      const ok = await cdp.waitFor(`document.querySelectorAll('.community-comments .cc-item').length >= ${expected === 5 ? 3 : expected}`, 30000)
      await cdp.waitFor(`(() => { const v = document.querySelector('.views-count'); return v && v.textContent.trim() !== '…' })()`, 10000)
      await sleep(400)
      const info = await cdp.eval(`(() => {
        const wraps = [...document.querySelectorAll('.community-comments')].filter(el => el.offsetParent !== null)
        const wrap = wraps[0]
        const views = [...document.querySelectorAll('.views-count')].map(el => el.textContent.trim())
        if (!wrap) return { ok: false, views }
        const items = [...wrap.querySelectorAll('.cc-item')]
        const allComments = [...wrap.querySelectorAll('.cc-item, .cc-reply')]
        return {
          ok: true,
          title: wrap.querySelector('.cc-title').textContent.replace(/\\s+/g, ' ').trim(),
          views,
          roots: items.length,
          total: allComments.length,
          state: wrap.querySelector('.cc-state') ? wrap.querySelector('.cc-state').textContent.trim() : null,
          first: items[0] ? {
            author: items[0].querySelector('.cc-author').textContent.trim(),
            time: items[0].querySelector('.cc-time').textContent.trim(),
            tags: [...items[0].querySelectorAll(':scope > .cc-body > .cc-tags .cc-tag')].map(t => t.textContent.trim()),
            text: items[0].querySelector(':scope > .cc-body > .cc-text').textContent.trim(),
            replies: items[0].querySelectorAll('.cc-reply').length
          } : null,
          formVisible: !!wrap.querySelector('.cc-form') && wrap.querySelector('.cc-form').offsetParent !== null
        }
      })()`)
      console.log(`\n${p}`)
      console.log('  渲染:', info.ok, '| 标题:', info.title, '| 根评论:', info.roots, '| 含回复总数:', info.total, '| 访问量:', (info.views || []).join(' / '), '| 表单:', info.formVisible)
      if (info.first) console.log('  首条:', JSON.stringify(info.first))
      if (info.state) console.log('  状态文案:', info.state)
      if (!ok || !info.ok || info.total !== expected) throw new Error(`${p} 评论数量不符：期望 ${expected}，实际 ${info.total}`)
      if (firstPageViews === null) {
        firstPageViews = Number(info.views[0])
        // 同一访客刷新不应重复计数
        await cdp.send('Page.reload', {})
        await cdp.waitFor(`document.querySelectorAll('.community-comments .cc-item').length >= 3 && (() => { const v = document.querySelector('.views-count'); return v && v.textContent.trim() !== '…' })()`, 40000)
        await sleep(600)
        const after = await cdp.eval(`(() => { const v = document.querySelector('.views-count'); return v ? v.textContent.trim() : '' })()`)
        console.log('\n  同一访客刷新后访问量:', after, '（刷新前:', firstPageViews, '）')
        if (Number(after) !== firstPageViews) throw new Error('同一访客刷新被重复计数')
      }
    }

    // 截图（最后一页 first.html）
    await cdp.eval(`document.querySelector('.community-comments').scrollIntoView({ block: 'start' })`)
    await sleep(400)
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' })
    const shotPath = path.join(process.cwd(), '.shots', 'community-online.png')
    fs.mkdirSync(path.dirname(shotPath), { recursive: true })
    fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'))
    console.log('\n截图:', shotPath)
    console.log('API 请求:', apiRequests.length, '| 网络失败:', failed.length, '| JS 异常:', exceptions.length)
    apiRequests.slice(0, 4).forEach(u => console.log('  →', u.replace(/sharecode=[^&]+/, 'sharecode=***')))
    if (failed.length) console.log('  失败:', failed.slice(0, 5).join(' ; '))
    if (exceptions.length) console.log('  异常:', exceptions.slice(0, 3).join(' ; '))
    if (failed.length || exceptions.length) throw new Error('页面存在网络失败或 JS 异常')
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
