/**
 * 把 LeanCloud 导出的评论迁移到 GitHub Discussions（giscus 方案）。
 *
 * 设计要点：
 * 1. giscus 用 discussion 标题匹配页面（mapping=pathname 时标题含 pathname）。
 *    所以每个有评论的页面建一个 discussion，标题就是页面 pathname，
 *    之后 giscus 才能自动认领，而不是等第一个访客触发重建。
 *
 * 2. GitHub API 不允许指定评论的创建时间和作者（都是当前登录用户 + 当前时间）。
 *    为了不丢掉「谁在什么时候说的」，把原始昵称与时间写进评论正文的首行，
 *    正文其余部分保持原样。迁移痕迹对读者是透明的。
 *
 * 3. 回复关系：Valine 的 pid/rid 是两级（父评论 / 根评论）。GitHub Discussions
 * 的评论只有一层回复（replyTo），所以按 rid 挂到根评论下，pid 的语义合并进去。
 *
 * 4. 孤儿评论（指向已删除页面）不迁移：它们在原站本来就不可见。
 *
 * 5. giscus 的匹配规则（client.js + services/github/getDiscussion.ts）：
 *    - mapping=pathname 时 term = pathname.substring(1).replace(/\.\w+$/, '')
 *      （/blogs/thoughts/first.html → blogs/thoughts/first）
 *    - strict=1 时不按标题搜，而是搜正文里的 SHA-1(term)
 *      search = `repo:... in:body "<sha1(term)>"`
 *    所以标题要等于 term，正文还需要写入该哈希，缺一就 "Discussion not found"。
 *
 * 幂等：脚本会先查已有 discussion / 评论，已存在则跳过，可重复执行。
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { gql, OWNER, REPO } = require('./gh-graphql.js')

const BACKUP = process.argv[2] ||
  path.resolve('.workbuddy/backup/leancloud-comment-2026-12-21T14-37-00.json')
const CATEGORY_ID = 'DIC_kwDOGsV7Ts4DOA5N' // Announcements
const SITE = 'https://pxdks.github.io'

// 原站已不存在的页面，对应评论是历史孤儿副本，不迁移
const DEAD_URLS = [
  '/blogs/category1/2019/092101.html',
  '/blogs/thoughts/precious-memories/yi-xie-mei-hao-de-shi-qing.html'
]

/** Valine 存的是渲染后的 HTML；giscus 评论区用 Markdown。转成可读纯文本最稳妥。 */
function htmlToText (html) {
  if (!html) return ''
  return String(html)
    // 微博表情图：保留 alt 语义，读者能看懂原意
    .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, (_, alt) => `[:${alt}:]`)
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
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function fmtTime (iso) {
  // 按东八区展示，和博客读者看到的时间一致
  const d = new Date(iso)
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}`
}

/** giscus mapping=pathname + strict=1 时用的 term 与哈希 */
function giscusTerm (url) {
  return url.replace(/^\//, '').replace(/\.\w+$/, '')
}
function giscusHash (url) {
  return crypto.createHash('sha1').update(giscusTerm(url), 'utf8').digest('hex')
}

async function findDiscussion (url) {
  // strict=1 时 giscus 实际是按 in:body <sha1(term)> 搜的，跟着它搜才幂等
  const r = await gql(
    `query($search: String!) {
      search(query: $search, type: DISCUSSION, last: 1) {
        nodes {
          ... on Discussion {
            id number title url
            comments(first: 100) { nodes { id body databaseId } }
          }
        }
      }
    }`,
    { search: `repo:${OWNER}/${REPO} in:body "${giscusHash(url)}"` }
  )
  if (r.errors) throw new Error('search failed: ' + JSON.stringify(r.errors).slice(0, 300))
  return (r.data.search && r.data.search.nodes || [])[0] || null
}

async function createDiscussion (url, body) {
  const repo = await gql(
    `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { id } }`,
    { owner: OWNER, name: REPO }
  )
  if (repo.errors) throw new Error('repo query failed')
  const r = await gql(
    `mutation($repo: ID!, $cat: ID!, $title: String!, $body: String!) {
      createDiscussion(input: { repositoryId: $repo, categoryId: $cat, title: $title, body: $body }) {
        discussion { id number title url }
      }
    }`,
    { repo: repo.data.repository.id, cat: CATEGORY_ID, title: giscusTerm(url), body }
  )
  if (r.errors) throw new Error('createDiscussion failed: ' + JSON.stringify(r.errors).slice(0, 400))
  return r.data.createDiscussion.discussion
}

async function addComment (discussionId, body, replyToId) {
  const input = { discussionId, body }
  if (replyToId) input.replyToId = replyToId
  const r = await gql(
    `mutation($input: AddDiscussionCommentInput!) {
      addDiscussionComment(input: $input) { comment { id url } }
    }`,
    { input }
  )
  if (r.errors) throw new Error('addComment failed: ' + JSON.stringify(r.errors).slice(0, 400))
  return r.data.addDiscussionComment.comment
}

;(async () => {
  const raw = JSON.parse(fs.readFileSync(BACKUP, 'utf8'))
  const all = raw.results.filter(r => !DEAD_URLS.includes(r.url))
  console.log(`备份共 ${raw.results.length} 条，排除孤儿副本后迁移 ${all.length} 条`)

  // 按页面分组，页内按时间正序（父评论先于回复）
  const byUrl = new Map()
  all.forEach(r => {
    if (!byUrl.has(r.url)) byUrl.set(r.url, [])
    byUrl.get(r.url).push(r)
  })
  for (const list of byUrl.values()) {
    list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  }

  // 记录 objectId -> GitHub 评论 id，用于挂回复
  const idMap = new Map()
  let created = 0
  let skipped = 0

  for (const [url, list] of byUrl) {
    console.log(`\n=== ${url} (${list.length} 条) ===`)
    let disc = await findDiscussion(url)

    if (!disc) {
      const body = [
        `本页评论由 LeanCloud 迁移而来（LeanCloud 于 2027-01-12 停止服务）。`,
        ``,
        `原评论地址：${SITE}${url}`,
        ``,
        `> 此 Discussion 由 giscus 自动关联到页面 \`${url}\`，请勿修改标题。`,
        ``,
        `<!-- giscus strict term sha1: ${giscusHash(url)} -->`
      ].join('\n')
      disc = await createDiscussion(url, body)
      console.log(`  新建 discussion #${disc.number} ${disc.url}`)
    } else {
      console.log(`  已存在 discussion #${disc.number}，复用`)
    }

    const existing = new Set((disc.comments && disc.comments.nodes || []).map(c => c.body))

    for (const c of list) {
      const text = htmlToText(c.comment)
      const nick = c.nick || 'Anonymous'
      // 首行保留原始作者与时间；其余为原评论内容
      const body = [
        `**${nick}** · ${fmtTime(c.createdAt)}（迁移自 LeanCloud）`,
        ``,
        text || '（空评论）'
      ].join('\n')

      if (existing.has(body)) {
        console.log(`  跳过（已迁移）: ${nick} ${fmtTime(c.createdAt)}`)
        skipped++
        continue
      }

      // rid 指向根评论；父评论已迁移则挂在父评论下，否则挂根评论
      // 回复关系见下方挂载逻辑
      // GitHub Discussions 只允许一层回复：不能回复「已处于线程中」的评论。
      // Valine 的 pid 可能指向一条本身已是回复的评论，这时回退到 rid（根评论）。
      let replyToId = null
      if (c.pid && idMap.has(c.pid)) {
        const parent = idMap.get(c.pid)
        if (!parent.isReply) replyToId = parent.id
      }
      if (!replyToId && c.rid && idMap.has(c.rid)) {
        replyToId = idMap.get(c.rid).id
      }

      const made = await addComment(disc.id, body, replyToId)
      idMap.set(c.objectId, { id: made.id, isReply: !!replyToId })
      created++
      console.log(`  ✓ ${nick} ${fmtTime(c.createdAt)}${replyToId ? ' (回复)' : ''}: ${text.slice(0, 40)}`)
    }
  }

  console.log(`\n完成：新增 ${created} 条，跳过 ${skipped} 条`)
})().catch(e => { console.error('迁移失败:', e.message); process.exit(1) })
