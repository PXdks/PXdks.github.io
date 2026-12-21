/**
 * 校验迁移结果：列出每个 discussion 的标题与评论，确认数量、作者时间与回复层级。
 */
const { gql, OWNER, REPO } = require('./gh-graphql.js')

;(async () => {
  const r = await gql(
    `query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        discussions(first: 20) {
          nodes {
            number title url
            comments(first: 50) {
              nodes {
                body
                isAnswer
                replies(first: 20) { nodes { body } }
              }
            }
          }
        }
      }
    }`,
    { owner: OWNER, name: REPO }
  )
  if (r.errors) {
    console.error('ERR', JSON.stringify(r.errors).slice(0, 400))
    process.exit(1)
  }
  const ds = r.data.repository.discussions.nodes
  console.log(`discussions: ${ds.length}\n`)
  let total = 0
  ds.forEach(d => {
    const top = d.comments.nodes
    const replyCount = top.reduce((a, c) => a + (c.replies ? c.replies.nodes.length : 0), 0)
    total += top.length + replyCount
    console.log(`#${d.number} ${d.title}`)
    console.log(`  ${d.url}`)
    console.log(`  顶层评论 ${top.length} 条，回复 ${replyCount} 条`)
    top.forEach(c => {
      const head = c.body.split('\n')[0]
      const rest = c.body.split('\n').slice(2).join(' ').trim()
      console.log(`    • ${head}`)
      console.log(`      ${rest.slice(0, 60)}`)
      ;(c.replies ? c.replies.nodes : []).forEach(rp => {
        console.log(`      ↳ ${rp.body.split('\n')[0]}`)
        console.log(`        ${rp.body.split('\n').slice(2).join(' ').trim().slice(0, 60)}`)
      })
    })
    console.log('')
  })
  console.log(`评论总数: ${total}`)
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
