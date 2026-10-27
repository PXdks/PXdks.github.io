<template>
  <div
    class="abstract-item"
    @click="$router.push(item.path)">
    <reco-icon v-if="item.frontmatter.sticky" icon="reco-sticky" />
    <div class="title">
      <reco-icon v-if="item.frontmatter.keys" icon="reco-lock" />
      <router-link :to="item.path">{{item.title}}</router-link>
    </div>
    <button
      class="save-post"
      type="button"
      :aria-pressed="isSaved ? 'true' : 'false'"
      :aria-label="isSaved ? '取消收藏这篇文章' : '收藏这篇文章'"
      :title="isSaved ? '已收藏，点击取消' : '收藏文章'"
      @click.stop="toggleSaved"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
      </svg>
      <span>{{ isSaved ? '已收藏' : '收藏' }}</span>
    </button>
    <div class="post-doodle" :class="'post-doodle-' + doodleTone" aria-hidden="true">
      <span class="doodle-orbit doodle-orbit-one"></span>
      <span class="doodle-orbit doodle-orbit-two"></span>
      <span class="doodle-emoji">{{ doodleEmoji }}</span>
      <span class="doodle-sparkle">✦</span>
    </div>
    <div v-if="excerptHtml" class="abstract" v-html="excerptHtml"></div>
    <PageInfo
      :pageInfo="item"
      :currentTag="currentTag">
    </PageInfo>
  </div>
</template>

<script>
import { defineComponent } from 'vue-demi'
import { RecoIcon } from '@vuepress-reco/core/lib/components'
import PageInfo from './PageInfo'
export default defineComponent({
  components: { PageInfo, RecoIcon },
  props: ['item', 'currentPage', 'currentTag'],
  data () {
    return { isSaved: false }
  },
  computed: {
    excerptHtml () {
      // Excerpts may include a full-width Markdown image. Several older posts
      // refer to local paths that are unavailable on the list page, leaving a
      // tall, empty image frame. Keep the text and remove media placeholders.
      return (this.item.excerpt || '')
        .replace(/<img\b[^>]*>/gi, '')
        .replace(/<p(?:\s[^>]*)?>\s*(?:&nbsp;|<br\s*\/?>|\s)*<\/p>/gi, '')
        .replace(/\s(?:width|height)="\d+"/gi, '')
        .trim()
    },
    doodleEmoji () {
      const categories = this.item.frontmatter.categories || []
      const labels = (Array.isArray(categories) ? categories : [categories]).join(' ').toLowerCase()
      const title = (this.item.title || '').toLowerCase()
      if (/front|vue|前端/.test(labels + title)) return '🪴'
      if (/back|spring|后端/.test(labels + title)) return '🛠️'
      if (/tool|工具/.test(labels + title)) return '🧰'
      if (/essay|thought|随笔|生活/.test(labels + title)) return '☕'
      if (/standard|规范/.test(labels + title)) return '📐'
      if (/data|算法|结构/.test(labels + title)) return '🧩'
      return '📖'
    },
    doodleTone () {
      const categories = this.item.frontmatter.categories || []
      const source = `${Array.isArray(categories) ? categories.join(' ') : categories} ${this.item.title || ''}`
      let hash = 0
      for (let index = 0; index < source.length; index += 1) {
        hash = (hash * 31 + source.charCodeAt(index)) >>> 0
      }
      return hash % 4
    }
  },
  mounted () {
    this.syncSavedState()
  },
  methods: {
    readSavedPosts () {
      try {
        const stored = window.localStorage.getItem('farewell:saved-posts')
        return stored ? JSON.parse(stored) : []
      } catch (error) {
        return []
      }
    },
    syncSavedState () {
      this.isSaved = this.readSavedPosts().includes(this.item.path)
    },
    toggleSaved () {
      const savedPosts = this.readSavedPosts()
      const saved = savedPosts.includes(this.item.path)
      const nextSavedPosts = saved
        ? savedPosts.filter(path => path !== this.item.path)
        : [...savedPosts, this.item.path]
      try {
        window.localStorage.setItem('farewell:saved-posts', JSON.stringify(nextSavedPosts))
        this.isSaved = !saved
        this.$emit('favorite-change', { path: this.item.path, saved: this.isSaved })
      } catch (error) {
        this.isSaved = false
      }
    }
  }
})
</script>

