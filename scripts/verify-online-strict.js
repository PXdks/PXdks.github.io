/**
 * 严格验证线上评论区：滚动到评论区触发懒加载，等待 iframe 完成加载，
 * 检查是否出现失败提示，并抓取 iframe 实际请求的 discussion 编号。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9338
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const TARGETS = process.argv.slice(2).filter(a => a.startsWith('/'))
const PAGES = TARGETS.length ? TARGETS : [
  '/blogs/datastructure/shun-xu-biao-de-cao-zuo.html',
  '/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html',
  '/blogs/thoughts/first.html'
]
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
    this.ws = ws; this.id = 0; this.pending = new Map(); this.reqs = []
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      }
      if (msg.method === 'Network.requestWillBeSent') {
        this.reqs.push(msg.params.request.url)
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

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-strict-' + Date.now())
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
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__giscusMsgs = [];
        window.addEventListener('message', function (e) {
          if (e.origin === 'https://giscus.app') window.__giscusMsgs.push(JSON.stringify(e.data).slice(0, 300));
        }, true);
      `
    })

    for (const p of PAGES) {
      cdp.reqs.length = 0
      await cdp.send('Page.navigate', { url: BASE + p })
      await sleep(6000)
      // 滚动到评论区，触发懒加载
      await cdp.eval(`(() => {
        const el = document.querySelector('.giscus-wrapper') || document.querySelector('#giscus');
        if (el) el.scrollIntoView({ block: 'center' });
        return true;
      })()`)
      await sleep(14000)

      const info = await cdp.eval(`(() => {
        const wrap = document.querySelector('.giscus-wrapper')
        const frame = wrap && wrap.querySelector('iframe.giscus-frame')
        const views = document.querySelector('.views-count')
        return {
          hasFrame: !!frame,
          frameSrc: frame ? frame.src : null,
          viewsText: views ? views.textContent.trim() : null,
          fallback: !!document.querySelector('.giscus-fallback'),
          fallbackText: (document.querySelector('.giscus-fallback') || {}).textContent || null,
          msgs: window.__giscusMsgs || []
        }
      })()`)

      console.log(`\n=== ${p}`)
      console.log('  iframe:', info.hasFrame, '| 访问量:', info.viewsText)
      console.log('  失败提示:', info.fallback, info.fallback ? '→ ' + info.fallbackText.replace(/\s+/g, ' ').trim().slice(0, 90) : '')
      if (info.msgs.length) console.log('  giscus 消息:', info.msgs.join(' | ').slice(0, 200))
      const giscusReqs = cdp.reqs.filter(u => /giscus\.app/.test(u))
      console.log('  giscus 请求数:', giscusReqs.length)
      const lean = cdp.reqs.filter(u => /leancloud|lncldglobal|av-min/i.test(u))
      if (lean.length) console.log('  ⚠ LeanCloud 请求:', lean.length)
    }
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
