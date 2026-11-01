<template>
  <div class="reading-experience" role="region" aria-label="阅读进度与快捷操作">
    <div class="reading-overview">
      <div class="reading-mascot" aria-hidden="true">
        <svg viewBox="0 0 48 48" focusable="false">
          <path d="M24 5c8 5 12 14 11 26l-11 8-11-8C12 19 16 10 24 5Z" fill="#fff2cf" stroke="#6f647f" stroke-width="2" stroke-linejoin="round" />
          <path d="M13 24 6 30l8 2m21-8 7 6-8 2" fill="#89c8be" stroke="#527f7d" stroke-width="2" stroke-linejoin="round" />
          <circle cx="20" cy="22" r="1.7" fill="#514b58" />
          <circle cx="28" cy="22" r="1.7" fill="#514b58" />
          <path d="M21 27q3 3 6 0" fill="none" stroke="#cb8176" stroke-width="1.8" stroke-linecap="round" />
          <path d="m19 39-2 5 7-3 7 3-2-5" fill="#f3aa83" stroke="#9c705e" stroke-width="1.5" stroke-linejoin="round" />
          <path d="m38 10 1.5 3.5L43 15l-3.5 1.5L38 20l-1.5-3.5L33 15l3.5-1.5Z" fill="#e9bd54" />
        </svg>
      </div>
      <div class="reading-detail">
        <div class="reading-topline">
          <span class="reading-eyebrow">READING JOURNEY</span>
          <strong>{{ progress }}%</strong>
        </div>
        <div class="reading-track" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100" aria-label="文章阅读进度">
          <span :style="{ width: progress + '%' }"></span>
        </div>
        <span class="reading-estimate">大约 {{ minutes }} 分钟 · 慢慢读，收获一点灵感</span>
      </div>
    </div>
    <div class="reading-actions" role="group" aria-label="文章工具">
      <button class="reading-tool-button reading-copy" type="button" @click="copyLink">
        <span aria-hidden="true">{{ copied ? '✓' : '↗' }}</span>{{ copied ? '链接已复制' : '分享文章' }}
      </button>
      <button
        class="reading-tool-button reading-bookmark"
        type="button"
        :aria-pressed="isSaved ? 'true' : 'false'"
        :aria-label="isSaved ? '取消收藏这篇文章' : '收藏这篇文章'"
        :title="isSaved ? '已收藏，点击取消' : '收藏文章'"
        @click="toggleBookmark"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
        </svg>
        {{ isSaved ? '已收藏' : '收藏' }}
      </button>
      <div class="reader-font-tools" role="group" aria-label="调整正文字号">
        <span class="reader-font-label">字号</span>
        <button type="button" aria-label="缩小正文字号" title="缩小字号" @click="adjustFontSize(-1)">A−</button>
        <span class="reader-font-value" aria-live="polite">{{ fontSize }}px</span>
        <button type="button" aria-label="放大正文字号" title="放大字号" @click="adjustFontSize(1)">A+</button>
      </div>
      <button
        v-if="hasToc"
        class="reading-tool-button reading-toc-toggle"
        type="button"
        :aria-expanded="tocOpen ? 'true' : 'false'"
        title="展开文章目录"
        @click="toggleToc"
      >
        <span aria-hidden="true">≡</span>目录
      </button>
      <button
        class="reading-tool-button reading-focus-button"
        type="button"
        :aria-pressed="focusMode ? 'true' : 'false'"
        :title="focusMode ? '退出专注阅读' : '开启专注阅读'"
        @click="toggleFocusMode"
      >
        <span aria-hidden="true">{{ focusMode ? '◉' : '☾' }}</span>{{ focusMode ? '退出专注' : '专注阅读' }}
      </button>
      <button class="reading-tool-button reading-top" type="button" aria-label="回到文章顶部" title="回到顶部" @click="scrollToTop">↑</button>
    </div>
    <transition name="toc-fade">
      <nav v-if="tocOpen" class="reading-toc-panel" aria-label="本文目录">
        <p class="reading-toc-title">本文目录</p>
        <ul class="reading-toc-list">
          <li
            v-for="item in toc"
            :key="item.slug"
            :class="['toc-level-' + item.level, { active: activeSlug === item.slug }]"
          >
            <a :href="'#' + item.slug" @click.prevent="jumpTo(item.slug)">{{ item.title }}</a>
          </li>
        </ul>
      </nav>
    </transition>
  </div>
</template>

<script>
import { defineComponent } from 'vue-demi'

