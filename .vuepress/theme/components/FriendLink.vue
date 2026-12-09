<template>
  <div class="friend-link-wrapper">
    <div
      class="friend-link-item"
      v-for="(item, index) in dataAddColor"
      :key="index"
      @mouseenter="showDetail($event)"
      @mouseleave="hideDetail($event)"
      @focusin="showDetail($event)"
      @focusout="hideDetail($event)"
      tabindex="0"
      role="group"
      :aria-label="`${item.title} 友链，聚焦查看详情`">
      <span
        class="list-style"
        :style="{ 'backgroundColor': item.color }">
      </span>
      {{item.title}}
      <transition name="fade">
        <div class="popup-window-wrapper">
          <div
            class="popup-window"
            :style="popupWindowStyle"
            ref="popupWindow">
            <div class="logo">
              <img :src="getImgUrl(item)" @error="onAvatarError" />
            </div>
            <div class="info">
              <div class="title">
                <h4>{{ item.title }}</h4>
                <a
                  class="btn-go"
                  :style="{ 'backgroundColor': item.color }"
                  :href="item.link"
                  target="_blank"
                  rel="noopener noreferrer"
                  :aria-label="`访问 ${item.title}`">GO</a>
              </div>
              <p v-if="item.desc">{{ item.desc }}</p>
            </div>
          </div>
        </div>
      </transition>
    </div>
  </div>
</template>

<script>
import { defineComponent, reactive, computed, ref, onMounted } from 'vue-demi'
import md5 from 'md5'
import { getOneColor } from '@theme/helpers/other'
import { useInstance } from '@theme/helpers/composable'

const FALLBACK_AVATAR = '/friend-avatar.svg'

const useDetail = () => {
  const instance = useInstance()
  const isPC = ref(true)

  const popupWindowStyle = reactive({
    left: 0,
    top: 0
  })

  const adjustPosition = (dom) => {
    const rect = dom.getBoundingClientRect()
    const gap = 12
    const correction = rect.right > window.innerWidth - gap
      ? window.innerWidth - gap - rect.right
      : rect.left < gap ? gap - rect.left : 0
    if (correction) popupWindowStyle.left = `${parseFloat(popupWindowStyle.left) + correction}px`
  }

  const showDetail = (e) => {
    const currentDom = e.currentTarget
    const popupWindowWrapper = currentDom.querySelector('.popup-window-wrapper')
    popupWindowWrapper.style.display = 'block'
    const popupWindow = currentDom.querySelector('.popup-window')
    const infoWrapper = document.querySelector('.info-wrapper')
    const { clientWidth } = currentDom
    const { clientWidth: windowWidth, clientHeight: windowHeight } = popupWindow
    if (!infoWrapper) return

    if (isPC.value) {
      popupWindowStyle.left = (clientWidth - windowWidth) / 2 + 'px'
      popupWindowStyle.top = -windowHeight - 8 + 'px'

      infoWrapper.style.overflow = 'visible'

      instance.$nextTick(() => {
        adjustPosition(popupWindow)
      })
    } else {
      const itemRect = currentDom.getBoundingClientRect()
      const panelRect = infoWrapper.getBoundingClientRect()
      infoWrapper.style.overflow = 'visible'
      popupWindowStyle.left = panelRect.left - itemRect.left + (panelRect.width - windowWidth) / 2 + 'px'
      popupWindowStyle.top = -windowHeight - 8 + 'px'
    }
  }

  const hideDetail = (e) => {
    if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return
    const currentDom = e.currentTarget.querySelector('.popup-window-wrapper')
    currentDom.style.display = 'none'
  }

  onMounted(() => {
    isPC.value = !/Android|webOS|iPhone|iPod|BlackBerry/i.test(navigator.userAgent)
  })

  return { popupWindowStyle, showDetail, hideDetail }
}

