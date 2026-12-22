/**
 * 用真实无头 Chrome 验证自建评论区与浏览量：
 * 1. 迁移的历史评论可显示，且带昵称/时间/地点/设备
 * 2. 同一访客刷新不重复计数，新访客会 +1
 * 3. 通过表单发表评论和回复，新评论立即出现
 */
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const os = require('os')
const fs = require('fs')

const PORT = 9337
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.PREVIEW_BASE || 'http://127.0.0.1:8099'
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
  async waitFor (expression, timeout = 10000) {
    const end = Date.now() + timeout
    while (Date.now() < end) {
      if (await this.eval(expression)) return true
      await sleep(300)
    }
    return false
  }
}

const PAGE_SHUN = '/blogs/datastructure/shun-xu-biao-de-cao-zuo.html'
const PAGE_FIRST = '/blogs/thoughts/first.html'

async function snapshot (cdp) {
  return cdp.eval(`(() => {
    const wraps = [...document.querySelectorAll('.community-comments')].filter(el => el.offsetParent !== null)
    const wrap = wraps[0]
    const views = [...document.querySelectorAll('.views-count')].map(el => el.textContent.trim())
    const form = wrap ? wrap.querySelector('.cc-form') : null
    return {
      hasWrap: !!wrap,
      views,
      title: wrap ? wrap.querySelector('.cc-title').textContent.replace(/\\s+/g, ' ').trim() : null,
      state: wrap && wrap.querySelector('.cc-state') ? wrap.querySelector('.cc-state').textContent.trim() : null,
      items: wrap ? [...wrap.querySelectorAll('.cc-item')].map(it => ({
        author: it.querySelector('.cc-author').textContent.trim(),
        time: it.querySelector('.cc-time').textContent.trim(),
        datetime: it.querySelector('.cc-time').getAttribute('datetime'),
        tags: [...it.querySelectorAll(':scope > .cc-body > .cc-tags .cc-tag')].map(t => t.textContent.trim()),
        text: it.querySelector(':scope > .cc-body > .cc-text').textContent.trim(),
        replies: [...it.querySelectorAll('.cc-reply')].map(r => ({
          author: r.querySelector('.cc-author').textContent.trim(),
          replyTo: r.querySelector('.cc-reply-to') ? r.querySelector('.cc-reply-to').textContent.trim() : '',
          time: r.querySelector('.cc-time').textContent.trim(),
          tags: [...r.querySelectorAll('.cc-tag')].map(t => t.textContent.trim()),
          text: r.querySelector('.cc-text').textContent.trim()
        }))
      })) : [],
      formVisible: !!(form && form.offsetParent !== null)
    }
  })()`)
}

