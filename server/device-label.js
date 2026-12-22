/**
 * 把 User-Agent 转成「系统 · 浏览器 主版本」的可读标签。
 * 只做展示用的粗粒度识别，不保存原始 UA。
 */
function describeDevice (ua) {
  ua = String(ua || '')
  if (!ua) return '未知设备'

  let browser = ''
  let version = ''
  const pick = (re) => (re.exec(ua) || [])[1] || ''

  if (/MicroMessenger\//i.test(ua)) {
    browser = '微信内置浏览器'
    version = pick(/MicroMessenger\/(\d+)/i)
  } else if (/Edg(?:e|A|iOS)?\//.test(ua)) {
    browser = 'Edge'
    version = pick(/(?:Edg|EdgA|EdgiOS)\/(\d+)/)
  } else if (/OPR\//.test(ua)) {
    browser = 'Opera'
    version = pick(/OPR\/(\d+)/)
  } else if (/Firefox\/|FxiOS\//.test(ua)) {
    browser = 'Firefox'
    version = pick(/(?:Firefox|FxiOS)\/(\d+)/)
  } else if (/(?:HeadlessChrome|Chrome|CriOS)\//.test(ua)) {
    browser = 'Chrome'
    version = pick(/(?:HeadlessChrome|Chrome|CriOS)\/(\d+)/)
  } else if (/Version\/[\d.]+.*Safari\//.test(ua)) {
    browser = 'Safari'
    version = pick(/Version\/(\d+)/)
  } else if (/MSIE |Trident\//.test(ua)) {
    browser = 'Internet Explorer'
    version = /MSIE (\d+)/.test(ua) ? pick(/MSIE (\d+)/) : '11'
  } else if (/curl\//i.test(ua)) {
    browser = 'curl'
  } else if (/node/i.test(ua)) {
    browser = 'Node.js'
  }

  let os = ''
  if (/Windows NT 10\.0/.test(ua)) os = 'Windows 10/11'
  else if (/Windows NT 6\.3/.test(ua)) os = 'Windows 8.1'
  else if (/Windows NT 6\.1/.test(ua)) os = 'Windows 7'
  else if (/Windows/.test(ua)) os = 'Windows'
  else if (/Android/.test(ua)) os = 'Android'
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS'
  else if (/Mac OS X|Macintosh/.test(ua)) os = 'macOS'
  else if (/CrOS/.test(ua)) os = 'ChromeOS'
  else if (/Linux/.test(ua)) os = 'Linux'

  const engine = [browser, version].filter(Boolean).join(' ')
  if (os && engine) return `${os} · ${engine}`
  return os || engine || '未知设备'
}

module.exports = { describeDevice }
