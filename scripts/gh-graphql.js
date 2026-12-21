/**
 * GitHub GraphQL 辅助：查询仓库 Discussions 状态与分类。
 */
const fs = require('fs')
const https = require('https')

const TOKEN = process.env.GH_TOKEN
if (!TOKEN) {
  console.error('缺少 GH_TOKEN 环境变量')
  process.exit(1)
}
const OWNER = 'PXdks'
const REPO = 'PXdks.github.io'

function gql (query, variables = {}) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ query, variables })
    const req = https.request('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        'User-Agent': 'blog-comment-migration'
      }
    }, res => {
      let b = ''
      res.on('data', d => (b += d))
      res.on('end', () => {
        try { resolve(JSON.parse(b)) } catch (e) { reject(new Error(b.slice(0, 300))) }
      })
    })
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

module.exports = { gql, OWNER, REPO, TOKEN }

if (require.main === module) {
  ;(async () => {
    const r = await gql(`query($owner:String!,$name:String!){
      repository(owner:$owner, name:$name) {
        id
        hasDiscussionsEnabled
        discussionCategories(first:20) { nodes { id name slug emoji isAnswerable } }
      }
    }`, { owner: OWNER, name: REPO })
    console.log(JSON.stringify(r, null, 1))
  })().catch(e => { console.error('ERR', e.message); process.exit(1) })
}
