/**
 * 清理 Discussion #3 的残留：
 *  - 删除正文为空的父评论（它下面挂着一条重复的「2026.12.21」回复）
 * 根评论「7.14」下已有一条正确的「2026.12.21」，删掉空壳后不再重复。
 */
const { gql } = require('./gh-graphql')

const EMPTY_PARENT = 'DC_kwDOGsV7Ts4BOkrB'

;(async () => {
  // 先确认要删的目标确实是空壳
  const check = (await gql(`query($id:ID!){ node(id:$id){ ... on DiscussionComment { id body replies(first:10){ totalCount nodes { id body } } } } }`, { id: EMPTY_PARENT })).data
  const node = check.node
  console.log('目标:', node.id, '| 正文长度:', (node.body || '').length, '| 回复数:', node.replies.totalCount)
  if ((node.body || '').trim().length > 0) {
    console.log('正文非空，放弃删除以免误伤。')
    process.exit(1)
  }

  const r = await gql(`mutation($id:ID!){ deleteDiscussionComment(input:{id:$id}){ clientMutationId } }`, { id: EMPTY_PARENT })
  if (r.errors) {
    console.log('删除失败:', JSON.stringify(r.errors, null, 1))
    process.exit(1)
  }
  console.log('已删除空壳父评论。')
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
