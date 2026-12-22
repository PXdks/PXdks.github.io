/**
 * 复现 giscus 的 Discussion 搜索：对比不同查询写法能否命中已迁移的 Discussion。
 * 目的：定位「Discussion not found」到底卡在哪一步（搜索语法 / 分类过滤 / 标题精确匹配）。
 */
const { gql, OWNER, REPO } = require('./gh-graphql')

const TERM = process.argv[2] || '/blogs/thoughts/first.html'

const QUERIES = [
  `repo:${OWNER}/${REPO} in:title "${TERM}"`,
  `repo:${OWNER}/${REPO} category:Announcements in:title "${TERM}"`,
  `repo:${OWNER}/${REPO} category:"Announcements" in:title "${TERM}"`,
  `repo:${OWNER}/${REPO} in:title "${TERM.replace(/^\//, '')}"`,
  `repo:${OWNER}/${REPO} in:title "first.html"`,
  `repo:${OWNER}/${REPO} in:title "first"`,
  `repo:${OWNER}/${REPO} ${TERM}`
]

;(async () => {
  console.log('目标标题:', TERM, '\n')
  for (const q of QUERIES) {
    const r = await gql(`query($q:String!){
      search(query:$q, type:DISCUSSION, first:10){
        discussionCount
        nodes{ ... on Discussion { number title category { name } } }
      }
    }`, { q })
    if (r.errors) { console.log('✗', q, '\n   ERR', JSON.stringify(r.errors).slice(0, 200)); continue }
    const s = r.data.search
    const hit = s.nodes.find(n => n && n.title === TERM)
    console.log(`${hit ? '✓' : '✗'} [${s.discussionCount}] ${q}`)
    s.nodes.forEach(n => { if (n) console.log('     -', n.title, '| 分类:', n.category && n.category.name) })
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
