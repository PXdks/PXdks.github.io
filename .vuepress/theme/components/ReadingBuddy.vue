<template>
  <aside class="reading-buddy" aria-label="文章阅读小伙伴">
    <div v-if="messageVisible" class="buddy-note" role="status" aria-live="polite">
      <button
        class="buddy-dismiss"
        type="button"
        aria-label="收起阅读提示"
        @click="messageVisible = false"
      >×</button>
      <span>{{ tipIndex < 0 ? welcome : tips[tipIndex] }}</span>
    </div>
    <button
      class="buddy-character"
      type="button"
      :aria-expanded="messageVisible ? 'true' : 'false'"
      :aria-label="messageVisible ? '换一条阅读小贴士' : '打开阅读小贴士'"
      :title="messageVisible ? '点我换一条小贴士' : '点我获取阅读小贴士'"
      @click="showTip"
    >
      <svg class="buddy-figure" viewBox="0 0 96 88" aria-hidden="true" focusable="false">
        <ellipse cx="49" cy="81" rx="25" ry="4" fill="#20334a" opacity=".12" />
        <path d="M24 37 20 14q-1-7 6-3l17 13M71 37l5-23q1-7-6-3L53 26" fill="#f5c68c" stroke="#805e4c" stroke-width="2.5" stroke-linejoin="round" />
        <path d="m25 21 12 8M69 21 57 29" stroke="#e99b91" stroke-width="4" stroke-linecap="round" />
        <path d="M19 51c0-19 12-31 29-31s29 12 29 31c0 18-12 27-29 27S19 69 19 51Z" fill="#fff1d7" stroke="#805e4c" stroke-width="2.5" />
        <path d="M19 50c3-7 7-12 12-15 7 5 22 7 43 2 2 4 3 8 3 13-8-3-15-8-20-13-8 8-22 13-38 13Z" fill="#f8d7a6" />
        <path d="M35 51c0 2 1 4 3 4s3-2 3-4-1-3-3-3-3 1-3 3Zm18 0c0 2 1 4 3 4s3-2 3-4-1-3-3-3-3 1-3 3Z" fill="#514b58" />
        <path d="M45 59q3 4 6 0" fill="none" stroke="#c87972" stroke-width="2" stroke-linecap="round" />
        <ellipse cx="30" cy="59" rx="5" ry="2.5" fill="#efaaa0" opacity=".8" />
        <ellipse cx="66" cy="59" rx="5" ry="2.5" fill="#efaaa0" opacity=".8" />
        <path d="M32 70q16-8 32 0v8H32Z" fill="#8cc9c2" stroke="#527f7d" stroke-width="2" />
        <path d="M41 69v9m14-9v9" stroke="#fff6e5" stroke-width="2" />
        <path d="m81 25 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#f4c95d" />
        <path d="m13 34 1.5 3.5L18 39l-3.5 1.5L13 44l-1.5-3.5L8 39l3.5-1.5Z" fill="#8cc9c2" />
      </svg>
      <span class="buddy-name">小阅</span>
      <span class="buddy-hint">点我聊聊</span>
    </button>
  </aside>
</template>

<script>
import { defineComponent } from 'vue-demi'

export default defineComponent({
  name: 'ReadingBuddy',
  data () {
    return {
      messageVisible: true,
      tipIndex: -1,
      welcome: '嗨，我是小阅。点我换一条阅读小贴士！',
      tips: [
        '读一会儿啦，眨眨眼，看看远处吧。',
        '遇到代码时，先找输入、处理和输出。',
        '可以用右侧目录，快速跳到感兴趣的章节。',
        '喜欢这篇内容？点下面的标签继续探索。',
        '慢慢读就好，今天学到一点也很棒。'
      ]
    }
  },
  methods: {
    showTip () {
      this.messageVisible = true
      this.tipIndex = (this.tipIndex + 1) % this.tips.length
    }
  }
})
</script>

<style lang="stylus">
.reading-buddy
  position relative
  width 118px
  text-align center
  z-index 2
  .buddy-character
    display flex
    flex-direction column
    align-items center
    width 100%
    padding 0
    border 0
    background transparent
    color var(--text-color)
    cursor pointer
    .buddy-figure
      display block
      width 82px
      height 76px
      overflow visible
      filter drop-shadow(0 5px 7px rgba(32, 51, 74, .12))
      animation buddy-float 2.8s ease-in-out infinite
      transition transform .2s ease
    &:hover .buddy-figure
      transform scale(1.08) rotate(-3deg)
    &:active .buddy-figure
      transform scale(.94) rotate(3deg)
    &:focus-visible
      outline 3px solid $accentColor
      outline-offset 4px
      border-radius 12px
  .buddy-name
    margin-top .1rem
    color $accentColor
    font-size .82rem
    font-weight 700
  .buddy-hint
    color var(--text-color)
    font-size .68rem
    opacity .55
  .buddy-note
    position absolute
    top 0
    right calc(100% + 8px)
    width 180px
    padding .7rem 1.6rem .7rem .8rem
    border 1px solid rgba(86, 152, 195, .2)
    border-radius 12px 12px 3px 12px
    background var(--background-color)
    box-shadow 0 8px 24px rgba(28, 49, 72, .12)
    color var(--text-color)
    font-size .78rem
    line-height 1.55
    text-align left
    animation buddy-pop .2s ease-out
    &::after
      content ''
      position absolute
      top 18px
      right -6px
      width 10px
      height 10px
      border-top 1px solid rgba(86, 152, 195, .2)
      border-right 1px solid rgba(86, 152, 195, .2)
      background var(--background-color)
      transform rotate(45deg)
  .buddy-dismiss
    position absolute
    top 3px
    right 4px
    width 22px
    height 22px
    padding 0
    border 0
    border-radius 50%
    background transparent
    color var(--text-color)
    cursor pointer
    font-size 1rem
    opacity .5
    &:hover
      background rgba(86, 152, 195, .1)
      opacity 1

@keyframes buddy-float
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }

@keyframes buddy-pop
  from { opacity: 0; transform: translateY(4px) scale(.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }

@media (max-width: $MQMobile)
  .reading-buddy
    width 88px
    .buddy-character .buddy-figure
      width 66px
      height 62px
    .buddy-note
      top 0
      right calc(100% + 8px)
      bottom auto
      width 180px
      max-width 55vw
</style>
