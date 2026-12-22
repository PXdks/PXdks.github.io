/**
 * 诊断 giscus App 在本仓库的实际授权范围。
 *
 * 思路：giscus 用自己 App 的 installation token 调 GraphQL 搜索 Discussion。
 * 我的 PAT 能搜到，说明标题和分类都没问题；giscus 搜不到，最可能是
 * App 安装时没有覆盖到这个仓库，或缺少 Discussions 读权限。
 *
 * 这里通过仓库的 installation 列表（需要 repo 权限的 PAT）确认 App 到底装在哪。
 */
const https = require('https')
const { OWNER, REPO, TOKEN } = require('./gh-graphql')

function rest (path) {
  return new Promise((resolve, reject) => {
    const req = https.request('https://api.github.com' + path, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'blog-diag'
      }
    }, res => {
      let b = ''
      res.on('data', d => (b += d))
      res.on('end', () => resolve({ status: res.statusCode, body: b }))
    })
    req.on('error', reject)
    req.end()
  })
}

;(async () => {
  const paths = [
    `/repos/${OWNER}/${REPO}/installations`,
    `/user/installations`,
    `/orgs/${OWNER}/installations`
  ]
  for (const p of paths) {
    const r = await rest(p)
    console.log(`\nGET ${p} -> ${r.status}`)
    console.log('  ', r.body.slice(0, 600))
  }
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
