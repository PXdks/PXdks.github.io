/**
 * 安全探测 deleteDiscussion 权限：
 * 创建一个临时 Discussion（标题带 __permtest__ 前缀），随即尝试删除。
 * 不触碰任何真实迁移数据。
 */
const { gql, OWNER, REPO } = require('./gh-graphql')

;(async () => {
  const info = (await gql(`query($o:String!,$n:String!){
    repository(owner:$o,name:$n){
      id
      discussionCategories(first:20){ nodes{ id name } }
    }
  }`, { o: OWNER, n: REPO })).data.repository

  const cat = info.discussionCategories.nodes.find(c => c.name === 'Announcements') || info.discussionCategories.nodes[0]
  console.log('分类:', cat.name)

  const created = await gql(`mutation($r:ID!,$c:ID!,$t:String!,$b:String!){
    createDiscussion(input:{repositoryId:$r, categoryId:$c, title:$t, body:$b}){ discussion { id number title } }
  }`, { r: info.id, c: cat.id, t: '__permtest__ 请忽略', b: '权限探测用临时 Discussion。' })

  if (created.errors) { console.log('创建失败:', JSON.stringify(created.errors)); process.exit(1) }
  const disc = created.data.createDiscussion.discussion
  console.log('临时 Discussion 已创建: #', disc.number, disc.id)

  const del = await gql(`mutation($id:ID!){ deleteDiscussion(input:{id:$id}){ discussion { id } } }`, { id: disc.id })
  if (del.errors) {
    console.log('deleteDiscussion ->', del.errors[0].type, ':', del.errors[0].message)
    console.log('⚠ 临时 Discussion #', disc.number, ' 需要手动删除')
    process.exit(0)
  }
  console.log('deleteDiscussion -> 成功，临时 Discussion 已清理。')
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
