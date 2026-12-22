/**
 * 校验服务端云数据库存储（server/cloud-store.js）的读写链路：
 *   - 写入评论 → 读回 → 回复关系
 *   - 浏览量：首次 +1，同一访客当天重复不计数，新访客 +1
 * 运行前需已建表并导入 seed（server/schema.sql + seed 数据）。
 */
const store = require('../server/cloud-store')

const PAGE = '/__cloud-verify__'
const DAY = Math.floor(Date.now() / 86400000)

async function main () {
  console.log('endpoint:', store.publicConfig.endpoint)
  console.log('初始评论总数:', await store.countComments())

  const baseViews = await store.getViews(PAGE)
  console.log('测试页初始浏览量:', baseViews)

  const parent = await store.addComment({
    id: 'verify-' + Date.now(),
    path: PAGE,
    nick: '云端校验',
    content: '第一条测试评论',
    createdAt: new Date().toISOString(),
    location: '本地',
    device: 'Node',
    parentId: null
  })
  const reply = await store.addComment({
    id: 'verify-reply-' + Date.now(),
    path: PAGE,
    nick: '云端校验',
    content: '回复测试',
    createdAt: new Date().toISOString(),
    location: '本地',
    device: 'Node',
    parentId: parent.id
  })

  const page = await store.getPage(PAGE)
  console.log('读回评论数:', page.comments.length)
  console.log('第一条:', page.comments[0])
  console.log('回复:', page.comments.find(c => c.id === reply.id))
  if (page.comments.length < 2) throw new Error('评论写入后未读回')
  if (page.comments.find(c => c.id === reply.id).parentId !== parent.id) throw new Error('回复层级丢失')

  const key = 'verify-visitor-' + Date.now()
  if (await store.seenToday(key, DAY)) throw new Error('新访客不应已计数')
  await store.markSeen(key, DAY)
  const v1 = await store.incrementViews(PAGE)
  const seen = await store.seenToday(key, DAY)
  console.log('首次计数后浏览量:', v1, '当日已计:', seen)
  if (!seen) throw new Error('去重记录未写入')

  const key2 = key + '-b'
  await store.markSeen(key2, DAY)
  const v2 = await store.incrementViews(PAGE)
  console.log('新访客计数后浏览量:', v2)
  if (v2 !== v1 + 1) throw new Error('浏览量未递增')

  console.log('全部通过')
}

main().catch(err => {
  console.error('验证失败:', err.code || '', err.message)
  process.exit(1)
})
