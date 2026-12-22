/**
 * 把已迁移的 Discussion 标题改成 giscus 的 pathname 映射约定。
 *
 * giscus client.js 的映射规则：
 *   term = location.pathname.substring(1).replace(/\.\w+$/, '')
 * 也就是 /blogs/thoughts/first.html -> blogs/thoughts/first
 * 之前迁移时标题写成了完整 pathname，strict=1 精确匹配不上，导致
 * giscus 报 "Discussion not found"。
 */
const { gql, OWNER, REPO } = require('./gh-graphql')

const MAP = [
  ['/blogs/datastructure/shun-xu-biao-de-cao-zuo.html', 'blogs/datastructure/shun-xu-biao-de-cao-zuo'],
  ['/blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan.html', 'blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan'],
  ['/blogs/thoughts/first.html', 'blogs/thoughts/first']
]

;(async () => {
  const repo = (await gql(`query($o:String!,$n:String!){
    repository(owner:$o,name:$n){ discussions(first:20){ nodes{ id number title } } }
  }`, { o: OWNER, n: REPO })).data.repository

  for (const [oldTitle, newTitle] of MAP) {
    const d = repo.discussions.nodes.find(x => x.title === oldTitle)
    if (!d) { console.log('未找到:', oldTitle); continue }
    const r = await gql(`mutation($id:ID!,$t:String!){
      updateDiscussion(input:{discussionId:$id, title:$t}){ discussion{ number title } }
    }`, { id: d.id, t: newTitle })
    if (r.errors) { console.log(`#${d.number} 改标题失败:`, r.errors[0].type, r.errors[0].message); continue }
    console.log(`#${d.number} ${r.data.updateDiscussion.discussion.title}`)
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
