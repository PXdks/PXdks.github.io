/**
 * 评论区「当前访客」信息：设备/浏览器识别（本地解析 UA）+ IP 粗略归属地（公开接口）。
 *
 * 注意：
 * - 这里只描述当前访客自己，仅在浏览器内展示、不上传也不保存；
 *   giscus 评论者发布评论时的 IP/设备并不会被记录，每条评论无法显示这些信息。
 * - 归属地接口并发请求、取最先成功的一个；全部失败或超时则返回空字符串，由组件静默隐藏。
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

const CITY_CN = {
  Beijing: '北京',
  Shanghai: '上海',
  Tianjin: '天津',
  Chongqing: '重庆',
  Shenzhen: '深圳',
  Guangzhou: '广州',
  Hangzhou: '杭州',
  Nanjing: '南京',
  Suzhou: '苏州',
  Chengdu: '成都',
  Wuhan: '武汉',
  "Xi'an": '西安',
  Xian: '西安',
  Changsha: '长沙',
  Zhengzhou: '郑州',
  Qingdao: '青岛',
  Jinan: '济南',
  Xiamen: '厦门',
  Fuzhou: '福州',
  Ningbo: '宁波',
  Wuxi: '无锡',
  Hefei: '合肥',
  Kunming: '昆明',
  Shenyang: '沈阳',
  Dalian: '大连',
  Harbin: '哈尔滨',
  Changchun: '长春',
  Shijiazhuang: '石家庄',
  Taiyuan: '太原',
  Nanchang: '南昌',
  Nanning: '南宁',
  Guiyang: '贵阳',
  Lanzhou: '兰州',
  Haikou: '海口',
  Sanya: '三亚',
  Urumqi: '乌鲁木齐',
  Hohhot: '呼和浩特',
  Yinchuan: '银川',
  Xining: '西宁',
  Lhasa: '拉萨',
  Zhuhai: '珠海',
  Foshan: '佛山',
  Dongguan: '东莞',
  Wenzhou: '温州',
  Quanzhou: '泉州',
  Yantai: '烟台',
  Luoyang: '洛阳',
  Xuzhou: '徐州',
  Changzhou: '常州',
  Nantong: '南通',
  Jiaxing: '嘉兴',
  Shaoxing: '绍兴',
  Huizhou: '惠州',
  Zhongshan: '中山',
  'Hong Kong': '中国香港',
  Macau: '中国澳门',
  Taipei: '台北'
}

/** 归属地接口（均为公开、免注册、支持 CORS），并发请求取最先成功的一个 */
const GEO_SOURCES = [
  {
    url: 'https://get.geojs.io/v1/ip/geo.json',
    pick: d => ({ country: d.country, countryCode: d.country_code, region: d.region, city: d.city })
  },
  {
    url: 'https://api.ipapi.is/',
    pick: d => ({ country: d.country, countryCode: d.country_code, region: d.region, city: d.city })
  },
  {
    url: 'https://ipinfo.io/json',
    pick: d => ({ country: d.country, countryCode: d.country_code, region: d.region, city: d.city })
  }
]

function fetchJson (url, timeout) {
  if (typeof fetch !== 'function') return Promise.resolve(null)
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null
  return fetch(url, {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
    headers: { Accept: 'application/json' },
    signal: ctrl ? ctrl.signal : undefined
  }).then(res => (res.ok ? res.json() : null)).catch(() => null).then(data => {
    if (timer) clearTimeout(timer)
    return data
  })
}

function normalizeProvince (raw) {
  const cleaned = String(raw || '').trim()
    .replace(/\s+(Sheng|Shi|Zizhiqu)$/i, '')
    .replace(/\s+.*Autonomous Region$/i, '')
    .trim()
  if (!cleaned) return ''
  if (REGION_CN[cleaned]) return REGION_CN[cleaned]
  const hit = Object.keys(REGION_CN).find(k => cleaned.toLowerCase().startsWith(k.toLowerCase()))
  return hit ? REGION_CN[hit] : cleaned
}

function formatRegion (info) {
  if (!info) return ''
  const country = String(info.country || '').trim()
  const code = String(info.countryCode || '').trim()
  const region = String(info.region || '').trim()
  const city = String(info.city || '').trim()
  const isCN = /^(CN|CHN)$/i.test(code) || /^(CN|CHN|china)$/i.test(country)
  if (isCN) {
    const prov = normalizeProvince(region)
    const cityCN = CITY_CN[city] || ''
    // 直辖市等 region 与 city 同名时不重复展示
    return ['中国', prov, cityCN && cityCN !== prov ? cityCN : ''].filter(Boolean).join(' · ')
  }
  return [country, region, city].filter(Boolean).join(' · ')
}

/**
 * 解析 User-Agent 为「设备类型 · 系统 · 浏览器 主版本」，如「电脑 · Windows 10/11 · Chrome 131」。
 */
export function describeDevice (ua) {
  ua = String(ua || (typeof navigator !== 'undefined' ? navigator.userAgent : ''))
  if (!ua) return ''

  let browser = ''
  let version = ''
  const pick = re => (re.exec(ua) || [])[1] || ''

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
  else if (/Android/.test(ua)) {
    const v = pick(/Android\s+(\d+(?:\.\d+)?)/)
    os = v ? `Android ${v}` : 'Android'
  } else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS'
  else if (/Mac OS X|Macintosh/.test(ua)) os = 'macOS'
  else if (/CrOS/.test(ua)) os = 'ChromeOS'
  else if (/Linux/.test(ua)) os = 'Linux'

  let type = ''
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) type = '平板'
  else if (/Mobile|iPhone|iPod|Windows Phone/i.test(ua)) type = '手机'
  else if (os) type = '电脑'

  return [type, os, [browser, version].filter(Boolean).join(' ')].filter(Boolean).join(' · ')
}

/**
 * 查询当前访客的 IP 粗略归属地（如「中国 · 广东 · 深圳」）。失败时返回空字符串。
 */
export function lookupLocation () {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve('')
  }
  return new Promise(resolve => {
    let pending = GEO_SOURCES.length
    let done = false
    GEO_SOURCES.forEach(src => {
      fetchJson(src.url, 4500).then(data => {
        if (done) return
        const text = data ? formatRegion(src.pick(data)) : ''
        if (text) {
          done = true
          resolve(text)
        }
      }).catch(() => {}).then(() => {
        if (!done) {
          pending -= 1
          if (pending <= 0) resolve('')
        }
      })
    })
  })
}
