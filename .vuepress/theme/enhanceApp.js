/* eslint-disable no-proto */
import postMixin from '@theme/mixins/posts'
import localMixin from '@theme/mixins/locales'
import { interceptRouterError, fixRouterError404 } from '@theme/helpers/other'
import { setupCodeCopy } from '@theme/helpers/codeCopy'
import { setupCommandPalette } from '@theme/helpers/commandPalette'
import { setupCommentFix } from '@theme/helpers/commentFix'
import { setupReaderTools } from '@theme/helpers/readerTools'
import { install } from 'vue-demi'

export default ({
  Vue,
  siteData,
  isServer,
  router
}) => {
  install(Vue)
  Vue.mixin(postMixin)
  Vue.mixin(localMixin)
  // if (!isServer) {
  //   addScriptToHead('//kit.fontawesome.com/51b01de608.js')
  //   registerCodeThemeCss(siteData.themeConfig.codeTheme)
  // }

  interceptRouterError(router)
  fixRouterError404(router)

  if (!isServer) {
    setupCodeCopy(router)
    // 评论修复：Valine 硬编码的 jsdelivr CDN 不可达时改走本地 SDK
    setupCommentFix()
    // R13 全局命令面板：Ctrl/Cmd+K 搜索文章与页面、执行动作
    setupCommandPalette(router)
    // R14 阅读工具箱：字数统计、目录大纲、排版微调
    const readerTools = setupReaderTools()
    if (router && readerTools && readerTools.onRoute) {
      router.afterEach(() => readerTools.onRoute())
    }
  }
}
