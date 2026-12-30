/* eslint-disable no-proto */
import postMixin from '@theme/mixins/posts'
import localMixin from '@theme/mixins/locales'
import { interceptRouterError, fixRouterError404 } from '@theme/helpers/other'
import { setupCodeCopy } from '@theme/helpers/codeCopy'
import { setupCommandPalette } from '@theme/helpers/commandPalette'
import { setupReaderTools } from '@theme/helpers/readerTools'
import { setupSwiftUITheme } from '@theme/helpers/swiftuiTheme'
import { install } from 'vue-demi'
import CommunityComments from '@theme/components/CommunityComments.vue'
import AccessNumber from '@theme/components/AccessNumber.vue'

export default ({
  Vue,
  siteData,
  isServer,
  router
}) => {
  install(Vue)
  Vue.mixin(postMixin)
  Vue.mixin(localMixin)

  // 覆盖 @vuepress-reco/vuepress-plugin-comments 的全局组件：
  // Comments 原本是 Valine（依赖已停服的 LeanCloud），这里换成自建评论区
  // （服务端记录时间/归属地/设备，支持表情与回复；服务不可用时自动降级到 giscus）；
  // AccessNumber 原本读 LeanCloud Counter，改为读取 Vercount 公共计数器（失败时回退 /views.json）。
  Vue.component('Comments', CommunityComments)
  Vue.component('AccessNumber', AccessNumber)
  // if (!isServer) {
  //   addScriptToHead('//kit.fontawesome.com/51b01de608.js')
  //   registerCodeThemeCss(siteData.themeConfig.codeTheme)
  // }

  interceptRouterError(router)
  fixRouterError404(router)

  if (!isServer) {
    // 全局 Apple SwiftUI 风格覆盖层与一键切换控件（默认启用，可切回经典风格）
    setupSwiftUITheme()
    setupCodeCopy(router)
    // R13 全局命令面板：Ctrl/Cmd+K 搜索文章与页面、执行动作
    setupCommandPalette(router)
    // R14 阅读工具箱：字数统计、目录大纲、排版微调
    const readerTools = setupReaderTools()
    if (router && readerTools && readerTools.onRoute) {
      router.afterEach(() => readerTools.onRoute())
    }
  }
}
