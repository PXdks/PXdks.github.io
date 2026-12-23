const { gql, OWNER, REPO } = require('./gh-graphql.js')

;(async () => {
  const q = `query($o: String!, $n: String!) {
    repository(owner: $o, name: $n) {
      discussions(first: 10) {
        nodes {
          id number title
          comments(first: 30) {
            nodes {
              id body createdAt author { login }
              replies(first: 30) { nodes { id body createdAt author { login } } }
            }
          }
        }
      }
    }
  }`
  const r = await gql(q, { o: OWNER, n: REPO })
  if (r.errors) {
    console.error(JSON.stringify(r.errors).slice(0, 500))
    process.exit(1)
  }
  for (const d of r.data.repository.discussions.nodes) {
    console.log('#' + d.number, d.title, '| id=' + d.id)
    d.comments.nodes.forEach(c => {
      console.log('  [C]', c.id, '|', c.createdAt, '|', c.author ? c.author.login : '?', '|', JSON.stringify(c.body).slice(0, 240))
      c.replies.nodes.forEach(rep => {
        console.log('    [R]', rep.id, '|', rep.createdAt, '|', rep.author ? rep.author.login : '?', '|', JSON.stringify(rep.body).slice(0, 180))
      })
    })
  }
})().catch(e => { console.error(e); process.exit(1) })
