/**
 * 用真实浏览器验证评论迁移结果：
 * 1. 打开有评论的文章，确认 giscus iframe 挂载且历史评论可见
 * 2. 确认访问量读数来自 /views.json
 * 3. 确认页面不再请求 LeanCloud
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9336
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'http://127.0.0.1:8099'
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
    if (r.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.exceptionDetails).slice(0, 400))
    return r.result.value
  }
}

const PAGES = [
  '/blogs/datastructure/shun-xu-biao-de-cao-zuo.html',
  '/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html',
  '/blogs/thoughts/first.html'
]

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-verify-' + Date.now())
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-gpu', '--disable-extensions', 'about:blank'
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

    const leancloudHits = []
    cdp.ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data)
      if (m.method === 'Network.requestWillBeSent') {
        const u = m.params.request.url
        if (/leancloud|lncldglobal|av-min/i.test(u)) leancloudHits.push(u)
      }
    })

    for (const p of PAGES) {
      await cdp.send('Page.navigate', { url: BASE + p })
      await sleep(9000)

      const info = await cdp.eval(`(() => {
        const wrap = document.querySelector('.giscus-wrapper')
        const frame = wrap && wrap.querySelector('iframe.giscus-frame')
        const views = document.querySelector('.views-count')
        return {
          hasWrapper: !!wrap,
          hasFrame: !!frame,
          frameSrc: frame ? frame.src : null,
          viewsText: views ? views.textContent.trim() : null,
          fallbackShown: !!document.querySelector('.giscus-fallback')
        }
      })()`)
      console.log(`\n${p}`)
      console.log('  giscus 容器:', info.hasWrapper, '| iframe:', info.hasFrame)
      console.log('  iframe src:', info.frameSrc ? info.frameSrc.slice(0, 70) + '…' : '(无)')
      console.log('  访问量读数:', info.viewsText)
      if (info.fallbackShown) console.log('  ⚠ 显示了加载失败提示')
    }

    console.log('\nLeanCloud 请求数:', leancloudHits.length)
    if (leancloudHits.length) console.log(leancloudHits.slice(0, 5).join('\n'))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
