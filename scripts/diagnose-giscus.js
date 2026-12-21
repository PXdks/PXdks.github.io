/**
 * 排查 giscus 加载失败提示的来源：捕获 giscus iframe 的 postMessage 错误内容。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9337
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'http://127.0.0.1:8099'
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
    this.ws = ws; this.id = 0; this.pending = new Map(); this.logs = []
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      }
      if (msg.method === 'Runtime.consoleAPICalled') {
        this.logs.push('[console.' + msg.params.type + '] ' + msg.params.args.map(a => a.value || a.description || '').join(' '))
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        this.logs.push('[exception] ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 300))
      }
      if (msg.method === 'Network.loadingFailed') {
        this.logs.push('[netfail] ' + JSON.stringify(msg.params).slice(0, 200))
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
  const profile = path.join(os.tmpdir(), 'cdp-diag-' + Date.now())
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

    // 在页面脚本前记录所有来自 giscus 的 postMessage
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__giscusMsgs = [];
        window.addEventListener('message', function (e) {
          if (e.origin === 'https://giscus.app') {
            window.__giscusMsgs.push(JSON.stringify(e.data).slice(0, 400));
          }
        }, true);
      `
    })

    await cdp.send('Page.navigate', { url: BASE + TARGET })
    await sleep(12000)

    const res = await cdp.eval(`(() => ({
      msgs: window.__giscusMsgs || [],
      fallback: !!document.querySelector('.giscus-fallback'),
      frame: !!document.querySelector('iframe.giscus-frame')
    }))()`)

    console.log('页面:', TARGET)
    console.log('iframe:', res.frame, '| 失败提示:', res.fallback)
    console.log('来自 giscus 的消息:')
    res.msgs.forEach(m => console.log('  ', m))
    console.log('\n控制台/网络日志:')
    cdp.logs.slice(0, 15).forEach(l => console.log('  ', l))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
