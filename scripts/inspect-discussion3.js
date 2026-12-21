/**
 * 查看当前令牌身份、仓库权限，以及 Discussion #3 每条评论的作者与层级。
 */
const { gql, OWNER, REPO } = require('./gh-graphql')

;(async () => {
  const me = (await gql("{ viewer { login } }")).data
  console.log('令牌身份:', me.viewer.login)

  const repo = (await gql(`query($o:String!,$n:String!){
    repository(owner:$o,name:$n){
      viewerPermission
      discussion(number:3){
        id title url
        comments(first:50){
          totalCount
          nodes{
            id isAnswer body author { login } createdAt
            replies(first:20){ nodes{ id body author { login } createdAt } }
          }
        }
      }
    }
  }`, { o: OWNER, n: REPO })).data

  const d = repo.repository.discussion
  console.log('仓库权限:', repo.repository.viewerPermission)
  console.log('Discussion #3:', d.title, '| 顶层评论数:', d.comments.nodes.length, '| totalCount:', d.comments.totalCount)
  d.comments.nodes.forEach((c, i) => {
    console.log(`\n[顶层 ${i + 1}] id=${c.id} author=${c.author && c.author.login} len=${(c.body || '').length}`)
    console.log('  body:', JSON.stringify((c.body || '').slice(0, 120)))
    c.replies.nodes.forEach((r, j) => {
      console.log(`  └[回复 ${j + 1}] id=${r.id} author=${r.author && r.author.login} len=${(r.body || '').length}`)
      console.log('     body:', JSON.stringify((r.body || '').slice(0, 120)))
    })
  })
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
