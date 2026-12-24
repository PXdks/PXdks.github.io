const { createWorkBuddyCloud } = require('@tencent-ai/workbuddy-cloud-sdk')

/**
 * 云服务数据库存储。
 *
 * 评论、浏览量、浏览量去重记录保存在 WorkBuddy 云数据库（PostgreSQL / PostgREST）。
 * 客户端配置来自云服务 publicConfig，endpoint 与 publishableKey 均为可公开下发的前端配置，
 * 这里仅作为服务端调用方的默认值，可用环境变量覆盖（换环境时无需改代码）。
 */
const publicConfig = {
  endpoint: process.env.CLOUD_ENDPOINT || 'https://pxdks-blog-comments.app.workbuddy.host',
  publishableKey: process.env.CLOUD_PUBLISHABLE_KEY || 'wbpk_PtOwQK79R3IaZ8lfHoFVJ7_erueCIds54thf7KLfv87COcGezc4TZC1'
}

const cloud = createWorkBuddyCloud({
  endpoint: publicConfig.endpoint,
  publishableKey: publicConfig.publishableKey
})

function unwrap (result, action) {
  if (result.error) {
    const err = new Error((result.error && result.error.message) || `${action}失败`)
    err.code = result.error && result.error.code
    throw err
  }
  return result.data
}

function toComment (row) {
  return {
    id: row.id,
    path: row.path,
    nick: row.nick,
    content: row.content,
    createdAt: row.created_at,
    location: row.location || '未知',
    device: row.device || '未知设备',
    parentId: row.parent_id || null
  }
}

const COMMENT_COLUMNS = 'id, path, nick, content, created_at, location, device, parent_id'

/** 按页面读取评论，按提交时间正序返回。 */
async function listComments (page) {
  const data = unwrap(await cloud.database
    .from('community_comments')
    .select(COMMENT_COLUMNS)
    .eq('path', page)
    .order('created_at', { ascending: true }), '读取评论')
  return (Array.isArray(data) ? data : []).map(toComment)
}

async function countComments () {
  const result = await cloud.database
    .from('community_comments')
    .select('id', { count: 'exact', head: true })
  if (result.error) throw new Error(result.error.message || '统计评论失败')
  return result.count || 0
}

async function getViews (page) {
  const data = unwrap(await cloud.database
    .from('community_views')
    .select('views')
    .eq('path', page)
    .maybeSingle(), '读取浏览量')
  return Number((data && data.views) || 0)
}

/** 一次取回页面需要的浏览量 + 评论列表。 */
async function getPage (page) {
  const [views, comments] = await Promise.all([getViews(page), listComments(page)])
  return { views, comments }
}

async function seenToday (visitorKey, day) {
  const data = unwrap(await cloud.database
    .from('community_view_seen')
    .select('day')
    .eq('visitor_key', visitorKey)
    .maybeSingle(), '读取浏览记录')
  return !!data && Number(data.day) === day
}

async function markSeen (visitorKey, day) {
  unwrap(await cloud.database
    .from('community_view_seen')
    .upsert({ visitor_key: visitorKey, day }, { onConflict: 'visitor_key' }), '记录浏览')
}

/**
 * 浏览量 +1 并返回最新值。
 * 低并发下采用读最新值后 upsert；这条路径来自普通页面访问，冲突概率极低。
 */
async function incrementViews (page) {
  const current = await getViews(page)
  const next = current + 1
  unwrap(await cloud.database
    .from('community_views')
    .upsert({ path: page, views: next }, { onConflict: 'path' }), '累加浏览量')
  return next
}

/** 读取某页所有评论的点赞数与当前访客（likerKey）已赞列表。 */
async function getLikes (page, likerKey) {
  const data = unwrap(await cloud.database.rpc('get_comment_likes', {
    p_path: page,
    p_liker_key: likerKey
  }), '读取点赞')
  const counts = data && data.counts && typeof data.counts === 'object' ? data.counts : {}
  const liked = data && Array.isArray(data.liked) ? data.liked : []
  return { counts, liked }
}

/** 切换某条评论的点赞状态（服务端按 likerKey 原子去重），返回 { likes, liked }。 */
async function toggleLike (commentId, likerKey) {
  const data = unwrap(await cloud.database.rpc('toggle_comment_like', {
    p_comment_id: commentId,
    p_liker_key: likerKey
  }), '切换点赞')
  return { likes: Number((data && data.likes) || 0), liked: !!(data && data.liked) }
}

/** 清理过期去重记录，避免表无限增长；失败不影响主流程。 */
async function cleanupSeen (day) {
  const result = await cloud.database
    .from('community_view_seen')
    .delete()
    .lt('day', day)
  return !result.error
}

async function addComment (comment) {
  const row = {
    id: comment.id,
    path: comment.path,
    nick: comment.nick,
    content: comment.content,
    created_at: comment.createdAt,
    location: comment.location,
    device: comment.device,
    parent_id: comment.parentId || null
  }
  const data = unwrap(await cloud.database
    .from('community_comments')
    .insert(row)
    .select(COMMENT_COLUMNS)
    .single(), '保存评论')
  return toComment(data)
}

module.exports = {
  publicConfig,
  listComments,
  countComments,
  getViews,
  getPage,
  seenToday,
  markSeen,
  incrementViews,
  cleanupSeen,
  addComment,
  getLikes,
  toggleLike
}
