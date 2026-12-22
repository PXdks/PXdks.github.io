/**
 * 在指定视口宽度下截图，并检查侧栏与主内容的几何关系。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const fs = require('fs')
const os = require('os')

const PORT = 9345
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const TARGET = (process.argv[2] && process.argv[2].trim()) || '/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html'
const W = parseInt(process.argv[3] || '1080', 10)
const H = parseInt(process.argv[4] || '620', 10)
const OUT = process.argv[5] || path.resolve('.shots/layout-' + W + '.png')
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
  const profile = path.join(os.tmpdir(), 'cdp-layout-shot-' + Date.now())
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
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url: BASE + TARGET })
    await sleep(6000)
    await send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector('.community-comments, .giscus-wrapper'); if (el) el.scrollIntoView({block:'start'}); return true; })()` })
    await sleep(14000)

    const r = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const rect = s => { const e = document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return { x: Math.round(b.x), w: Math.round(b.width), pos: getComputedStyle(e).position, z: getComputedStyle(e).zIndex, vis: getComputedStyle(e).visibility, disp: getComputedStyle(e).display } }
        return {
          sidebar: rect('.sidebar'),
          sidebarMask: rect('.sidebar-mask'),
          content: rect('.content-wrapper'),
          giscus: rect('.giscus-wrapper'),
          navbar: rect('.navbar'),
          bodyOverflowX: getComputedStyle(document.body).overflowX,
          htmlOverflowX: getComputedStyle(document.documentElement).overflowX
        }
      })()`
    })
    console.log(JSON.stringify(r.result.value, null, 1))

    const shot = await send('Page.captureScreenshot', { format: 'png' })
    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'))
    console.log('screenshot:', OUT)
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
