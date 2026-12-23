<template>
  <div class="comments-wrapper giscus-wrapper" v-show="isShowComments">
    <div ref="container" class="giscus"></div>
    <p v-if="failed" class="giscus-fallback">
      <template v-if="notInstalled">
        评论功能还差最后一步：giscus 尚未授权访问本仓库。
        可先到
        <a :href="discussionUrl" target="_blank" rel="noopener noreferrer">GitHub Discussions</a>
        查看已迁移的历史评论。
      </template>
      <template v-else>
        评论加载失败，可直接到
        <a :href="discussionUrl" target="_blank" rel="noopener noreferrer">GitHub Discussions</a>
        参与讨论。
      </template>
    </p>
  </div>
</template>

<script>
/**
 * giscus 评论（GitHub Discussions）。
 *
 * 为什么不继续用 Valine：LeanCloud 已公告 2027-01-12 停止服务并销毁数据，
 * 评论迁移到 GitHub Discussions 后，数据留在自己的仓库里，不再依赖第三方后端。
 *
 * 关键实现点：
 * - giscus 的 client.js 来自 giscus.app，VuePress 构建期不引入，只在浏览器端挂载后加载。
 * - 每次路由切换都要重新 init：SPA 不会刷新页面，iframe 需要按新 pathname 重建。
 * - 主题同步：站点在明暗之间切换时，通过 postMessage 通知 giscus 换主题，
 *   不重建 iframe（重建会丢掉访客正在输入的内容）。
 * - 加载失败要给出可见提示，不能像以前那样静默卡在加载态。
 */
const GISCUS_SRC = 'https://giscus.app/client.js'
const THEME_LIGHT = 'light'
const THEME_DARK = 'transparent_dark'

export default {
  name: 'GiscusComments',
  props: {
    // 与原 Comments 组件保持一致：Page.vue / Footer.vue 都会传这个 prop
    isShowComments: {
      type: Boolean,
      default: true
    }
  },
  data () {
    return {
      failed: false,
      notInstalled: false,
      discussionUrl: 'https://github.com/PXdks/PXdks.github.io/discussions'
    }
  },
  mounted () {
    // 页脚传的 isShowComments=false 只是隐藏容器，不需要加载 giscus
    if (this.isShowComments) this.mountGiscus()
  },
  beforeDestroy () {
    this.teardown()
  },
  watch: {
    '$route' (to, from) {
      if (to.path !== from.path && this.isShowComments) {
        this.remount()
      }
    },
    isShowComments (val) {
      if (val && !this.script) this.mountGiscus()
    }
  },
  methods: {
    isDark () {
      return document.documentElement.classList.contains('dark') ||
        document.body.classList.contains('dark-mode') ||
        getComputedStyle(document.body).getPropertyValue('--reco-background-color').trim() === '#1b1b1b'
    },
    currentTheme () {
      return this.isDark() ? THEME_DARK : THEME_LIGHT
    },
    mountGiscus () {
      const container = this.$refs.container
      if (!container) return
      container.innerHTML = ''
      this.failed = false

      const script = document.createElement('script')
      script.src = GISCUS_SRC
      script.async = true
      script.crossOrigin = 'anonymous'
      script.setAttribute('data-repo', 'PXdks/PXdks.github.io')
      script.setAttribute('data-repo-id', 'R_kgDOGsV7Tg')
      script.setAttribute('data-category', 'Announcements')
      script.setAttribute('data-category-id', 'DIC_kwDOGsV7Ts4DOA5N')
      // pathname 映射 + strict 精确匹配：giscus 会按 SHA-1(pathname 去斜杠去扩展名)
      // 在 Discussion 正文里搜哈希，迁移时已按这个规则写好，勿删正文里的哈希注释。
      script.setAttribute('data-mapping', 'pathname')
      script.setAttribute('data-strict', '1')
      script.setAttribute('data-reactions-enabled', '1')
      script.setAttribute('data-emit-metadata', '0')
      script.setAttribute('data-input-position', 'top')
      script.setAttribute('data-theme', this.currentTheme())
      script.setAttribute('data-lang', 'zh-CN')
      script.setAttribute('data-loading', 'lazy')

      script.onerror = () => { this.failed = true }
      this.script = script
      container.appendChild(script)

      this.onMessage = (event) => {
        if (event.origin !== 'https://giscus.app') return
        const giscus = event.data && event.data.giscus
        if (!giscus || !giscus.error) return
        // 区分「没装 App」和「网络/其他错误」，前者需要站长去授权，提示要说清楚
        this.notInstalled = /not installed/i.test(String(giscus.error))
        this.failed = true
      }
      window.addEventListener('message', this.onMessage)

      this.themeObserver = new MutationObserver(() => this.syncTheme())
      this.themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'style']
      })
    },
    syncTheme () {
      const frame = this.$refs.container && this.$refs.container.querySelector('iframe.giscus-frame')
      if (!frame || !frame.contentWindow) return
      frame.contentWindow.postMessage(
        { giscus: { setConfig: { theme: this.currentTheme() } } },
        'https://giscus.app'
      )
    },
    remount () {
      this.teardown()
      this.mountGiscus()
    },
    teardown () {
      if (this.themeObserver) {
        this.themeObserver.disconnect()
        this.themeObserver = null
      }
      if (this.onMessage) {
        window.removeEventListener('message', this.onMessage)
        this.onMessage = null
      }
      if (this.script && this.script.parentNode) {
        this.script.parentNode.removeChild(this.script)
      }
      this.script = null
    }
  }
}
</script>

<style lang="stylus">
.giscus-wrapper
  margin-top 1.5rem
  .giscus
    min-height 6rem
  .giscus-frame
    width 100%
    border none
  .giscus-fallback
    margin-top .75rem
    font-size .9rem
    color var(--text-color)
    opacity .75
    a
      color $accentColor
</style>
