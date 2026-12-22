/**
 * 把 server/seed.json（LeanCloud 迁移来的历史评论与浏览量基线）
 * 转成可直接在云数据库执行的 SQL 文本，输出到 .workbuddy/cloud-seed/。
 */
const fs = require('fs')
const path = require('path')

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/seed.json'), 'utf8'))
const outDir = path.join(__dirname, '../.workbuddy/cloud-seed')
fs.mkdirSync(outDir, { recursive: true })

const sqlStr = value => "'" + String(value).replace(/'/g, "''") + "'"
const sqlNullable = value => (value === null || value === undefined ? 'NULL' : sqlStr(value))

const viewRows = Object.entries(seed.views)
  .map(([p, v]) => `(${sqlStr(p)}, ${Number(v)})`)
  .join(',\n')
const viewsSql = `INSERT INTO community_views (path, views) VALUES\n${viewRows}\nON CONFLICT (path) DO NOTHING;`

const commentRows = seed.comments
  .map(c => `(${[
    sqlStr(c.id),
    sqlStr(c.path),
    sqlStr(c.nick),
    sqlStr(c.content),
    `${sqlStr(c.createdAt)}::timestamptz`,
    sqlNullable(c.location),
    sqlNullable(c.device),
    sqlNullable(c.parentId)
  ].join(', ')})`)
  .join(',\n')
const commentsSql = `INSERT INTO community_comments (id, path, nick, content, created_at, location, device, parent_id) VALUES\n${commentRows}\nON CONFLICT (id) DO NOTHING;`

fs.writeFileSync(path.join(outDir, 'views.sql'), viewsSql)
fs.writeFileSync(path.join(outDir, 'comments.sql'), commentsSql)
console.log('views rows:', Object.keys(seed.views).length, '→', path.join(outDir, 'views.sql'))
console.log('comments rows:', seed.comments.length, '→', path.join(outDir, 'comments.sql'))