export default defineComponent({
  setup (props, ctx) {
    const instance = useInstance()

    const { popupWindowStyle, showDetail, hideDetail } = useDetail()

    const dataAddColor = computed(() => {
      const { friendLink = [] } = instance && instance.$themeConfig
      return friendLink.map(item => {
        item.color = getOneColor()
        return item
      })
    })

    // 优先用配置里的头像；否则尝试 Gravatar；都没有就用本地占位图。
    // 注意这里是 JS 字符串，参数必须写 "&"，写 "&amp;" 会被当成字面量导致 404。
    const getImgUrl = (info) => {
      const { logo = '', avatar = '', email = '' } = info
      const src = logo || avatar
      if (src && /^(https?:)?\/\//.test(src)) return src
      if (src) return instance.$withBase(src)
      if (email) {
        return `https://www.gravatar.com/avatar/${md5(email.trim().toLowerCase())}?s=50&d=mm&r=x`
      }
      return instance.$withBase(FALLBACK_AVATAR)
    }

    // 外链头像失败时退回本地占位图，避免裂图
    const onAvatarError = (e) => {
      const img = e.target
      const fallback = instance.$withBase(FALLBACK_AVATAR)
      if (img.getAttribute('src') === fallback) return
      img.setAttribute('src', fallback)
    }

    return { dataAddColor, popupWindowStyle, showDetail, hideDetail, getImgUrl, onAvatarError }
  }
})
</script>

<style lang="stylus" scoped>
.friend-link-wrapper
  position relative
  margin 30px 0
  .friend-link-item
    position relative
    vertical-align: middle;
    margin: 4px 4px 10px;
    padding: 4px 8px 4px 20px;
    line-height 20px
    display: inline-block;
    cursor: default;
    border-radius: $borderRadius
    font-size: 13px;
    box-shadow var(--box-shadow)
    transition: all .5s
    .list-style
      position absolute
      left .4rem
      top 0
      bottom 0
      margin auto
      display block
      width .4rem
      height .4rem
      border-radius .1rem
      background $accentColor
      content ''
    .popup-window-wrapper
      display none
      .popup-window
        position absolute
        display flex
        background var(--background-color)
        box-shadow var(--box-shadow)
        border-radius $borderRadius
        box-sizing border-box
        padding .8rem 1rem
        width 280px
        .logo
          margin-right .4rem
          width 2rem
          height 2rem
          flex 0 0 2rem
          border-radius $borderRadius
          overflow hidden
          img
            width 2rem
            height 2rem
        .info
          flex 0 0 85%
          width 85%
          .title
            display flex
            align-items center
            justify-content space-between
            height 2rem
            h4
              margin .2rem 0
              flex 0 0 86%
              overflow: hidden;
              white-space: nowrap;
              text-overflow: ellipsis;
            .btn-go
              width 1.4rem
              height 1.2rem
              border-radius $borderRadius
              font-size 12px
              color #ffffff
              text-align center
              line-height 1.2rem
              cursor pointer
              transition all .5s
              &:hover
                transform scale(1.1)

.fade-enter-active, .fade-leave-active
  transition opacity .5s
.fade-enter, .fade-leave-to
  opacity 0

.friend-link-item
  padding: 7px 11px 7px 22px
  border: 1px solid var(--blog-border)
  border-radius: 999px
  background: var(--blog-surface)
  color: var(--blog-ink)
  font-weight: 650
  transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease
  &:hover, &:focus-visible
    transform: translateY(-2px)
    border-color: var(--blog-accent-line)
    box-shadow: 0 8px 20px var(--blog-accent-soft)
  &:focus-visible
    outline: 3px solid rgba(48, 157, 104, .38)
    outline-offset: 2px
  .popup-window
    z-index: 20
    border: 1px solid var(--blog-border)
    border-radius: 15px
    background: var(--blog-surface)
    box-shadow: 0 18px 42px rgba(20, 42, 30, .2)
    backdrop-filter: blur(16px)
    max-width: calc(100vw - 24px)
    .btn-go
      display: inline-flex
      align-items: center
      justify-content: center
      width: 2rem
      height: 2rem
      border-radius: 50%
      text-decoration: none
      font-weight: 750
      &:focus-visible
        outline: 3px solid rgba(48, 157, 104, .45)
        outline-offset: 2px

@media (max-width: 760px)
  .friend-link-item
    min-height: 38px
    margin: 4px 3px 7px
    .popup-window
      width: 260px

@media (prefers-reduced-motion: reduce)
  .friend-link-item
    transition: none
    &:hover, &:focus-visible
      transform: none
</style>