;(async () => {
  const profile = path.join(os.tmpdir(), 'cdp-community-' + Date.now())
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-gpu', '--disable-extensions', '--window-size=1280,1000', 'about:blank'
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

    const requests = []
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data)
      if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url)
      if (m.method === 'Runtime.exceptionThrown') console.log('  [页面异常]', JSON.stringify(m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text).slice(0, 300))
    })

    // 1. 历史评论与浏览量
    await cdp.send('Page.navigate', { url: BASE + PAGE_SHUN })
    await cdp.waitFor(`document.querySelectorAll('.community-comments .cc-item').length >= 5`, 15000)
    await sleep(800)
    const mig = await snapshot(cdp)
    console.log('=== 迁移历史评论页 ===')
    console.log('容器:', mig.hasWrap, '| 标题:', mig.title, '| 表单:', mig.formVisible, '| 访问量:', mig.views.join(' / '))
    mig.items.forEach(it => {
      console.log(`  根评论 ${it.author} | ${it.time} | ${it.tags.join(' | ')} | ${it.text}`)
      it.replies.forEach(r => console.log(`    └ 回复 ${r.author} ${r.replyTo} | ${r.time} | ${r.tags.join(' | ')} | ${r.text}`))
    })
    const before = Number(mig.views[0])
    if (!(mig.items.length === 3 && mig.items[0].replies.length === 2)) throw new Error('历史评论数量或层级不对: ' + JSON.stringify(mig.items.map(i => [i.text, i.replies.length])))

    // 2. 同一访客刷新：浏览量不应重复增加
    await cdp.send('Page.reload', { ignoreCache: true })
    await cdp.waitFor(`document.querySelectorAll('.community-comments .cc-item').length >= 3`, 15000)
    await sleep(500)
    const again = await snapshot(cdp)
    console.log('\n=== 同一访客刷新 ===')
    console.log('刷新前:', before, '→ 刷新后:', again.views[0])
    if (Number(again.views[0]) !== before) throw new Error('同一访客刷新被重复计数')

    // 3. 换访客 ID：浏览量应 +1
    await cdp.eval(`localStorage.setItem('pxdks-blog-visitor', '${'c'.repeat(32)}')`)
    await cdp.send('Page.reload', { ignoreCache: true })
    await cdp.waitFor(`document.querySelectorAll('.community-comments .cc-item').length >= 3`, 15000)
    await sleep(800)
    const fresh = await snapshot(cdp)
    console.log('\n=== 新访客打开 ===')
    console.log('新访客后:', fresh.views[0])
    if (Number(fresh.views[0]) !== before + 1) throw new Error('新访客没有累加浏览量')

    // 4. 发表评论
    await cdp.send('Page.navigate', { url: BASE + PAGE_FIRST })
    await cdp.waitFor(`document.querySelectorAll('.community-comments .cc-item').length >= 1`, 15000)
    await sleep(500)
    const firstBefore = await snapshot(cdp)
    console.log('\n=== 发表评论页（first.html） ===')
    console.log('提交前评论数:', firstBefore.items.length, '| 访问量:', firstBefore.views.join(' / '))

    const nick = '浏览器测试' + Date.now().toString().slice(-4)
    const text = '这是一条通过页面表单提交的测试评论\n第二行也应该保留'
    await cdp.eval(`(() => {
      const wrap = [...document.querySelectorAll('.community-comments')].find(el => el.offsetParent !== null)
      const setVal = (el, val) => { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })) }
      setVal(wrap.querySelector('.cc-nick'), ${JSON.stringify(nick)})
      setVal(wrap.querySelector('.cc-content'), ${JSON.stringify(text)})
      wrap.querySelector('.cc-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })()`)
    await cdp.waitFor(`[...document.querySelectorAll('.cc-text')].some(el => el.textContent.includes(${JSON.stringify(text)}) && el.textContent.includes('第二行'))`, 10000)
    await sleep(500)
    const posted = await snapshot(cdp)
    const mine = posted.items.find(it => it.author === nick)
    console.log('发表后评论数:', posted.items.length, '| 我的评论:', JSON.stringify(mine))
    if (!mine) throw new Error('发表的评论没有出现')
    if (!mine.tags[0] || !mine.tags[1] || !mine.tags[0].length) throw new Error('评论缺少地点或设备信息')

    // 5. 回复历史评论
    const replyNick = '回复测试'
    await cdp.eval(`(() => {
      const wrap = [...document.querySelectorAll('.community-comments')].find(el => el.offsetParent !== null)
      const root = wrap.querySelector('.cc-item')
      root.querySelector('.cc-reply-btn').click()
    })()`)
    await sleep(300)
    const replyHint = await cdp.eval(`document.querySelector('.cc-replying') && document.querySelector('.cc-replying').textContent.replace(/\\s+/g, ' ').trim()`)
    console.log('回复提示:', replyHint)
    const replyText = '回复历史评论 ' + Date.now().toString().slice(-4)
    await cdp.eval(`(() => {
      const wrap = [...document.querySelectorAll('.community-comments')].find(el => el.offsetParent !== null)
      const setVal = (el, val) => { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })) }
      setVal(wrap.querySelector('.cc-nick'), ${JSON.stringify(replyNick)})
      setVal(wrap.querySelector('.cc-content'), ${JSON.stringify(replyText)})
      wrap.querySelector('.cc-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })()`)
    await cdp.waitFor(`[...document.querySelectorAll('.cc-reply .cc-text')].some(el => el.textContent.includes(${JSON.stringify(replyText)}))`, 10000)
    await sleep(400)
    const replied = await snapshot(cdp)
    const parentRoot = replied.items[0]
    console.log('回复后首条根评论的回复数:', parentRoot.replies.length, '| 最后一条回复:', JSON.stringify(parentRoot.replies[parentRoot.replies.length - 1]))
    if (!parentRoot.replies.some(r => r.text.includes(replyText))) throw new Error('回复没有挂到根评论下')

    // 6. 截图
    await cdp.eval(`document.querySelector('.community-comments').scrollIntoView({ block: 'start' })`)
    await sleep(400)
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' })
    const shotPath = path.join(process.cwd(), '.shots', 'community-test.png')
    fs.mkdirSync(path.dirname(shotPath), { recursive: true })
    fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'))
    console.log('\n截图:', shotPath)

    const lean = requests.filter(u => /leancloud|lncldglobal|giscus\.app/i.test(u))
    const api = requests.filter(u => /\/api\/community/.test(u))
    console.log('评论 API 请求数:', api.length, '| LeanCloud/giscus 请求数:', lean.length)
    if (lean.length) throw new Error('仍然请求了已弃用的服务: ' + lean.join(', '))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
