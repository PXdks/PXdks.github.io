/**
 * 打印 .giscus-wrapper/.comments-wrapper 的计算样式与祖先结构，定位 max-width / padding 来源。
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')

const PORT = 9347
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'https://pxdks.github.io'
const TARGET = process.argv[2] || '/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html'
const W = parseInt(process.argv[3] || '820', 10)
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
  const profile = path.join(os.tmpdir(), 'cdp-cs-' + Date.now())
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
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: 900, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url: BASE + TARGET })
    await sleep(7000)
    const r = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const el = document.querySelector('.giscus-wrapper');
        if (!el) return { err: 'no wrapper' };
        const cs = getComputedStyle(el);
        const anc = [];
        let p = el.parentElement;
        while (p && p !== document.documentElement) {
          const c = getComputedStyle(p);
          const b = p.getBoundingClientRect();
          anc.push({ tag: p.tagName, cls: (p.className||'').toString().slice(0,60), x: Math.round(b.x), w: Math.round(b.width), ml: c.marginLeft, pr: c.paddingRight, pl: c.paddingLeft, mw: c.maxWidth });
          p = p.parentElement;
        }
        return {
          el: { cls: el.className, x: Math.round(el.getBoundingClientRect().x), w: Math.round(el.getBoundingClientRect().width), maxWidth: cs.maxWidth, boxSizing: cs.boxSizing, paddingLeft: cs.paddingLeft, paddingRight: cs.paddingRight, marginLeft: cs.marginLeft, marginRight: cs.marginRight },
          anc
        };
      })()`
    })
    console.log(JSON.stringify(r.result.value, null, 1))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
