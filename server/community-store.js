const fs = require('fs')
const path = require('path')

/**
 * 单进程 JSON 文件存储。
 * 首次启动时从 seed.json 初始化；写入临时文件后 rename 替换，避免中途退出留下半份 JSON。
 */
function createStore (file, seedFile) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  let data
  if (fs.existsSync(file)) {
    data = JSON.parse(fs.readFileSync(file, 'utf8'))
  } else {
    data = JSON.parse(fs.readFileSync(seedFile, 'utf8'))
  }
  data.views = data.views || {}
  data.comments = Array.isArray(data.comments) ? data.comments : []
  data.seen = data.seen || {}

  function save () {
    const temp = file + '.tmp'
    fs.writeFileSync(temp, JSON.stringify(data), { mode: 0o600 })
    fs.renameSync(temp, file)
  }
  if (!fs.existsSync(file)) save()
  return { data, save }
}

module.exports = { createStore }
