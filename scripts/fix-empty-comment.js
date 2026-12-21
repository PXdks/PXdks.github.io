/**
 * 修复 discussion #3 里被误删正文的那条顶层评论。
 *
 * 去重脚本按「首行 + 正文」匹配，删除时命中了线程内那条的父级占位评论
 * （GitHub 把被删评论留成空壳），导致顶层出现一条空评论。
 * 这里把空壳的正文补回原内容。
 */
const { gql } = require('./gh-graphql.js')

const DISCUSSION_NUMBER = 3
const FIXED_BODY = [
  '**Anonymous** · 2026-10-26 21:41（迁移自 LeanCloud）',
  '',
  '@Anonymous  , 111'
].join('\n')

;(async () => {
  const r = await gql(
    `query($owner: String!, $name: String!, $num: Int!) {
      repository(owner: $owner, name: $name) {
        discussion(number: $num) {
          comments(first: 50) { nodes { id body replies(first: 20) { nodes { body } } } }
        }
      }
    }`,
    { owner: 'PXdks', name: 'PXdks.github.io', num: DISCUSSION_NUMBER }
  )
  if (r.errors) throw new Error(JSON.stringify(r.errors).slice(0, 300))

  const comments = r.data.repository.discussion.comments.nodes
  // 找「本身为空、但带着回复」的占位评论
  const shells = comments.filter(c =>
    c.body.trim() === '' && (c.replies.nodes || []).length > 0
  )
  console.log(`空壳父评论: ${shells.length} 条`)

  for (const s of shells) {
    const up = await gql(
      `mutation($id: ID!, $body: String!) {
        updateDiscussionComment(input: { commentId: $id, body: $body }) { comment { id body } }
      }`,
      { id: s.id, body: FIXED_BODY }
    )
    if (up.errors) throw new Error('update failed: ' + JSON.stringify(up.errors).slice(0, 300))
    console.log('  已修复:', s.id)
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
