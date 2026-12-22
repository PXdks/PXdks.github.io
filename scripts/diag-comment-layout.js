/**
 * 复现窄屏下评论区被裁切：打印 main / 评论区 / iframe 的几何尺寸与溢出情况。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9344
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const TARGET = (process.argv[2] && process.argv[2].trim()) || '/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html'
const W = parseInt(process.argv[3] || '1080', 10)
const H = parseInt(process.argv[4] || '620', 10)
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
  const profile = path.join(os.tmpdir(), 'cdp-layout-' + Date.now())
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
    await send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector('.giscus-wrapper'); if (el) el.scrollIntoView({block:'start'}); return true; })()` })
    await sleep(15000)

    const r = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const pick = (sel) => {
          const el = document.querySelector(sel)
          if (!el) return null
          const b = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            sel,
            x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height),
            scrollW: el.scrollWidth, clientW: el.clientWidth,
            ml: cs.marginLeft, mr: cs.marginRight, pl: cs.paddingLeft, pr: cs.paddingRight,
            pos: cs.position, overflow: cs.overflowX, transform: cs.transform
          }
        }
        const out = [
          pick('.content-wrapper'), pick('.content'), pick('.theme-reco-content'),
          pick('.giscus-wrapper'), pick('.giscus'),
          pick('.giscus-wrapper iframe.giscus-frame')
        ]
        // 找出所有宽度大于视口的元素
        const wide = []
        document.querySelectorAll('body *').forEach(el => {
          const b = el.getBoundingClientRect()
          if (b.width > window.innerWidth + 2) wide.push(el.className ? String(el.className).slice(0,60) : el.tagName)
        })
        return {
          vw: window.innerWidth, docSW: document.documentElement.scrollWidth,
          bodySW: document.body.scrollWidth,
          items: out.filter(Boolean),
          wide: [...new Set(wide)].slice(0, 20)
        }
      })()`
    })

    console.log(JSON.stringify(r.result.value, null, 1))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
