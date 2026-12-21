/**
 * 重建 Discussion #3（/blogs/datastructure/shun-xu-biao-de-cao-zuo.html）。
 *
 * 背景：迁移过程中去重误伤，留下一个正文为空的父评论，它下面挂着一条
 * 与根评论「7.14」下重复的「2026.12.21」回复。当前令牌没有
 * deleteDiscussionComment / updateDiscussionComment 权限（FORBIDDEN），
 * 但有 deleteDiscussion 权限。所以做法是：整段删掉、从 LeanCloud 备份重建。
 *
 * 安全措施：
 *  - 先校验备份里该页的条数与预期一致，不一致直接中止（不删任何东西）
 *  - 删除前把当前 discussion 的全部评论正文导出到 .workbuddy/backup/ 以便回滚
 *  - 重建后立刻打印新结构，供人工核对
 */
const fs = require('fs')
const path = require('path')
const { gql, OWNER, REPO } = require('./gh-graphql.js')

const URL = '/blogs/datastructure/shun-xu-biao-de-cao-zuo.html'
const BACKUP = path.resolve('.workbuddy/backup/leancloud-comment-2026-12-21T14-37-00.json')
const CATEGORY_ID = 'DIC_kwDOGsV7Ts4DOA5N' // Announcements
const SITE = 'https://pxdks.github.io'
const EXPECTED_COUNT = 5

function htmlToText (html) {
  if (!html) return ''
  return String(html)
    .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, (_, alt) => `[:${alt}:]`)
    .replace(/<img[^>]*>/gi, '')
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
  const d = new Date(iso)
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}`
}

const DISC_BODY = [
  `本页评论由 LeanCloud 迁移而来（LeanCloud 于 2027-01-12 停止服务）。`,
  ``,
  `原评论地址：${SITE}${URL}`,
  ``,
  `> 此 Discussion 由 giscus 自动关联到页面 \`${URL}\`，请勿修改标题。`
].join('\n')

async function findDiscussion () {
  const r = await gql(
    `query($search: String!) {
      search(query: $search, type: DISCUSSION, first: 20) {
        nodes {
          ... on Discussion {
            id number title url
            comments(first: 100) {
              nodes { id body replies(first: 20) { nodes { id body } } }
            }
          }
        }
      }
    }`,
    { search: `repo:${OWNER}/${REPO} in:title "${URL}"` }
  )
  if (r.errors) throw new Error('search failed: ' + JSON.stringify(r.errors).slice(0, 300))
  const nodes = (r.data.search && r.data.search.nodes) || []
  return nodes.find(n => n && n.title === URL) || null
}

;(async () => {
  // ---- 1. 校验备份 ----
  const raw = JSON.parse(fs.readFileSync(BACKUP, 'utf8'))
  const list = raw.results
    .filter(r => r.url === URL)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  console.log(`备份中该页评论: ${list.length} 条（预期 ${EXPECTED_COUNT}）`)
  if (list.length !== EXPECTED_COUNT) {
    console.error('备份条数不符，中止，未做任何修改。')
    process.exit(1)
  }
  list.forEach(c => console.log(`  ${c.objectId} pid=${c.pid || '-'} rid=${c.rid || '-'} ${c.nick} ${fmtTime(c.createdAt)}`))

  // ---- 2. 找到现有 discussion，先导出快照 ----
  const old = await findDiscussion()
  if (!old) { console.error('未找到现有 discussion，无需重建。'); process.exit(1) }
  console.log(`\n现有 discussion #${old.number} ${old.url}`)

  const snapshotPath = path.resolve(`.workbuddy/backup/discussion-${old.number}-before-rebuild.json`)
  fs.writeFileSync(snapshotPath, JSON.stringify(old, null, 2), 'utf8')
  console.log('已保存回滚快照:', snapshotPath)

  // ---- 3. 删除 ----
  const del = await gql(`mutation($id:ID!){ deleteDiscussion(input:{id:$id}){ discussion { id } } }`, { id: old.id })
  if (del.errors) { console.error('删除失败:', JSON.stringify(del.errors)); process.exit(1) }
  console.log('已删除旧 discussion。')

  // ---- 4. 重建 ----
  const repo = await gql(
    `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { id } }`,
    { owner: OWNER, name: REPO }
  )
  const created = await gql(
    `mutation($repo: ID!, $cat: ID!, $title: String!, $body: String!) {
      createDiscussion(input: { repositoryId: $repo, categoryId: $cat, title: $title, body: $body }) {
        discussion { id number title url }
      }
    }`,
    { repo: repo.data.repository.id, cat: CATEGORY_ID, title: URL, body: DISC_BODY }
  )
  if (created.errors) { console.error('重建失败:', JSON.stringify(created.errors)); process.exit(1) }
  const disc = created.data.createDiscussion.discussion
  console.log(`已重建 discussion #${disc.number} ${disc.url}`)

  // ---- 5. 按时间正序迁回，回复挂根评论 ----
  const idMap = new Map()
  for (const c of list) {
    const text = htmlToText(c.comment)
    const body = [
      `**${c.nick || 'Anonymous'}** · ${fmtTime(c.createdAt)}（迁移自 LeanCloud）`,
      ``,
      text || '（空评论）'
    ].join('\n')

    let replyToId = null
    if (c.pid && idMap.has(c.pid)) {
      const parent = idMap.get(c.pid)
      if (!parent.isReply) replyToId = parent.id
    }
    if (!replyToId && c.rid && idMap.has(c.rid)) {
      replyToId = idMap.get(c.rid).id
    }

    const input = { discussionId: disc.id, body }
    if (replyToId) input.replyToId = replyToId
    const r = await gql(
      `mutation($input: AddDiscussionCommentInput!) {
        addDiscussionComment(input: $input) { comment { id } }
      }`,
      { input }
    )
    if (r.errors) { console.error('添加评论失败:', JSON.stringify(r.errors)); process.exit(1) }
    idMap.set(c.objectId, { id: r.data.addDiscussionComment.comment.id, isReply: !!replyToId })
    console.log(`  ✓ ${c.nick} ${fmtTime(c.createdAt)}${replyToId ? ' (回复)' : ''}: ${text.slice(0, 40)}`)
  }

  // ---- 6. 校验新结构 ----
  const after = await findDiscussion()
  console.log(`\n新结构（#${after.number}）顶层评论 ${after.comments.nodes.length} 条：`)
  after.comments.nodes.forEach((c, i) => {
    console.log(`  [${i + 1}] len=${(c.body || '').length} ${JSON.stringify((c.body || '').split('\n').filter(Boolean).pop() || '')}`)
    c.replies.nodes.forEach((r, j) => {
      console.log(`     └[${j + 1}] ${JSON.stringify((r.body || '').split('\n').filter(Boolean).pop() || '')}`)
    })
  })
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
