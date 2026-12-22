/**
 * 抓取 giscus iframe 内部发出的 GraphQL 请求与真实的 location.pathname，
 * 用于定位「Discussion not found」的原因（标题匹配不上 / 分类不符 / 路径不同）。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9341
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const TARGET = (process.argv[2] && process.argv[2].trim()) || '/blogs/thoughts/first.html'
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
    this.ws = ws; this.id = 0; this.pending = new Map(); this.posts = []; this.msgs = []
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      }
      if (msg.method === 'Network.requestWillBeSent') {
        const r = msg.params.request
        if (/graphql|api\.github\.com/.test(r.url)) {
          this.posts.push({ url: r.url, body: r.postData || '' })
        }
      }
      if (msg.method === 'Runtime.consoleAPICalled') {
        this.msgs.push('[' + msg.params.type + '] ' + msg.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300))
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
  const profile = path.join(os.tmpdir(), 'cdp-gq-' + Date.now())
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
      source: `window.__g = []; window.addEventListener('message', function(e){ if(e.origin==='https://giscus.app') window.__g.push(JSON.stringify(e.data).slice(0,300)); }, true);`
    })

    await cdp.send('Page.navigate', { url: BASE + TARGET })
    await sleep(6000)
    await cdp.eval(`(() => { const el = document.querySelector('.giscus-wrapper'); if (el) el.scrollIntoView({block:'center'}); return true; })()`)
    await sleep(14000)

    const info = await cdp.eval(`(() => ({
      href: location.href,
      pathname: location.pathname,
      frames: Array.from(document.querySelectorAll('iframe')).map(f => f.src.slice(0, 400)),
      msgs: window.__g || []
    }))()`)

    console.log('真实 URL     :', info.href)
    console.log('pathname     :', info.pathname)
    console.log('\niframe src:')
    info.frames.forEach(f => console.log('  ', f))
    console.log('\ngiscus 消息:', info.msgs.join(' | ') || '(无)')

    console.log('\nGitHub GraphQL 请求:')
    cdp.posts.forEach((p, i) => {
      console.log(`\n[${i + 1}] ${p.url}`)
      if (p.body) {
        try {
          const j = JSON.parse(p.body)
          const s = JSON.stringify(j)
          // 只打印关键部分：搜索词、仓库、分类
          console.log('  ', s.slice(0, 900))
        } catch (e) { console.log('  ', p.body.slice(0, 500)) }
      }
    })

    console.log('\n控制台:')
    cdp.msgs.slice(0, 12).forEach(m => console.log('  ', m))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
