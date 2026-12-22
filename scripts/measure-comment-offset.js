/**
 * 测量正文、分页、评论区的横向位置，确定评论区该加多少左边距。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9346
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const TARGET = (process.argv[2] && process.argv[2].trim()) || '/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html'
const W = parseInt(process.argv[3] || '1280', 10)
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
  const profile = path.join(os.tmpdir(), 'cdp-measure-' + Date.now())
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
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: 800, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url: BASE + TARGET })
    await sleep(6000)
    await send('Runtime.evaluate', { expression: `window.scrollTo(0, document.body.scrollHeight)` })
    await sleep(3000)

    const r = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const m = (sel) => {
          const e = document.querySelector(sel)
          if (!e) return null
          const b = e.getBoundingClientRect()
          const cs = getComputedStyle(e)
          return { x: Math.round(b.x), w: Math.round(b.width), pl: cs.paddingLeft, pr: cs.paddingRight, ml: cs.marginLeft, mr: cs.marginRight }
        }
        return {
          viewport: window.innerWidth,
          sidebar: m('.sidebar'),
          page: m('.page'),
          contentDefault: m('.content__default'),
          pageNav: m('.page-nav'),
          giscusWrapper: m('.giscus-wrapper'),
          iframe: m('.giscus-frame'),
          commentsWrapper: m('.comments-wrapper')
        }
      })()`
    })
    console.log(JSON.stringify(r.result.value, null, 1))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
