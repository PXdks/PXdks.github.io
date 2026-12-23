const { gql, OWNER, REPO } = require('./gh-graphql.js')

const DISCUSSION_NUMBER = 2
const REPLY_TO_ID = 'DC_kwDOGsV7Ts4BOkq0' // Discussion #2 里 "hello ..." 那条根评论
const BODY = '**vivi** · 2026-12-22 21:49（迁移自博客评论服务）\n\n1'

;(async () => {
  const repoQ = `query($o: String!, $n: String!) {
    repository(owner: $o, name: $n) {
      discussion(number: ${DISCUSSION_NUMBER}) {
        id title
        comments(first: 30) {
          nodes {
            id
            replies(first: 30) { nodes { id body } }
          }
        }
      }
    }
  }`
  const repoRes = await gql(repoQ, { o: OWNER, n: REPO })
  if (repoRes.errors) {
    console.error('query failed:', JSON.stringify(repoRes.errors).slice(0, 400))
    process.exit(1)
  }
  const node = repoRes.data.repository.discussion
  const parent = node.comments.nodes.find(c => c.id === REPLY_TO_ID)
  if (!parent) throw new Error('未找到目标根评论 ' + REPLY_TO_ID)
  const exists = (parent.replies.nodes || []).some(r => String(r.body || '').includes('vivi'))
  if (exists) {
    console.log('已存在 vivi 的回复，跳过')
    return
  }
  const mutation = `mutation($discussionId: ID!, $body: String!, $replyToId: ID!) {
    addDiscussionComment(input: { discussionId: $discussionId, body: $body, replyToId: $replyToId }) {
      comment { id url }
    }
  }`
  const res = await gql(mutation, { discussionId: node.id, body: BODY, replyToId: REPLY_TO_ID })
  if (res.errors) {
    console.error('add failed:', JSON.stringify(res.errors).slice(0, 500))
    process.exit(1)
  }
  console.log('已添加:', JSON.stringify(res.data.addDiscussionComment.comment))
})().catch(e => { console.error(e); process.exit(1) })
