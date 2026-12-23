<template>
  <div class="comments-wrapper giscus-wrapper" v-show="isShowComments">
    <section class="gc-card">
      <header class="gc-head">
        <div class="gc-title-row">
          <span class="gc-title-mark" aria-hidden="true"></span>
          <h3 class="gc-title">评论</h3>
          <span v-if="totalComments !== null" class="gc-count">
            {{ totalComments }} 条评论<template v-if="totalReplies"> · {{ totalReplies }} 条回复</template>
          </span>
          <div v-if="deviceLabel || locationLabel" class="gc-self" aria-label="当前访客信息">
            <span v-if="locationLabel" class="gc-self-tag" :title="'根据当前网络出口推断，仅你可见：' + locationLabel">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a4.5 4.5 0 0 0-4.5 4.5c0 3.1 3.6 7.3 4.1 7.9a.5.5 0 0 0 .8 0c.5-.6 4.1-4.8 4.1-7.9A4.5 4.5 0 0 0 8 1.5Zm0 6.25a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z"/></svg>
              {{ locationLabel }}
            </span>
            <span v-if="deviceLabel" class="gc-self-tag" :title="'根据当前浏览器识别，仅你可见：' + deviceLabel">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1.75 2.5h12.5c.41 0 .75.34.75.75v7.5c0 .41-.34.75-.75.75H9.5v1.25h2.25a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5H6.5V11.5H1.75a.75.75 0 0 1-.75-.75v-7.5c0-.41.34-.75.75-.75Zm.75 1.5v6h11v-6h-11Z"/></svg>
              {{ deviceLabel }}
            </span>
          </div>
        </div>
        <p class="gc-sub">使用 GitHub 账号登录后即可留言，评论保存在 GitHub Discussions，历史评论已迁移。</p>
      </header>

      <div class="gc-body">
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

      <footer v-if="!failed" class="gc-foot">
        <span>评论由 <a href="https://giscus.app" target="_blank" rel="noopener noreferrer">giscus</a> 驱动 · 数据存于
          <a :href="discussionUrl" target="_blank" rel="noopener noreferrer">GitHub Discussions</a></span>
        <span class="gc-foot-tip">登录 GitHub 后发言，支持 Markdown 与表情回应</span>
      </footer>
    </section>
  </div>
</template>

<script>
/**
 * 评论区：giscus（GitHub Discussions）+ 站点自定义主题。
 *
 * 为什么不继续用 Valine：LeanCloud 已公告 2027-01-12 停止服务并销毁数据，
 * 评论迁移到 GitHub Discussions 后，数据留在自己的仓库里，不再依赖第三方后端。
 * 为什么改用 Vercount 以外不再接云服务：WorkBuddy 云服务积分耗尽后读写都会失败，
 * giscus 与自定义主题都不消耗积分。
 *
 * 关键实现点：
 * - giscus 的 client.js 来自 giscus.app，VuePress 构建期不引入，只在浏览器端挂载后加载。
 * - 每次路由切换都要重新 init：SPA 不会刷新页面，iframe 需要按新 pathname 重建。
 * - 自定义主题是 .vuepress/public/giscus-theme-{light,dark}.css，按当前 origin 拼 URL：
 *   本地 dev 指向 127.0.0.1，线上指向站点域名；giscus 以 crossorigin=anonymous 加载，
 *   所以 dev 服务器需返回 Access-Control-Allow-Origin（见 config.js 的 devServer）。
 * - 主题同步：站点在明暗之间切换时，通过 postMessage 通知 giscus 换主题，
 *   不重建 iframe（重建会丢掉访客正在输入的内容）。
 * - data-emit-metadata="1" 会让 giscus 回传 discussion 计数，用于外层卡片的「N 条评论」。
 * - 外层「当前访客」胶囊只展示当前访客自己的归属地/设备，评论者的位置设备 giscus 不采集。
 * - 加载失败要给出可见提示，不能像以前那样静默卡在加载态。
 */
import { describeDevice, lookupLocation } from '@theme/helpers/visitorInfo'

