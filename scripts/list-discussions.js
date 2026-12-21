/**
 * 列出仓库全部 Discussion，确认没有残留的临时/空壳条目。
 */
const { gql, OWNER, REPO } = require('./gh-graphql')

;(async () => {
  const r = await gql(`query($o:String!,$n:String!){
    repository(owner:$o,name:$n){
      discussions(first:30){ nodes { number title closed comments(first:1){ totalCount } } }
    }
  }`, { o: OWNER, n: REPO })
  if (r.errors) { console.error(JSON.stringify(r.errors)); process.exit(1) }
  const nodes = r.data.repository.discussions.nodes
  console.log('Discussion 总数:', nodes.length)
  nodes.forEach(d => {
    console.log(`#${d.number} | closed=${d.closed} | 评论数=${d.comments.totalCount} | ${d.title}`)
  })
  const junk = nodes.filter(d => /__permtest__/.test(d.title))
  console.log('\n残留临时条目:', junk.length)
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
