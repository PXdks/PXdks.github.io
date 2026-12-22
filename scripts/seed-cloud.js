/**
 * 把 server/seed.json 的历史评论与浏览量基线写入云数据库。
 * 幂等：浏览量按 path upsert，评论按 id 忽略重复。
 */
const fs = require('fs')
const path = require('path')
const { createWorkBuddyCloud } = require('../server/node_modules/@tencent-ai/workbuddy-cloud-sdk')

const publicConfig = {
  endpoint: process.env.CLOUD_ENDPOINT || 'https://pxdks-blog-comments.app.workbuddy.host',
  publishableKey: process.env.CLOUD_PUBLISHABLE_KEY || 'wbpk_PtOwQK79R3IaZ8lfHoFVJ7_erueCIds54thf7KLfv87COcGezc4TZC1'
}
const cloud = createWorkBuddyCloud(publicConfig)
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/seed.json'), 'utf8'))

async function main () {
  const viewRows = Object.entries(seed.views).map(([p, views]) => ({ path: p, views: Number(views) }))
  const { error: viewErr } = await cloud.database
    .from('community_views')
    .upsert(viewRows, { onConflict: 'path' })
  if (viewErr) throw new Error('写入浏览量失败: ' + viewErr.message)

  const commentRows = seed.comments.map(c => ({
    id: c.id,
    path: c.path,
    nick: c.nick,
    content: c.content,
    created_at: c.createdAt,
    location: c.location || null,
    device: c.device || null,
    parent_id: c.parentId || null
  }))
  const { error: commentErr } = await cloud.database
    .from('community_comments')
    .upsert(commentRows, { onConflict: 'id', ignoreDuplicates: true })
  if (commentErr) throw new Error('写入评论失败: ' + commentErr.message)

  const { count: vc } = await cloud.database.from('community_views').select('*', { count: 'exact', head: true })
  const { count: cc } = await cloud.database.from('community_comments').select('*', { count: 'exact', head: true })
  console.log('云数据库现有浏览量记录:', vc, '评论记录:', cc)
}

main().catch(err => {
  console.error('写入失败:', err.message)
  process.exit(1)
})
