/**
 * 根据来访 IP 查询大致归属地（只用于评论展示，不保存原始 IP）。
 * 使用公开的 ipwho.is 接口；国内 IP 解析到「省 · 地级市」，解析不到城市时退回省级。
 * 查询失败或内网地址时给出兜底文案。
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

/**
 * 城市英文/拼音 → 中文（地级市及以上，以及常见自治州/盟/地区）。
 * 键为 normalizeCityKey 处理后的形式（小写、去空格与连字符）。
 * 重名城市（苏州/宿州、泰州/台州、福州/抚州、宜春/伊春、海南…）由 CITY_BY_REGION 按省份消歧。
 */
const CITY_CN = {
  // 直辖市
  beijing: '北京',
  shanghai: '上海',
  tianjin: '天津',
  chongqing: '重庆',
  // 河北
  shijiazhuang: '石家庄',
  tangshan: '唐山',
  qinhuangdao: '秦皇岛',
  handan: '邯郸',
  xingtai: '邢台',
  baoding: '保定',
  zhangjiakou: '张家口',
  chengde: '承德',
  cangzhou: '沧州',
  langfang: '廊坊',
  hengshui: '衡水',
  // 山西
  taiyuan: '太原',
  datong: '大同',
  yangquan: '阳泉',
  changzhi: '长治',
  jincheng: '晋城',
  shuozhou: '朔州',
  jinzhong: '晋中',
  yuncheng: '运城',
  xinzhou: '忻州',
  linfen: '临汾',
  lvliang: '吕梁',
  // 内蒙古
  hohhot: '呼和浩特',
  huhehaote: '呼和浩特',
  baotou: '包头',
  wuhai: '乌海',
  chifeng: '赤峰',
  tongliao: '通辽',
  ordos: '鄂尔多斯',
  erdos: '鄂尔多斯',
  hulunbuir: '呼伦贝尔',
  hulunbeier: '呼伦贝尔',
  bayannur: '巴彦淖尔',
  bayannaoer: '巴彦淖尔',
  ulanqab: '乌兰察布',
  wulanchabu: '乌兰察布',
  hinggan: '兴安盟',
  xingan: '兴安盟',
  xilingol: '锡林郭勒盟',
  xilinguole: '锡林郭勒盟',
  alxa: '阿拉善盟',
  // 辽宁
  shenyang: '沈阳',
  dalian: '大连',
  anshan: '鞍山',
  fushun: '抚顺',
  benxi: '本溪',
  dandong: '丹东',
  jinzhou: '锦州',
  yingkou: '营口',
  fuxin: '阜新',
  liaoyang: '辽阳',
  panjin: '盘锦',
  tieling: '铁岭',
  chaoyang: '朝阳',
  huludao: '葫芦岛',
  // 吉林
  changchun: '长春',
  jilin: '吉林',
  siping: '四平',
  liaoyuan: '辽源',
  tonghua: '通化',
  baishan: '白山',
  songyuan: '松原',
  baicheng: '白城',
  yanbian: '延边',
  // 黑龙江
  harbin: '哈尔滨',
  haerbin: '哈尔滨',
  qiqihar: '齐齐哈尔',
  jixi: '鸡西',
  hegang: '鹤岗',
  shuangyashan: '双鸭山',
  daqing: '大庆',
  yichun: '宜春', // 默认宜春；黑龙江的伊春由 CITY_BY_REGION 覆盖
  jiamusi: '佳木斯',
  qitaihe: '七台河',
  mudanjiang: '牡丹江',
  heihe: '黑河',
  suihua: '绥化',
  daxinganling: '大兴安岭',
  // 江苏
  nanjing: '南京',
  wuxi: '无锡',
  xuzhou: '徐州',
  changzhou: '常州',
  suzhou: '苏州', // 默认苏州；安徽的宿州由 CITY_BY_REGION 覆盖
  nantong: '南通',
  lianyungang: '连云港',
  huaian: '淮安',
  yancheng: '盐城',
  yangzhou: '扬州',
  zhenjiang: '镇江',
  taizhou: '泰州', // 默认泰州；浙江的台州由 CITY_BY_REGION 覆盖
  suqian: '宿迁',
  // 浙江
  hangzhou: '杭州',
  ningbo: '宁波',
  wenzhou: '温州',
  jiaxing: '嘉兴',
  huzhou: '湖州',
  shaoxing: '绍兴',
  jinhua: '金华',
  quzhou: '衢州',
  zhoushan: '舟山',
  lishui: '丽水',
  // 安徽
  hefei: '合肥',
  wuhu: '芜湖',
  bengbu: '蚌埠',
  huainan: '淮南',
  maanshan: '马鞍山',
  huaibei: '淮北',
  tongling: '铜陵',
  anqing: '安庆',
  huangshan: '黄山',
  chuzhou: '滁州',
  fuyang: '阜阳',
  luan: '六安',
  bozhou: '亳州',
  chizhou: '池州',
  xuancheng: '宣城',
  // 福建
  fuzhou: '福州', // 默认福州；江西的抚州由 CITY_BY_REGION 覆盖
  xiamen: '厦门',
  putian: '莆田',
  sanming: '三明',
  quanzhou: '泉州',
  zhangzhou: '漳州',
  nanping: '南平',
  longyan: '龙岩',
  ningde: '宁德',
  // 江西
  nanchang: '南昌',
  jingdezhen: '景德镇',
  pingxiang: '萍乡',
  jiujiang: '九江',
  xinyu: '新余',
  yingtan: '鹰潭',
  ganzhou: '赣州',
  jian: '吉安',
  shangrao: '上饶',
  // 山东
  jinan: '济南',
  qingdao: '青岛',
  zibo: '淄博',
  zaozhuang: '枣庄',
  dongying: '东营',
  yantai: '烟台',
  weifang: '潍坊',
  jining: '济宁',
  taian: '泰安',
  weihai: '威海',
  rizhao: '日照',
  linyi: '临沂',
  dezhou: '德州',
  liaocheng: '聊城',
  binzhou: '滨州',
  heze: '菏泽',
  // 河南
  zhengzhou: '郑州',
  kaifeng: '开封',
  luoyang: '洛阳',
  pingdingshan: '平顶山',
  anyang: '安阳',
  hebi: '鹤壁',
  xinxiang: '新乡',
  jiaozuo: '焦作',
  puyang: '濮阳',
  xuchang: '许昌',
  luohe: '漯河',
  sanmenxia: '三门峡',
  nanyang: '南阳',
  shangqiu: '商丘',
  xinyang: '信阳',
  zhoukou: '周口',
  zhumadian: '驻马店',
  jiyuan: '济源',
  // 湖北
  wuhan: '武汉',
  huangshi: '黄石',
  shiyan: '十堰',
  yichang: '宜昌',
  xiangyang: '襄阳',
  ezhou: '鄂州',
  jingmen: '荆门',
  xiaogan: '孝感',
  jingzhou: '荆州',
  huanggang: '黄冈',
  xianning: '咸宁',
  suizhou: '随州',
  enshi: '恩施',
  xiantao: '仙桃',
  qianjiang: '潜江',
  tianmen: '天门',
  shennongjia: '神农架',
  // 湖南
  changsha: '长沙',
  zhuzhou: '株洲',
  xiangtan: '湘潭',
  hengyang: '衡阳',
  shaoyang: '邵阳',
  yueyang: '岳阳',
  changde: '常德',
  zhangjiajie: '张家界',
  yiyang: '益阳',
  chenzhou: '郴州',
  yongzhou: '永州',
  huaihua: '怀化',
  loudi: '娄底',
  xiangxi: '湘西',
  // 广东
  guangzhou: '广州',
  shenzhen: '深圳',
  zhuhai: '珠海',
  shantou: '汕头',
  foshan: '佛山',
  shaoguan: '韶关',
  zhanjiang: '湛江',
  zhaoqing: '肇庆',
  jiangmen: '江门',
  maoming: '茂名',
  huizhou: '惠州',
  meizhou: '梅州',
  shanwei: '汕尾',
  heyuan: '河源',
  yangjiang: '阳江',
  qingyuan: '清远',
  dongguan: '东莞',
  zhongshan: '中山',
  chaozhou: '潮州',
  jieyang: '揭阳',
  yunfu: '云浮',
  // 广西
  nanning: '南宁',
  liuzhou: '柳州',
  guilin: '桂林',
  wuzhou: '梧州',
  beihai: '北海',
  fangchenggang: '防城港',
  qinzhou: '钦州',
  guigang: '贵港',
  yulin: '玉林', // 默认玉林；陕西的榆林由 CITY_BY_REGION 覆盖
  baise: '百色',
  hezhou: '贺州',
  hechi: '河池',
  laibin: '来宾',
  chongzuo: '崇左',
  // 海南
  haikou: '海口',
  sanya: '三亚',
  sansha: '三沙',
  danzhou: '儋州',
  // 四川
  chengdu: '成都',
  zigong: '自贡',
  panzhihua: '攀枝花',
  luzhou: '泸州',
  deyang: '德阳',
  mianyang: '绵阳',
  guangyuan: '广元',
  suining: '遂宁',
  neijiang: '内江',
  leshan: '乐山',
  nanchong: '南充',
  meishan: '眉山',
  yibin: '宜宾',
  guangan: '广安',
  dazhou: '达州',
  yaan: '雅安',
  bazhong: '巴中',
  ziyang: '资阳',
  aba: '阿坝',
  ganzi: '甘孜',
  liangshan: '凉山',
  // 贵州
  guiyang: '贵阳',
  liupanshui: '六盘水',
  zunyi: '遵义',
  anshun: '安顺',
  bijie: '毕节',
  tongren: '铜仁',
  qianxinan: '黔西南',
  qiandongnan: '黔东南',
  qiannan: '黔南',
  // 云南
  kunming: '昆明',
  qujing: '曲靖',
  yuxi: '玉溪',
  baoshan: '保山',
  zhaotong: '昭通',
  lijiang: '丽江',
  puer: '普洱',
  lincang: '临沧',
  chuxiong: '楚雄',
  honghe: '红河',
  wenshan: '文山',
  xishuangbanna: '西双版纳',
  dali: '大理',
  dehong: '德宏',
  nujiang: '怒江',
  diqing: '迪庆',
  // 西藏
  lhasa: '拉萨',
  lasa: '拉萨',
  shigatse: '日喀则',
  xigaze: '日喀则',
  rikaze: '日喀则',
  qamdo: '昌都',
  changdu: '昌都',
  nyingchi: '林芝',
  linzhi: '林芝',
  shannan: '山南',
  nagqu: '那曲',
  naqu: '那曲',
  ngari: '阿里',
  // 陕西
  xian: '西安',
  tongchuan: '铜川',
  baoji: '宝鸡',
  xianyang: '咸阳',
  weinan: '渭南',
  yanan: '延安',
  hanzhong: '汉中',
  ankang: '安康',
  shangluo: '商洛',
  // 甘肃
  lanzhou: '兰州',
  jiayuguan: '嘉峪关',
  jinchang: '金昌',
  baiyin: '白银',
  tianshui: '天水',
  wuwei: '武威',
  zhangye: '张掖',
  pingliang: '平凉',
  jiuquan: '酒泉',
  qingyang: '庆阳',
  dingxi: '定西',
  longnan: '陇南',
  linxia: '临夏',
  gannan: '甘南',
  // 青海
  xining: '西宁',
  haidong: '海东',
  haibei: '海北',
  huangnan: '黄南',
  guoluo: '果洛',
  yushu: '玉树',
  haixi: '海西',
  // 宁夏
  yinchuan: '银川',
  shizuishan: '石嘴山',
  wuzhong: '吴忠',
  guyuan: '固原',
  zhongwei: '中卫',
  // 新疆
  urumqi: '乌鲁木齐',
  wulumuqi: '乌鲁木齐',
  karamay: '克拉玛依',
  turpan: '吐鲁番',
  tulufan: '吐鲁番',
  hami: '哈密',
  kumul: '哈密',
  changji: '昌吉',
  bortala: '博尔塔拉',
  bayingolin: '巴音郭楞',
  aksu: '阿克苏',
  kizilsu: '克孜勒苏',
  kashgar: '喀什',
  kashi: '喀什',
  hotan: '和田',
  hetian: '和田',
  ili: '伊犁',
  yili: '伊犁',
  tacheng: '塔城',
  altay: '阿勒泰',
  aletai: '阿勒泰',
  shihezi: '石河子',
  aral: '阿拉尔',
  tumxuk: '图木舒克',
  wujiaqu: '五家渠',
  beitun: '北屯',
  tiemenguan: '铁门关',
  kokdala: '可克达拉',
  kunyu: '昆玉',
  huyanghe: '胡杨河',
  xinxing: '新星',
  // 港澳台
  hongkong: '中国香港',
  macau: '中国澳门',
  macao: '中国澳门',
  taipei: '台北',
  kaohsiung: '高雄',
  taichung: '台中',
  tainan: '台南',
  hsinchu: '新竹',
  keelung: '基隆',
  taoyuan: '桃园'
}

