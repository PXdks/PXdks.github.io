/**
 * 修复 discussion #3 的层级：
 * 1. 删除残留的空壳父评论（它带着一条错位的回复）
 * 2. 把「2026.12.21」这条回复重新挂到根评论「7.14」下
 *
 * GitHub Discussions 只支持一层回复，Valine 的二级回复（pid 指向另一条回复）
 * 无法完全还原，这里退化为挂在同一个根评论下。
 */
const { gql } = require('./gh-graphql.js')

const DISCUSSION_NUMBER = 3
const REPLY_BODY = [
  '**Anonymous** · 2026-12-21 22:12（迁移自 LeanCloud）',
  '',
  '@Anonymous  , 2026.12.21'
].join('\n')

;(async () => {
  const r = await gql(
    `query($owner: String!, $name: String!, $num: Int!) {
      repository(owner: $owner, name: $name) {
        discussion(number: $num) {
          id
          comments(first: 50) {
            nodes { id body replies(first: 10) { nodes { id body } } }
          }
        }
      }
    }`,
    { owner: 'PXdks', name: 'PXdks.github.io', num: DISCUSSION_NUMBER }
  )
  if (r.errors) throw new Error(JSON.stringify(r.errors).slice(0, 300))
  const disc = r.data.repository.discussion

  const shell = disc.comments.nodes.find(c => c.body.trim() === '' && (c.replies.nodes || []).length > 0)
  if (!shell) {
    console.log('没有空壳评论，无需修复')
    return
  }
  console.log('发现空壳评论:', shell.id)

  // 根评论「7.14」：正文含 7.14 的那条
  const root = disc.comments.nodes.find(c => c.body.includes('7.14'))
  if (!root) throw new Error('找不到根评论')
  console.log('根评论:', root.id)

  // 先补回回复，再删空壳，避免回复丢失
  const add = await gql(
    `mutation($input: AddDiscussionCommentInput!) {
      addDiscussionComment(input: $input) { comment { id url } }
    }`,
    { input: { discussionId: disc.id, body: REPLY_BODY, replyToId: root.id } }
  )
  if (add.errors) throw new Error('addComment failed: ' + JSON.stringify(add.errors).slice(0, 300))
  console.log('  ✓ 已把 2026.12.21 挂到根评论下')

  const del = await gql(
    `mutation($id: ID!) { deleteDiscussionComment(input: { id: $id }) { comment { id } } }`,
    { id: shell.id }
  )
  if (del.errors) throw new Error('delete failed: ' + JSON.stringify(del.errors).slice(0, 300))
  console.log('  ✓ 已删除空壳评论')
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
