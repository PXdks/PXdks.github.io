/**
 * 评论加载修复
 *
 * 问题：Valine 1.4.16 把 LeanCloud SDK 地址硬编码成
 * `//cdn.jsdelivr.net/npm/leancloud-storage@3/dist/av-min.js`。
 * jsdelivr 在部分网络下会 `ERR_CONNECTION_RESET`，SDK 加载失败后
 * Valine 拿不到 window.AV，评论区永久卡在加载态（既不显示评论也提交不了）。
 * 现象是「评论都不见了，也不能评论」，但数据其实还在 LeanCloud 里。
 *
 * 修复思路：拦截页面上的 script 注入，把 jsdelivr 的 av-min.js 换成
 * 站点自带的 /vendor/av-min.js。自托管没有第三方 CDN 的可用性风险。
 *
 * 关键细节：Valine 初始化时会先 `deleteInWin('AV', 0)` 清掉 window.AV，
 * 然后才调 sdkLoader。所以不能在页面加载时预置 window.AV（会被删掉），
 * 只能让真实 SDK 脚本按它的节奏加载。拦截 createElement 注入是唯一可靠的切入点。
 */

const SDK_MATCH = /cdn\.jsdelivr\.net\/npm\/leancloud-storage@[^/]+\/dist\/av-min\.js/i
const LOCAL_SDK = '/vendor/av-min.js'

let patched = false

/**
 * 兜底 CDN 顺序：本地优先，失败再走可用性更高的镜像
 */
const FALLBACKS = [
  LOCAL_SDK,
  'https://unpkg.com/leancloud-storage@3/dist/av-min.js',
  'https://fastly.jsdelivr.net/npm/leancloud-storage@3/dist/av-min.js'
]

export function setupCommentFix () {
  if (patched || typeof document === 'undefined') return
  patched = true

  const originalCreate = Document.prototype.createElement

  Document.prototype.createElement = function (tagName, options) {
    const el = originalCreate.call(this, tagName, options)

    // 只处理 script 标签，且尚未插入 DOM（Valine 用 dynamicLoadSource 走这条路）
    if (String(tagName).toLowerCase() !== 'script') return el

    const setSrc = (value) => {
      if (typeof value !== 'string' || !SDK_MATCH.test(value)) return
      const idx = FALLBACKS.indexOf(LOCAL_SDK)
      el.__sdkFallbacks = FALLBACKS.slice(idx)
      el.__sdkTry = 0
      el.setAttribute('data-sdk-original', value)
      el.src = el.__sdkFallbacks[0]
      attachFallback(el)
    }

    // 拦截 src 属性赋值（Valine 走的是 el.src = url）
    const proto = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src')
    if (proto && proto.set && proto.get) {
      Object.defineProperty(el, 'src', {
        configurable: true,
        enumerable: true,
        get () {
          return proto.get.call(this)
        },
        set (value) {
          if (typeof value === 'string' && SDK_MATCH.test(value)) {
            setSrc(value)
            return
          }
          proto.set.call(this, value)
        }
      })
    }

    return el
  }

  function attachFallback (el) {
    el.addEventListener('error', () => {
      const list = el.__sdkFallbacks || []
      const next = el.__sdkTry + 1
      if (next >= list.length) return
      el.__sdkTry = next
      el.src = list[next]
    })
  }
}
