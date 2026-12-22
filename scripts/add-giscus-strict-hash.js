/**
 * strict 模式下 giscus 的匹配方式：
 *   term = location.pathname.substring(1).replace(/\.\w+$/, '')
 *   resolvedTerm = SHA-1(term)          // hex
 *   search = repo:xxx in:body "<hash>"
 * 所以要让它认领自己，就得把该哈希写进 Discussion 正文。
 * 标题同时保留为 term，保持可读。
 */
const crypto = require('crypto')
const { gql, OWNER, REPO } = require('./gh-graphql')

const TERMS = [
  'blogs/datastructure/shun-xu-biao-de-cao-zuo',
  'blogs/thoughts/yi-xie-you-yi-si-de-wang-zhan',
  'blogs/thoughts/first'
]
const sha1 = s => crypto.createHash('sha1').update(s, 'utf8').digest('hex')
const MARK = h => `<!-- giscus strict term sha1: ${h} -->`

;(async () => {
  const repo = (await gql(`query($o:String!,$n:String!){
    repository(owner:$o,name:$n){ discussions(first:20){ nodes{ id number title body } } }
  }`, { o: OWNER, n: REPO })).data.repository

  for (const term of TERMS) {
    const h = sha1(term)
    const d = repo.discussions.nodes.find(x => x.title === term)
    if (!d) { console.log('未找到:', term); continue }
    if (d.body.includes(h)) { console.log(`#${d.number} 已含哈希，跳过`); continue }
    const newBody = `${d.body}\n\n${MARK(h)}`
    const r = await gql(`mutation($id:ID!,$b:String!){
      updateDiscussion(input:{discussionId:$id, body:$b}){ discussion{ number title } }
    }`, { id: d.id, b: newBody })
    if (r.errors) { console.log(`#${d.number} 写哈希失败:`, r.errors[0].type, r.errors[0].message); continue }
    console.log(`#${d.number} 已写入哈希 ${h}  ← ${term}`)
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
