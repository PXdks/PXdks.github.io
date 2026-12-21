/**
 * 查看 discussion #3 每条评论的原始字段，定位空壳父评论的真实状态。
 */
const { gql } = require('./gh-graphql.js')

;(async () => {
  const r = await gql(
    `query($owner: String!, $name: String!, $num: Int!) {
      repository(owner: $owner, name: $name) {
        discussion(number: $num) {
          comments(first: 50) {
            nodes {
              id
              body
              isMinimized
              author { login }
              createdAt
              replies(first: 10) { nodes { id body author { login } } }
            }
          }
        }
      }
    }`,
    { owner: 'PXdks', name: 'PXdks.github.io', num: 3 }
  )
  if (r.errors) { console.error('ERR', JSON.stringify(r.errors).slice(0, 400)); process.exit(1) }
  r.data.repository.discussion.comments.nodes.forEach((c, i) => {
    console.log(`[${i}] id=${c.id} author=${c.author && c.author.login} minimized=${c.isMinimized} len=${c.body.length}`)
    console.log(`     body=${JSON.stringify(c.body.slice(0, 60))}`)
    ;(c.replies.nodes || []).forEach(rp => {
      console.log(`     ↳ ${JSON.stringify(rp.body.slice(0, 60))}`)
    })
  })
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
