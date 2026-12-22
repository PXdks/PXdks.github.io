// 从 LeanCloud 备份生成不含邮箱、原始 IP 与原始 UA 的公开迁移数据。
// 用法：node scripts/build-community-seed.js [备份文件] [输出文件]
const fs = require('fs')
const path = require('path')
const { describeDevice } = require('../server/device-label')

const input = process.argv[2] || '.workbuddy/backup/leancloud-comment-2026-12-21T14-37-00.json'
const output = process.argv[3] || path.join(__dirname, '../server/seed.json')

// 原站已删除的页面：指向它们的评论是历史孤儿副本，不迁移
const DEAD_URLS = new Set([
  '/blogs/category1/2019/092101.html',
  '/blogs/thoughts/precious-memories/yi-xie-mei-hao-de-shi-qing.html'
])

/** Valine 存的是渲染后的 HTML，这里转换成适合纯文本评论区的可读文本。 */
function htmlToText (html) {
  if (!html) return ''
  return String(html)
    // 微博表情图：保留 alt 语义，例如 [sad]
    .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, (_, alt) => alt ? `[${alt}]` : '')
    .replace(/<img[^>]*>/gi, '')
    // @提及：Valine 渲染成 <a class="at" href="#id">@昵称 </a>
    .replace(/<a[^>]*class="at"[^>]*>([\s\S]*?)<\/a>/gi, (_, inner) =>
      inner.replace(/<[^>]+>/g, '').trim() + ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const raw = JSON.parse(fs.readFileSync(input, 'utf8'))
const list = raw.results || raw

const kept = list.filter(c => c && c.url && !DEAD_URLS.has(c.url))
const idMap = new Map(kept.map(c => [c.objectId, c]))

const comments = kept
  .map(c => {
    const parent = c.pid ? idMap.get(c.pid) : null
    // 个别旧记录本身没存 UA，用同时间同内容的孤儿副本补全设备信息
    const ua = c.ua || (list.find(x => x !== c && x.createdAt === c.createdAt &&
      x.nick === c.nick && x.comment === c.comment && x.ua) || {}).ua
    return {
      id: 'legacy-' + c.objectId,
      path: c.url,
      nick: (c.nick || '匿名').slice(0, 30),
      content: htmlToText(c.comment) || '（空评论）',
      createdAt: c.createdAt || new Date(0).toISOString(),
      // 历史数据没有保存 IP 归属地，如实标注
      location: '未知（历史评论）',
      device: ua ? describeDevice(ua) : '未知设备',
      parentId: parent && parent.url === c.url ? 'legacy-' + parent.objectId : null
    }
  })
  .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

// 浏览量沿用 LeanCloud 导出的历史基线（见 .vuepress/public/views.json）
const views = require('../.vuepress/public/views.json').views

fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, JSON.stringify({ views, comments, seen: {} }, null, 2) + '\n')
console.log(`seed written: ${output}`)
console.log(`comments: ${comments.length}, pages with views: ${Object.keys(views).length}, total views: ${Object.values(views).reduce((a, b) => a + b, 0)}`)
comments.forEach(c => console.log(`  ${c.id} | ${c.path} | ${c.nick} | ${c.createdAt} | ${c.device} | parent=${c.parentId || '-'} | ${c.content.slice(0, 30)}`))
