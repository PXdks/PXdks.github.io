/**
 * 验证 strict 模式（in:body 搜 SHA-1 哈希）能否命中 Discussion。
 */
const { gql } = require('./gh-graphql')

const HASH = process.argv[2] || '498c5c05c36c32eb7fafc0ba7e68b3bf1e73f581'

;(async () => {
  const queries = [
    `repo:pxdks/pxdks.github.io category:"Announcements" in:body "${HASH}"`,
    `repo:pxdks/pxdks.github.io in:body "${HASH}"`
  ]
  for (const q of queries) {
    const r = await gql(`query($q:String!){
      search(query:$q, type:DISCUSSION, last:1){
        discussionCount
        nodes{ ... on Discussion { number title } }
      }
    }`, { q })
    if (r.errors) { console.log('ERR', q, JSON.stringify(r.errors).slice(0, 200)); continue }
    const s = r.data.search
    console.log(`${q.includes('category') ? '带分类' : '不带分类'} -> count=${s.discussionCount}`, s.nodes[0] ? `| #${s.nodes[0].number} ${s.nodes[0].title}` : '')
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