<style lang="stylus" scoped>
.abstract-item
  position relative
  margin: 0 auto 20px;
  padding: 16px 20px;
  width 100%
  overflow: hidden;
  border-radius: $borderRadius
  box-shadow: var(--box-shadow);
  box-sizing: border-box;
  transition all .3s
  background-color var(--background-color)
  cursor: pointer;
  > * {
    pointer-events: auto;
  }
  .reco-sticky
    position absolute
    top 0
    left 0
    display inline-block
    color $accentColor
    font-size 2.4rem
  &:hover
    box-shadow: var(--box-shadow-hover)
  .title
    position: relative;
    display: block;
    box-sizing: border-box;
    padding-right: 2.5rem;
    font-size: 1.18rem;
    line-height: 46px;
    a
      color: var(--text-color);
    .reco-lock
      font-size 1.28rem
      color $accentColor
    &:after
      content: "";
      position: absolute;
      width: 100%;
      height: 2px;
      bottom: 0;
      left: 0;
      background-color: $accentColor;
      visibility: hidden;
      -webkit-transform: scaleX(0);
      transform: scaleX(0);
      transition: .3s ease-in-out;
    &:hover a
      color $accentColor
    &:hover:after
      visibility visible
      -webkit-transform: scaleX(1);
      transform: scaleX(1);
  .post-doodle
    position relative
    float right
    display grid
    width 58px
    height 58px
    margin .45rem .15rem .15rem .75rem
    place-items center
    overflow visible
    border 1px solid rgba(86, 152, 195, .14)
    border-radius 18px
    background linear-gradient(145deg, rgba(220, 242, 234, .8), rgba(234, 240, 252, .92))
    transition transform .25s ease, box-shadow .25s ease
    .doodle-emoji
      position relative
      z-index 1
      font-size 1.72rem
      filter drop-shadow(0 4px 5px rgba(37, 69, 79, .15))
      transition transform .25s ease
    .doodle-orbit
      position absolute
      border 1px solid rgba(87, 158, 145, .22)
      border-radius 50%
    .doodle-orbit-one
      inset 6px 8px
      transform rotate(35deg)
    .doodle-orbit-two
      inset 10px 4px
      transform rotate(-35deg)
    .doodle-sparkle
      position absolute
      top 1px
      right 4px
      color #e4b64f
      font-size .8rem
      animation doodle-twinkle 2.6s ease-in-out infinite
    &.post-doodle-1
      background linear-gradient(145deg, rgba(255, 232, 217, .88), rgba(250, 241, 214, .92))
      .doodle-orbit
        border-color rgba(220, 144, 109, .24)
    &.post-doodle-2
      background linear-gradient(145deg, rgba(228, 224, 249, .88), rgba(250, 231, 245, .92))
      .doodle-orbit
        border-color rgba(156, 128, 204, .24)
    &.post-doodle-3
      background linear-gradient(145deg, rgba(219, 237, 252, .9), rgba(226, 247, 236, .92))
      .doodle-orbit
        border-color rgba(101, 155, 197, .24)
  &:hover .post-doodle
    transform rotate(5deg) translateY(-2px)
    box-shadow 0 8px 20px rgba(55, 106, 118, .12)
    .doodle-emoji
      transform scale(1.12) rotate(-5deg)
  .abstract
    max-height 6.2rem
    overflow hidden
    line-height 1.8
    p:last-child
      margin-bottom 0
  .save-post
    position absolute
    top 1rem
    right 1.15rem
    z-index 1
    display inline-flex
    align-items center
    gap .25rem
    padding .35rem .55rem
    border 1px solid transparent
    border-radius 999px
    background transparent
    color var(--text-color)
    cursor pointer
    font inherit
    font-size .76rem
    opacity .62
    transition background .18s ease, color .18s ease, opacity .18s ease, transform .18s ease
    svg
      width 15px
      height 15px
      fill none
      stroke currentColor
      stroke-width 1.7
      stroke-linejoin round
    span
      display none
    &:hover
      transform translateY(-1px)
      border-color rgba(86, 152, 195, .2)
      background rgba(86, 152, 195, .08)
      color $accentColor
      opacity 1
    &[aria-pressed="true"]
      background rgba(86, 152, 195, .1)
      color $accentColor
      opacity 1
      svg
        fill rgba(86, 152, 195, .2)
  .tags
    .tag-item
      &.active
        color $accentColor
      &:hover
        color $accentColor
@media (max-width: $MQMobile)
  .abstract-item .title
    padding-right 2.5rem
  .save-post
    top .8rem
    right .8rem
    span
      display none
  .tags
    display block
    margin-top 1rem;
    margin-left: 0!important;

@keyframes doodle-twinkle
  0%, 100% { opacity: .55; transform: scale(.85) rotate(0); }
  50% { opacity: 1; transform: scale(1.15) rotate(16deg); }

@media (max-width: $MQMobile)
  .abstract-item .post-doodle
    width 48px
    height 48px
    margin-top .3rem
    border-radius 15px
    .doodle-emoji
      font-size 1.45rem

@media (prefers-reduced-motion: reduce)
  .abstract-item .post-doodle .doodle-sparkle
    animation none
</style>
