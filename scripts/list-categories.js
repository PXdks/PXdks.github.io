/**
 * 列出仓库的 Discussion 分类（启用 Discussions 后 GitHub 会自动建默认分类）。
 */
const { gql, OWNER, REPO } = require('./gh-graphql.js')

;(async () => {
  const r = await gql(
    `query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        discussionCategories(first: 25) {
          nodes { id name slug emoji isAnswerable }
        }
      }
    }`,
    { owner: OWNER, name: REPO }
  )
  if (r.errors) {
    console.error('GraphQL errors:', JSON.stringify(r.errors).slice(0, 500))
    process.exit(1)
  }
  const nodes = r.data.repository.discussionCategories.nodes
  console.log('分类数量:', nodes.length)
  nodes.forEach(n => console.log(`  ${n.name} | slug=${n.slug} | id=${n.id} | answerable=${n.isAnswerable}`))
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
