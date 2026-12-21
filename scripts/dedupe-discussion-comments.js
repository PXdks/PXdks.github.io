/**
 * 清理迁移过程中产生的重复评论。
 *
 * 背景：首次运行时「111」已作为根评论的回复写入；修正回复层级后重跑，
 * 幂等判断只比对「顶层评论正文」，漏掉了线程内的回复，于是又建了一条顶层副本。
 * 这里按「正文首行 + 正文内容」判重，保留线程内的那条，删除多余的顶层副本。
 */
const { gql } = require('./gh-graphql.js')

const DISCUSSION_NUMBER = 3
const TARGET_HEAD = '**Anonymous** · 2026-10-26 21:41（迁移自 LeanCloud）'
const TARGET_TEXT = '@Anonymous  , 111'

;(async () => {
  const r = await gql(
    `query($owner: String!, $name: String!, $num: Int!) {
      repository(owner: $owner, name: $name) {
        discussion(number: $num) {
          id
          comments(first: 50) {
            nodes {
              id body
              replies(first: 20) { nodes { id body } }
            }
          }
        }
      }
    }`,
    { owner: 'PXdks', name: 'PXdks.github.io', num: DISCUSSION_NUMBER }
  )
  if (r.errors) throw new Error(JSON.stringify(r.errors).slice(0, 300))

  const d = r.data.repository.discussion
  const isTarget = body => {
    const lines = body.split('\n')
    return lines[0] === TARGET_HEAD && lines.slice(2).join(' ').trim() === TARGET_TEXT
  }

  const topMatches = d.comments.nodes.filter(c => isTarget(c.body))
  const inThread = d.comments.nodes.some(c => (c.replies.nodes || []).some(rp => isTarget(rp.body)))

  console.log(`顶层匹配 ${topMatches.length} 条，线程内已有 ${inThread ? '是' : '否'}`)

  if (inThread && topMatches.length > 0) {
    for (const dup of topMatches) {
      const del = await gql(
        `mutation($id: ID!) { deleteDiscussionComment(input: { id: $id }) { comment { id } } }`,
        { id: dup.id }
      )
      if (del.errors) throw new Error('delete failed: ' + JSON.stringify(del.errors).slice(0, 300))
      console.log('  已删除重复顶层评论:', dup.id)
    }
  } else {
    console.log('  无需清理')
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
