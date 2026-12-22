/**
 * 抓取 giscus iframe 内部的真实 GraphQL 请求与响应。
 *
 * 之前漏掉流量，是因为 giscus 的 iframe 是跨域 out-of-process 目标，
 * 需要 Target.setAutoAttach(flatten) 才能拿到它的 Network 事件。
 * 拿到真实 query 和响应，才能确定「Discussion not found」是搜索没命中还是权限不足。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9342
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

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-iframe-' + Date.now())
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

    let id = 0
    const pending = new Map()
    const sessions = new Set()
    const gq = []

    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
        return
      }
      // 新目标出现：自动开启 Network
      if (msg.method === 'Target.attachedToTarget') {
        const sid = msg.params.sessionId
        sessions.add(sid)
        send('Network.enable', {}, sid)
        send('Runtime.enable', {}, sid)
      }
      if (msg.method === 'Network.requestWillBeSent') {
        const r = msg.params.request
        if (/api\.github\.com|graphql/.test(r.url)) {
          gq.push({ kind: 'req', url: r.url, body: r.postData || '', sid: msg.sessionId })
        }
      }
      if (msg.method === 'Network.responseReceived') {
        const u = msg.params.response.url
        if (/api\.github\.com|graphql/.test(u)) {
          gq.push({ kind: 'res', url: u, status: msg.params.response.status, sid: msg.sessionId })
        }
      }
      if (msg.method === 'Network.loadingFailed') {
        gq.push({ kind: 'fail', error: msg.params.errorText, sid: msg.sessionId })
      }
    })

    function send (method, params = {}, sessionId) {
      const i = ++id
      const payload = { id: i, method, params }
      if (sessionId) payload.sessionId = sessionId
      return new Promise((resolve, reject) => {
        pending.set(i, { resolve, reject })
        ws.send(JSON.stringify(payload))
      })
    }

    await send('Page.enable')
    await send('Runtime.enable')
    await send('Network.enable')
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })

    await send('Page.navigate', { url: BASE + TARGET })
    await sleep(7000)
    await send('Runtime.evaluate', {
      expression: `(() => { const el = document.querySelector('.giscus-wrapper'); if (el) el.scrollIntoView({block:'center'}); return true; })()`,
      awaitPromise: true
    })
    await sleep(16000)

    console.log('捕获到的 GitHub 相关请求:')
    if (!gq.length) console.log('  (无)')
    gq.forEach((e, i) => {
      if (e.kind === 'req') {
        console.log(`\n[${i + 1}] REQ ${e.url}`)
        if (e.body) {
          try {
            const j = JSON.parse(e.body)
            console.log('  variables:', JSON.stringify(j.variables || {}).slice(0, 400))
            const q = String(j.query || '').replace(/\s+/g, ' ')
            console.log('  query:', q.slice(0, 400))
          } catch (err) { console.log('  body:', e.body.slice(0, 400)) }
        }
      } else if (e.kind === 'res') {
        console.log(`[${i + 1}] RES ${e.status} ${e.url}`)
      } else {
        console.log(`[${i + 1}] FAIL ${e.error}`)
      }
    })
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