export default defineComponent({
  name: 'ReadingExperience',
  data () {
    return { progress: 0, minutes: 1, fontSize: 16, copied: false, isSaved: false, focusMode: false, copyTimer: null, toc: [], tocOpen: false, activeSlug: '' }
  },
  computed: {
    hasToc () {
      return this.toc.length > 0
    }
  },
  mounted () {
    this.mountViewportProgress()
    this.mountReadingDock()
    document.body.classList.add('reading-experience-active')
    this.restoreFontSize()
    this.syncBookmarkState()
    this.measureArticle()
    this.updateProgress()
    this.buildToc()
    window.addEventListener('scroll', this.updateProgress, { passive: true })
    window.addEventListener('resize', this.handleResize, { passive: true })
    this.$nextTick(() => {
      window.requestAnimationFrame(() => {
        this.measureArticle()
        this.updateProgress()
      })
    })
  },
  beforeDestroy () {
    window.removeEventListener('scroll', this.updateProgress)
    window.removeEventListener('resize', this.handleResize)
    if (this.viewportProgress && this.viewportProgress.parentNode) {
      this.viewportProgress.parentNode.removeChild(this.viewportProgress)
    }
    if (this.readingDock && this.readingDock.parentNode) {
      this.readingDock.parentNode.removeChild(this.readingDock)
    }
    document.body.classList.remove('reading-experience-active')
    document.body.classList.remove('reading-focus-mode')
    if (this.copyTimer) window.clearTimeout(this.copyTimer)
  },
  watch: {
    $route () {
      this.tocOpen = false
      this.$nextTick(() => {
        this.applyFontSize()
        this.syncBookmarkState()
        this.measureArticle()
        this.updateProgress()
        this.buildToc()
      })
    }
  },
  methods: {
    readSavedPosts () {
      try {
        const saved = JSON.parse(window.localStorage.getItem('farewell:saved-posts') || '[]')
        return Array.isArray(saved) ? saved : []
      } catch (error) {
        return []
      }
    },
    syncBookmarkState () {
      this.isSaved = this.readSavedPosts().includes(this.$route.path)
    },
    toggleBookmark () {
      const path = this.$route.path
      const savedPosts = this.readSavedPosts()
      const saved = savedPosts.includes(path)
      const next = saved
        ? savedPosts.filter(savedPath => savedPath !== path)
        : [...savedPosts, path]
      try {
        window.localStorage.setItem('farewell:saved-posts', JSON.stringify(next))
        this.isSaved = !saved
      } catch (error) {
        this.isSaved = saved
      }
    },
    mountViewportProgress () {
      // Keep this outside VuePress' animated article wrapper: transformed
      // ancestors can otherwise turn position:fixed into a scrolling element.
      const bar = document.createElement('div')
      bar.className = 'reading-viewport-progress'
      bar.setAttribute('aria-hidden', 'true')
      bar.innerHTML = '<span></span>'
      document.body.appendChild(bar)
      this.viewportProgress = bar
      this.viewportProgressFill = bar.firstElementChild
    },
    mountReadingDock () {
      const dock = document.createElement('aside')
      dock.className = 'reading-floating-dock'
      dock.setAttribute('aria-label', '滚动阅读控制')
      dock.innerHTML = [
        '<span class="reading-dock-mascot" aria-hidden="true">📚</span>',
        '<div class="reading-dock-content">',
        '<div class="reading-dock-label"><span>阅读进度</span><strong>0%</strong></div>',
        '<div class="reading-dock-track" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100" aria-label="文章阅读进度"><span></span></div>',
        '</div>',
        '<button class="reading-dock-focus" type="button" aria-label="开启专注阅读" title="开启专注阅读">☾</button>',
        '<button class="reading-dock-top" type="button" aria-label="回到文章顶部" title="回到顶部">↑</button>'
      ].join('')
      document.body.appendChild(dock)
      this.readingDock = dock
      this.readingDockLabel = dock.querySelector('.reading-dock-label strong')
      this.readingDockTrack = dock.querySelector('.reading-dock-track')
      this.readingDockFill = dock.querySelector('.reading-dock-track span')
      this.readingDockFocus = dock.querySelector('.reading-dock-focus')
      dock.querySelector('.reading-dock-top').addEventListener('click', this.scrollToTop)
      this.readingDockFocus.addEventListener('click', this.toggleFocusMode)
    },
    getArticle () {
      return document.querySelector('.theme-reco-content')
    },
    restoreFontSize () {
      try {
        const stored = Number(window.localStorage.getItem('farewell:reader-font-size'))
        if (stored >= 14 && stored <= 22) this.fontSize = stored
      } catch (error) {
        // Use the default size when browser storage is unavailable.
      }
      this.applyFontSize()
    },
    applyFontSize () {
      const article = this.getArticle()
      const content = article && (
        article.classList.contains('content__default')
          ? article
          : article.querySelector('.content__default') || article
      )
      if (content) content.style.fontSize = `${this.fontSize}px`
    },
    adjustFontSize (direction) {
      this.fontSize = Math.max(14, Math.min(22, this.fontSize + direction))
      this.applyFontSize()
      try {
        window.localStorage.setItem('farewell:reader-font-size', String(this.fontSize))
      } catch (error) {
        // The current page still uses the selected size without storage.
      }
    },
    measureArticle () {
      const article = this.getArticle()
      if (!article) return
      const text = article.innerText || article.textContent || ''
      const chineseCharacters = (text.match(/[\u3400-\u9fff]/g) || []).length
      const englishWords = (text.match(/[a-z\d]+(?:['’-][a-z\d]+)*/gi) || []).length
      this.minutes = Math.max(1, Math.ceil(chineseCharacters / 420 + englishWords / 220))
    },
    updateProgress () {
      const article = this.getArticle()
      if (!article) return
      const top = article.getBoundingClientRect().top + window.pageYOffset
      const distance = Math.max(article.scrollHeight - window.innerHeight, 1)
      const scrolled = window.pageYOffset - top
      this.progress = Math.max(0, Math.min(100, Math.round((scrolled / distance) * 100)))
      if (this.viewportProgressFill) {
        this.viewportProgressFill.style.width = `${this.progress}%`
      }
      if (this.readingDock) {
        this.readingDock.classList.toggle('is-visible', window.pageYOffset > 150)
        this.readingDockLabel.textContent = `${this.progress}%`
        this.readingDockTrack.setAttribute('aria-valuenow', String(this.progress))
        this.readingDockFill.style.width = `${this.progress}%`
        this.syncFocusModeControls()
      }
      this.updateActiveToc()
    },
    buildToc () {
      const article = this.getArticle()
      if (!article) {
        this.toc = []
        return
      }
      const nodes = article.querySelectorAll('h2, h3, h4, h5, h6')
      this.toc = Array.from(nodes)
        .filter((node) => node.id)
        .map((node) => ({
          level: Number(node.tagName.slice(1)),
          slug: node.id,
          title: (node.textContent || '').replace(/^#\s*/, '').trim()
        }))
        .filter((item) => item.title)
      this.updateActiveToc()
    },
    updateActiveToc () {
      if (!this.toc.length) return
      const line = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--blog-nav-height'), 10) || 72) + 32
      let current = this.toc[0].slug
      for (const item of this.toc) {
        const node = document.getElementById(item.slug)
        if (node && node.getBoundingClientRect().top <= line) {
          current = item.slug
        }
      }
      this.activeSlug = current
    },
    toggleToc () {
      if (!this.toc.length) this.buildToc()
      this.tocOpen = !this.tocOpen
    },
    jumpTo (slug) {
      const node = document.getElementById(slug)
      this.tocOpen = false
      if (!node) return
      const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--blog-nav-height'), 10) || 72
      const top = node.getBoundingClientRect().top + window.pageYOffset - navHeight - 24
      window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' })
      this.activeSlug = slug
    },
    handleResize () {
      this.measureArticle()
      this.updateProgress()
    },
    toggleFocusMode () {
      this.focusMode = !this.focusMode
      document.body.classList.toggle('reading-focus-mode', this.focusMode)
      this.syncFocusModeControls()
    },
    syncFocusModeControls () {
      if (!this.readingDockFocus) return
      this.readingDockFocus.textContent = this.focusMode ? '◉' : '☾'
      this.readingDockFocus.setAttribute('aria-label', this.focusMode ? '退出专注阅读' : '开启专注阅读')
      this.readingDockFocus.setAttribute('title', this.focusMode ? '退出专注阅读' : '开启专注阅读')
    },
    async copyLink () {
      const url = window.location.href
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url)
        } else {
          const input = document.createElement('textarea')
          input.value = url
          input.setAttribute('readonly', '')
          input.style.position = 'fixed'
          input.style.opacity = '0'
          document.body.appendChild(input)
          input.select()
          document.execCommand('copy')
          document.body.removeChild(input)
        }
        this.copied = true
        if (this.copyTimer) window.clearTimeout(this.copyTimer)
        this.copyTimer = window.setTimeout(() => { this.copied = false }, 1800)
      } catch (error) {
        this.copied = false
      }
    },
    scrollToTop () {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
    }
  }
})
</script>

<style lang="stylus">
.reading-experience
  position relative
  display flex
  flex-direction column
  align-items stretch
  gap .65rem
  width 410px
  max-width 100%
  min-width 0
  box-sizing border-box
  padding .8rem .9rem
  overflow hidden
  border 1px solid rgba(86, 152, 195, .18)
  border-radius 18px
  background linear-gradient(135deg, rgba(255, 255, 255, .86), rgba(240, 250, 247, .8))
  box-shadow 0 10px 28px rgba(36, 70, 89, .08)
  color var(--text-color)
  .reading-overview
    display flex
    align-items center
    gap .8rem
    min-width 0
  .reading-mascot
    display grid
    flex 0 0 42px
    width 42px
    height 42px
    place-items center
    border-radius 14px
    background linear-gradient(145deg, #fce8cd, #d9f1ec)
    svg
      width 37px
      height 37px
      overflow visible
      animation reading-rocket 3s ease-in-out infinite
  .reading-detail
    flex 1
    min-width 0
  .reading-topline
    display flex
    align-items center
    justify-content space-between
    margin-bottom .35rem
    strong
      color #29866d
      font-size .8rem
      font-variant-numeric tabular-nums
  .reading-eyebrow
    color var(--text-color-sub)
    font-size .58rem
    font-weight 750
    letter-spacing .12em
  .reading-track
    height 6px
    overflow hidden
    border-radius 999px
    background rgba(92, 130, 142, .13)
    span
      display block
      height 100%
      border-radius inherit
      background linear-gradient(90deg, #79c8b5, #83b7ed, #c7a2eb)
      box-shadow 0 0 12px rgba(112, 194, 181, .4)
      transition width .3s ease
  .reading-estimate
    display block
    margin-top .35rem
    overflow hidden
    color var(--text-color-sub)
    font-size .67rem
    text-overflow ellipsis
    white-space nowrap
  .reading-tool-button
    display inline-flex
    align-items center
    justify-content center
    min-height 34px
    border 1px solid rgba(86, 152, 195, .2)
    border-radius 11px
    background rgba(255, 255, 255, .8)
    color #3b7e8b
    cursor pointer
    font inherit
    font-size .73rem
    font-weight 650
    transition transform .18s ease, background .18s ease, border-color .18s ease
    &:hover
      transform translateY(-2px)
      border-color rgba(86, 152, 195, .5)
      background #fff
    &:focus-visible
      outline 2px solid #4fa98f
      outline-offset 2px
  .reading-copy
    gap .35rem
    padding 0 .65rem
    white-space nowrap
  .reading-bookmark
    gap .3rem
    padding 0 .55rem
    white-space nowrap
    svg
      width 14px
      height 14px
      fill none
      stroke currentColor
      stroke-width 1.7
      stroke-linejoin round
    &[aria-pressed="true"]
      border-color rgba(218, 173, 80, .38)
      background rgba(250, 226, 161, .22)
      color #b28732
      svg
        fill rgba(236, 194, 91, .28)
  .reading-focus-button
    gap .3rem
    padding 0 .55rem
    white-space nowrap
    &[aria-pressed="true"]
      border-color rgba(83, 160, 140, .48)
      background rgba(119, 200, 181, .13)
      color #287b69
  .reading-top
    width 34px
    padding 0
    font-size 1.1rem
  .reading-actions
    display flex
    align-items center
    justify-content flex-end
    flex-wrap wrap
    gap .35rem
  .reader-font-tools
    display inline-flex
    align-items center
    gap .12rem
    min-height 34px
    padding 0 .25rem
    border: 1px solid rgba(86, 152, 195, .18)
    border-radius 11px
    background rgba(255, 255, 255, .72)
    .reader-font-label
      padding 0 .2rem
      color #577079
      font-size .66rem
      font-weight 700
    .reader-font-value
      min-width 27px
      color #29866d
      font-size .68rem
      font-variant-numeric tabular-nums
      font-weight 700
      text-align center
    button
      min-width 29px
      height 28px
      padding 0 .2rem
      border 0
      border-radius 8px
      background transparent
      color #3b7e8b
      cursor pointer
      font inherit
      font-size .72rem
      font-weight 750
      transition background .18s ease, transform .18s ease
      &:hover
        transform translateY(-1px)
        background rgba(86, 152, 195, .1)
    span
      min-width 26px
      color var(--text-color-sub)
      font-size .62rem
      font-variant-numeric tabular-nums
      text-align center

.reading-viewport-progress
  position fixed
  top 0
  left 0
  z-index 2147483000
  width 100vw
  height 4px
  background rgba(90, 129, 148, .14)
  pointer-events none
  span
    display block
    height 100%
    background linear-gradient(90deg, #75d0b4, #85baf2 55%, #d2a3ed)
    box-shadow 0 1px 9px rgba(99, 193, 177, .72)
    transition width .14s linear

body.reading-experience-active #live2d-widget
  display none !important

.reading-floating-dock
  position fixed
  right 1.4rem
  bottom 1.4rem
  z-index 2147482999
  display flex
  align-items center
  gap .7rem
  width 290px
  box-sizing border-box
  padding .72rem .8rem
  border 1px solid rgba(255, 255, 255, .74)
  border-radius 18px
  background rgba(255, 255, 255, .92)
  box-shadow 0 12px 34px rgba(32, 64, 81, .18)
  color #314855
  opacity 0
  pointer-events none
  transform translateY(12px) scale(.97)
  backdrop-filter blur(16px)
  transition opacity .22s ease, transform .22s ease
  &.is-visible
    opacity 1
    pointer-events auto
    transform translateY(0) scale(1)
  .reading-dock-mascot
    display grid
    flex 0 0 40px
    width 40px
    height 40px
    place-items center
    border-radius 14px
    background linear-gradient(145deg, #fce8cd, #d9f1ec)
    font-size 1.35rem
    animation reading-rocket 3s ease-in-out infinite
  .reading-dock-content
    flex 1
    min-width 0
  .reading-dock-label
    display flex
    align-items center
    justify-content space-between
    margin-bottom .35rem
    color #577079
    font-size .73rem
    font-weight 650
    strong
      color #29866d
      font-size .78rem
      font-variant-numeric tabular-nums
  .reading-dock-track
    height 7px
    overflow hidden
    border-radius 999px
    background rgba(92, 130, 142, .14)
    span
      display block
      width 0
      height 100%
      border-radius inherit
      background linear-gradient(90deg, #79c8b5, #83b7ed, #c7a2eb)
      box-shadow 0 0 10px rgba(112, 194, 181, .45)
      transition width .16s linear
  .reading-dock-top
    display grid
    flex 0 0 34px
    width 34px
    height 34px
    padding 0
    place-items center
    border 1px solid rgba(86, 152, 195, .2)
    border-radius 11px
    background rgba(255, 255, 255, .9)
    color #3b7e8b
    cursor pointer
    font inherit
    font-size 1.1rem
    transition transform .18s ease, background .18s ease
    &:hover
      transform translateY(-2px)
      background #fff
  .reading-dock-focus
    display grid
    flex 0 0 34px
    width 34px
    height 34px
    padding 0
    place-items center
    border 1px solid rgba(86, 152, 195, .2)
    border-radius 11px
    background rgba(255, 255, 255, .9)
    color #3b7e8b
    cursor pointer
    font inherit
    font-size .9rem
    transition transform .18s ease, background .18s ease
    &:hover
      transform translateY(-2px)
      background #fff

@keyframes reading-rocket
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-3px) rotate(3deg); }

@media (max-width: 760px)
  .reading-experience
    width 100%
    min-width 0
    gap .55rem
    padding .65rem
    border-radius 14px
    .reading-overview
      gap .55rem
    .reading-mascot
      flex-basis 34px
      width 34px
      height 34px
      border-radius 11px
      svg
        width 31px
        height 31px
    .reading-estimate
      font-size .62rem
    .reading-tool-button
      min-height 32px
      font-size .68rem
    .reading-copy
      padding 0 .45rem
    .reading-actions
      justify-content:flex-start
      gap .3rem
    .reading-focus-button
      padding 0 .42rem
  .reading-floating-dock
    right .8rem
    bottom .8rem
    width calc(100vw - 1.6rem)
    max-width 290px
    padding .62rem .7rem
    border-radius 15px
    .reading-dock-mascot
      flex-basis 34px
      width 34px
      height 34px
      border-radius 12px

@media (prefers-reduced-motion: reduce)
  .reading-experience .reading-mascot svg
    animation none
  .reading-floating-dock .reading-dock-mascot
    animation none
</style>