const GISCUS_SRC = 'https://giscus.app/client.js'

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
      loadedOnce: false,
      totalComments: null,
      totalReplies: 0,
      deviceLabel: '',
      locationLabel: '',
      discussionUrl: 'https://github.com/PXdks/PXdks.github.io/discussions'
    }
  },
  mounted () {
    // 页脚传的 isShowComments=false 只是隐藏容器，不需要加载 giscus
    if (this.isShowComments) {
      this.mountGiscus()
      this.loadVisitorInfo()
    }
  },
  beforeDestroy () {
    this.teardown()
    this.visitorToken = (this.visitorToken || 0) + 1
  },
  watch: {
    '$route' (to, from) {
      if (to.path !== from.path && this.isShowComments) {
        this.remount()
      }
    },
    isShowComments (val) {
      if (val && !this.script) {
        this.mountGiscus()
        if (!this.deviceLabel && !this.locationLabel) this.loadVisitorInfo()
      }
    }
  },
  methods: {
    isDark () {
      return document.documentElement.classList.contains('dark') ||
        document.body.classList.contains('dark-mode') ||
        getComputedStyle(document.body).getPropertyValue('--reco-background-color').trim() === '#1b1b1b'
    },
    themeUrl (dark) {
      // 本地 dev 与线上都从当前 origin 取主题文件
      return `${window.location.origin}/giscus-theme-${dark ? 'dark' : 'light'}.css`
    },
    currentTheme () {
      return this.themeUrl(this.isDark())
    },
    async loadVisitorInfo () {
      const token = (this.visitorToken = (this.visitorToken || 0) + 1)
      this.deviceLabel = describeDevice()
      const location = await lookupLocation()
      if (token !== this.visitorToken) return
      this.locationLabel = location
    },
    mountGiscus () {
      const container = this.$refs.container
      if (!container) return
      container.innerHTML = ''
      this.failed = false
      this.loadedOnce = false
      this.totalComments = null
      this.totalReplies = 0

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
      // 回传 discussion 元数据（评论数/回复数/表情数），用于外层卡片标题与计数
      script.setAttribute('data-emit-metadata', '1')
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
        if (!giscus) return
        if (giscus.error) {
          // 会话过期等提示可能出现在评论区已正常渲染之后，此时不应当成加载失败
          if (!this.loadedOnce) {
            // 区分「没装 App」和「网络/其他错误」，前者需要站长去授权，提示要说清楚
            this.notInstalled = /not installed/i.test(String(giscus.error))
            this.failed = true
          }
          return
        }
        if (giscus.discussion) {
          const discussion = giscus.discussion
          if (typeof discussion.totalCommentCount === 'number') {
            this.totalComments = discussion.totalCommentCount
          }
          if (typeof discussion.totalReplyCount === 'number') {
            this.totalReplies = discussion.totalReplyCount
          }
          this.loadedOnce = true
        }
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
  margin-top 0

  .gc-card
    position relative
    padding 1.45rem 1.55rem 1.25rem
    border 1px solid var(--blog-border)
    border-radius 20px
    background var(--blog-surface)
    box-shadow var(--blog-shadow)
    overflow hidden
    transition border-color .25s ease, box-shadow .25s ease

    &::before
      content ''
      position absolute
      top 0
      left 0
      right 0
      height 2px
      background linear-gradient(90deg, transparent, var(--blog-accent-line) 18%, var(--blog-accent-line) 82%, transparent)
      pointer-events none

  .gc-head
    display flex
    flex-direction column
    gap .4rem
    margin-bottom 1.05rem

  .gc-title-row
    display flex
    align-items center
    flex-wrap wrap
    gap .55rem

  .gc-title-mark
    flex none
    width .55rem
    height .55rem
    border-radius 50%
    background linear-gradient(135deg, #2f9d70, #207f4c)
    box-shadow 0 0 0 4px var(--blog-accent-soft)

  .gc-title
    margin 0
    font-size 1.18rem
    font-weight 700
    line-height 1.4
    letter-spacing .01em
    color var(--text-color)

  .gc-count
    display inline-flex
    align-items center
    height 1.6rem
    padding 0 .65rem
    border 1px solid var(--blog-accent-mid)
    border-radius 999px
    background var(--blog-accent-soft)
    color #1f7a52
    font-size .74rem
    font-weight 600
    font-variant-numeric tabular-nums
    letter-spacing .01em
    white-space nowrap

  .gc-self
    display flex
    flex-wrap wrap
    gap .4rem
    margin-left auto

  .gc-self-tag
    display inline-flex
    align-items center
    gap .3rem
    height 1.65rem
    padding 0 .62rem
    border 1px solid var(--blog-border)
    border-radius 999px
    background var(--blog-glass)
    color var(--text-color)
    font-size .71rem
    font-weight 500
    line-height 1
    white-space nowrap
    opacity .82

    svg
      flex none
      width .82rem
      height .82rem
      opacity .7

  .gc-sub
    margin 0
    font-size .8rem
    line-height 1.6
    color var(--text-color)
    opacity .6

  .gc-body
    .giscus
      min-height 6rem

    .giscus-frame
      width 100%
      border none

    .giscus-fallback
      margin .75rem 0 0
      font-size .9rem
      line-height 1.7
      color var(--text-color)
      opacity .78

      a
        color $accentColor

  .gc-foot
    display flex
    flex-wrap wrap
    align-items center
    justify-content space-between
    gap .35rem .9rem
    margin-top 1rem
    padding-top .8rem
    border-top 1px dashed var(--blog-border)
    color var(--text-color)
    font-size .74rem
    line-height 1.6
    opacity .62

    a
      color inherit
      text-decoration none
      border-bottom 1px dotted currentColor
      transition color .18s ease, border-color .18s ease

      &:hover
        color $accentColor
        border-bottom-color $accentColor

  .gc-foot-tip
    font-size .72rem
    opacity .85

:root.dark
  .giscus-wrapper
    .gc-count
      color #7fd0bd
    .gc-sub
      opacity .68
    .gc-foot
      opacity .7

@media (max-width: 860px)
  .giscus-wrapper
    .gc-self
      margin-left 0
      width 100%
    .gc-foot
      flex-direction column
      align-items flex-start

@media (max-width: 600px)
  .giscus-wrapper
    .gc-card
      padding 1.15rem 1rem 1rem
      border-radius 16px
    .gc-title
      font-size 1.05rem
    .gc-self-tag
      font-size .68rem
      height 1.55rem
</style>
