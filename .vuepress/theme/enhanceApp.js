/* eslint-disable no-proto */
import postMixin from '@theme/mixins/posts'
import localMixin from '@theme/mixins/locales'
import { interceptRouterError, fixRouterError404 } from '@theme/helpers/other'
import { setupCodeCopy } from '@theme/helpers/codeCopy'
import { setupCommandPalette } from '@theme/helpers/commandPalette'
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
    // R13 全局命令面板：Ctrl/Cmd+K 搜索文章与页面、执行动作
    setupCommandPalette(router)
  }
}