/** 同名城市按省份消歧：键为「省份英文小写|城市归一化键」 */
const CITY_BY_REGION = {
  'anhui|suzhou': '宿州',
  'jiangsu|suzhou': '苏州',
  'zhejiang|taizhou': '台州',
  'jiangsu|taizhou': '泰州',
  'jiangxi|yichun': '宜春',
  'heilongjiang|yichun': '伊春',
  'fujian|fuzhou': '福州',
  'jiangxi|fuzhou': '抚州',
  'shaanxi|yulin': '榆林',
  'guangxi|yulin': '玉林',
  'qinghai|hainan': '海南州'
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

function normalizeRegion (raw) {
  return String(raw || '').trim()
    .replace(/\s+(Sheng|Shi|Zizhiqu)$/i, '')
    .replace(/\s+.*Autonomous Region$/i, '')
    .trim()
}

function resolveRegion (raw) {
  const cleaned = normalizeRegion(raw)
  if (!cleaned) return ''
  if (REGION_CN[cleaned]) return REGION_CN[cleaned]
  const hit = Object.keys(REGION_CN).find(k => cleaned.toLowerCase().startsWith(k.toLowerCase()))
  return hit ? REGION_CN[hit] : cleaned
}

function normalizeCityKey (raw) {
  return String(raw || '').trim().toLowerCase()
    .replace(/\s+(city|shi|prefecture|autonomous prefecture|league)$/i, '')
    .replace(/['\u2019.\-\s]/g, '')
}

function resolveCity (rawCity, rawRegion) {
  const key = normalizeCityKey(rawCity)
  if (!key) return ''
  const regionKey = normalizeRegion(rawRegion).toLowerCase().split(/\s+/)[0] || ''
  const regional = CITY_BY_REGION[regionKey + '|' + key]
  if (regional) return regional
  return CITY_CN[key] || ''
}

function formatLocation (data) {
  if (!data || !data.success) return ''
  const isCN = data.country_code === 'CN' || data.country === 'China'
  if (isCN) {
    const region = resolveRegion(data.region)
    const city = resolveCity(data.city, data.region)
    return ['中国', region, city && city !== region ? city : ''].filter(Boolean).join(' · ')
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

module.exports = { lookupLocation, isPrivateIp, normalizeIp, formatLocation, resolveCity }
