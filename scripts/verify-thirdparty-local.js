/**
 * 本地验证第三方评论/浏览量接入：giscus iframe 挂载、Vercount 读数、无云服务请求。
 * 用法：node scripts/verify-thirdparty-local.js [path] [base]
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const fs = require('fs')
const os = require('os')

const PORT = 9346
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

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-verify-thirdparty-' + Date.now())
  const args = [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--disable-gpu',
    '--disable-extensions',
    'about:blank'
  ]
  if (process.env.HTTPS_PROXY) args.push(`--proxy-server=${process.env.HTTPS_PROXY}`)
  const chrome = spawn(CHROME, args, { stdio: 'ignore' })
  try {
    await waitForDevtools()
    const targets = await httpGet(`http://127.0.0.1:${PORT}/json/list`)
    const page = targets.find(t => t.type === 'page')
    const ws = new WebSocket(page.webSocketDebuggerUrl)
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej) })
    let id = 0
    const pending = new Map()
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      }
    })
    const send = (method, params = {}) => {
      const i = ++id
      return new Promise((resolve, reject) => {
        pending.set(i, { resolve, reject })
        ws.send(JSON.stringify({ id: i, method, params }))
      })
    }
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      return r.result && r.result.value
    }
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Network.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })

    const requests = []
    // 用 Network 事件收集外部请求主机
    // (WebSocket 单连接无法混用 addEventListener；改为轮询 performance entries)
    await send('Page.navigate', { url: BASE + TARGET })
    await sleep(9000)
    await evaluate(`(() => { const el = document.querySelector('.giscus-wrapper'); if (el) el.scrollIntoView({ block: 'center' }); return true })()`)
    await sleep(6000)

    const data = await evaluate(`(() => {
      const hosts = {}
      performance.getEntriesByType('resource').forEach(r => {
        try { const h = new URL(r.name).host; hosts[h] = (hosts[h] || 0) + 1 } catch (e) {}
      })
      const iframe = document.querySelector('.giscus-wrapper iframe.giscus-frame')
      return {
        url: location.href,
        viewCounts: [...document.querySelectorAll('.views-count')].map(e => e.textContent.trim()),
        giscusWrapper: !!document.querySelector('.giscus-wrapper'),
        giscusIframe: !!iframe,
        giscusIframeHeight: iframe ? iframe.getBoundingClientRect().height : 0,
        fallback: (() => { const f = document.querySelector('.giscus-fallback'); return f ? f.textContent.trim().slice(0, 80) : null })(),
        hosts
      }
    })()`)
    console.log(JSON.stringify(data, null, 1))

    const shot = await send('Page.captureScreenshot', { format: 'png' })
    const out = path.resolve('.shots/thirdparty-' + Date.now() + '.png')
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, Buffer.from(shot.data, 'base64'))
    console.log('screenshot:', out)
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
