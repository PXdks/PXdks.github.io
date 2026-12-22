/**
 * 根据来访 IP 查询大致归属地（只用于评论展示，不保存原始 IP）。
 * 使用公开的 ipwho.is 接口；查询失败或内网地址时给出兜底文案。
 */
const REGION_CN = {
  Beijing: '北京',
  Shanghai: '上海',
  Tianjin: '天津',
  Chongqing: '重庆',
  Guangdong: '广东',
  Zhejiang: '浙江',
  Jiangsu: '江苏',
  Sichuan: '四川',
  Hubei: '湖北',
  Hunan: '湖南',
  Fujian: '福建',
  Shandong: '山东',
  Henan: '河南',
  Hebei: '河北',
  Anhui: '安徽',
  Jiangxi: '江西',
  Shaanxi: '陕西',
  Liaoning: '辽宁',
  Jilin: '吉林',
  Heilongjiang: '黑龙江',
  Yunnan: '云南',
  Guizhou: '贵州',
  Guangxi: '广西',
  Hainan: '海南',
  Shanxi: '山西',
  Gansu: '甘肃',
  Qinghai: '青海',
  Ningxia: '宁夏',
  Xinjiang: '新疆',
  Tibet: '西藏',
  'Inner Mongolia': '内蒙古',
  'Hong Kong': '中国香港',
  Macau: '中国澳门',
  Taiwan: '中国台湾'
}

const cache = new Map()
const CACHE_MAX = 500

function isPrivateIp (ip) {
  if (!ip) return true
  ip = ip.replace(/^::ffff:/, '')
  if (ip === '::1' || ip === '127.0.0.1' || ip.startsWith('127.')) return true
  if (/^10\./.test(ip) || /^192\.168\./.test(ip) || /^169\.254\./.test(ip)) return true
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true
  if (/^(fc|fd|fe80|fc00)/i.test(ip)) return true
  return false
}

function normalizeIp (ip) {
  if (!ip) return ''
  return String(ip).split(',')[0].trim().replace(/^::ffff:/, '').replace(/^\[|\]$/g, '')
}

function formatLocation (data) {
  if (!data || !data.success) return ''
  const isCN = data.country_code === 'CN' || data.country === 'China'
  if (isCN) {
    // ipwho.is 的省级字段常带拼音后缀，例如 "Guangdong Sheng"、"Beijing Shi"
    const raw = String(data.region || '').trim()
    const cleaned = raw
      .replace(/\s+(Sheng|Shi|Zizhiqu)$/i, '')
      .replace(/\s+.*Autonomous Region$/i, '')
      .trim()
    const matched = Object.keys(REGION_CN).find(k => cleaned.toLowerCase().startsWith(k.toLowerCase()))
    const region = REGION_CN[raw] || REGION_CN[cleaned] || (matched ? REGION_CN[matched] : cleaned)
    return ['中国', region].filter(Boolean).join(' · ')
  }
  return [data.country, data.region, data.city].filter(Boolean).join(' · ')
}

async function lookupLocation (rawIp) {
  const ip = normalizeIp(rawIp)
  if (isPrivateIp(ip)) return '本地'
  if (cache.has(ip)) return cache.get(ip)

  let result = '未知'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  try {
    const res = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,region,city`,
      { signal: controller.signal, headers: { 'User-Agent': 'pxdks-blog-comments/1.0' } }
    )
    if (res.ok) {
      const data = await res.json()
      result = formatLocation(data) || '未知'
    }
  } catch (error) {
    // 网络超时、接口不可用时不影响评论提交
    result = '未知'
  } finally {
    clearTimeout(timer)
  }

  if (cache.size >= CACHE_MAX) {
    const first = cache.keys().next().value
    cache.delete(first)
  }
  cache.set(ip, result)
  return result
}

module.exports = { lookupLocation, isPrivateIp, normalizeIp, formatLocation }
