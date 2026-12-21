/**
 * 抓取站点 SDK 真实请求的 API 主机，然后用它导出全量数据。
 * 做法：给 fetch / XMLHttpRequest 打桩，记录 Valine 实际访问的 URL。
 */
const { spawn } = require('child_process')
const http = require('http')
const fs = require('fs')
const path = require('path')
const os = require('os')

const PORT = 9335
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT_DIR = path.resolve('.workbuddy/backup')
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
    if (r.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.exceptionDetails).slice(0, 600))
    return r.result.value
  }
}

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-lc2-' + Date.now())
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

    // 在页面脚本执行前给 fetch 打桩，记录 LeanCloud 请求主机
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__lcUrls = []
        const _f = window.fetch
        window.fetch = function (input, init) {
          try { window.__lcUrls.push(String(typeof input === 'string' ? input : input.url)) } catch (e) {}
          return _f.apply(this, arguments)
        }
        const _open = XMLHttpRequest.prototype.open
        XMLHttpRequest.prototype.open = function (method, url) {
          try { window.__lcUrls.push(String(url)) } catch (e) {}
          return _open.apply(this, arguments)
        }
      `
    })

    await cdp.send('Page.navigate', { url: 'https://pxdks.github.io/blogs/datastructure/shun-xu-biao-de-cao-zuo.html' })

    let host = null
    for (let i = 0; i < 40; i++) {
      await sleep(1500)
      const urls = await cdp.eval('window.__lcUrls || []')
      const hit = urls.find(u => /(^https:\/\/(api\.)?leancloud\.cn)|api\.(lncldglobal|leancloud|lc-cn)/i.test(u))
      if (hit) { host = new URL(hit).origin; break }
    }
    console.log('detected API origin:', host)
    if (!host) {
      const all = await cdp.eval('window.__lcUrls || []')
      console.log('recorded urls:', JSON.stringify(all.slice(0, 30)))
      throw new Error('未抓到 LeanCloud 请求')
    }

    const data = await cdp.eval(`
      (async () => {
        const av = window.AV
        const out = {}
        for (const cls of ['Comment', 'Counter']) {
          const all = []
          let skip = 0
          for (;;) {
            const q = new av.Query(cls)
            q.limit(200); q.skip(skip); q.ascending('createdAt')
            const rs = await q.find()
            const arr = rs.map(r => r.toJSON())
            all.push(...arr)
            if (arr.length < 200) break
            skip += 200
          }
          out[cls] = all
        }
        return out
      })()
    `)

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    fs.mkdirSync(OUT_DIR, { recursive: true })
    for (const cls of ['Comment', 'Counter']) {
      const file = path.join(OUT_DIR, `leancloud-${cls.toLowerCase()}-${stamp}.json`)
      fs.writeFileSync(file, JSON.stringify({
        exportedAt: new Date().toISOString(),
        serverURL: host,
        class: cls,
        count: data[cls].length,
        results: data[cls]
      }, null, 1))
      console.log(`${cls}: ${data[cls].length} 条 -> ${file}`)
    }
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
