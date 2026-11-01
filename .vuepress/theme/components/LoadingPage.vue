<template>
  <div id="loading-screen" :class="{ 'is-minimal': !isHome }">
    <template v-if="isHome">
      <div class="loading-aurora" aria-hidden="true"></div>

      <div class="loading-stage">
        <div class="loading-ring" aria-hidden="true">
          <span class="ring-arc"></span>
          <span class="ring-arc ring-arc--inner"></span>
        </div>

        <h1 class="loading-title">{{ siteTitle }}</h1>
        <p v-if="siteDescription" class="loading-desc">{{ siteDescription }}</p>

        <div class="loading-bar" aria-hidden="true">
          <span class="loading-bar-fill"></span>
        </div>
      </div>
    </template>

    <span v-else class="loading-dot" aria-hidden="true"></span>
  </div>
</template>

<script>
export default {
  name: 'LoadingPage',

  computed: {
    isHome () {
      return Boolean(this.$frontmatter && this.$frontmatter.home)
    },
    siteTitle () {
      return (this.$site && this.$site.title) || ''
    },
    siteDescription () {
      return (this.$site && this.$site.description) || ''
    }
  }
}
</script>

<style lang="stylus" scoped>
// 加载页与首页 Hero 共用同一套深色基底，淡出时不会出现明暗跳变
#loading-screen
  position: fixed !important
  top: 0 !important
  right: 0 !important
  bottom: 0 !important
  left: 0 !important
  margin: 0 !important
  z-index: 60
  display: flex
  align-items: center
  justify-content: center
  overflow: hidden
  background: radial-gradient(120% 105% at 50% 0%, #102b21 0%, #08140f 58%, #050c09 100%)
  // 用 Vant 的 out-in 之外的退场：轻微放大淡出，像镜头推开
  &.is-minimal
    background: #08140f

.loading-aurora
  position: absolute
  top: -22%
  right: -14%
  bottom: -22%
  left: -14%
  pointer-events: none
  background:
    radial-gradient(closest-side, rgba(53, 211, 154, .2), transparent 70%) 24% 26% / 46vw 46vw no-repeat,
    radial-gradient(closest-side, rgba(32, 127, 76, .24), transparent 72%) 76% 74% / 52vw 52vw no-repeat
  filter: blur(6px)
  animation: aurora-drift 9s ease-in-out infinite alternate

.loading-stage
  position: relative
  z-index: 1
  display: flex
  flex-direction: column
  align-items: center
  padding: 0 24px
  text-align: center

// ---- 环 ----
.loading-ring
  position: relative
  width: 68px
  height: 68px
  margin-bottom: 30px
  animation: ring-in .75s cubic-bezier(.22, 1, .36, 1) both

.ring-arc
  position: absolute
  top: 0
  right: 0
  bottom: 0
  left: 0
  border-radius: 50%
  background: conic-gradient(
    from 0deg,
    rgba(53, 211, 154, 0) 0deg,
    rgba(53, 211, 154, .06) 46deg,
    rgba(53, 211, 154, .8) 300deg,
    #a8f2cd 348deg,
    rgba(53, 211, 154, 0) 360deg
  )
  -webkit-mask: radial-gradient(farthest-side, transparent 32px, #000 32px)
  mask: radial-gradient(farthest-side, transparent 32px, #000 32px)
  animation: ring-spin 1.15s linear infinite

.ring-arc--inner
  top: 12px
  right: 12px
  bottom: 12px
  left: 12px
  opacity: .5
  background: conic-gradient(
    from 180deg,
    rgba(168, 242, 205, 0) 0deg,
    rgba(168, 242, 205, .55) 322deg,
    rgba(168, 242, 205, 0) 360deg
  )
  -webkit-mask: radial-gradient(farthest-side, transparent 20.5px, #000 20.5px)
  mask: radial-gradient(farthest-side, transparent 20.5px, #000 20.5px)
  animation: ring-spin-reverse 1.9s linear infinite

// ---- 字标 ----
.loading-title
  margin: 0
  font-size: clamp(2rem, 5vw, 2.9rem)
  font-weight: 600
  line-height: 1.2
  letter-spacing: .04em
  background: linear-gradient(100deg, #ffffff 6%, #c2f2dc 54%, #35d39a 100%)
  -webkit-background-clip: text
  background-clip: text
  -webkit-text-fill-color: transparent
  color: transparent
  animation: title-reveal .95s cubic-bezier(.22, 1, .36, 1) .16s both

.loading-desc
  margin: 14px 0 0
  font-size: .92rem
  letter-spacing: .12em
  text-transform: uppercase
  color: rgba(206, 232, 219, .52)
  animation: desc-reveal .9s cubic-bezier(.22, 1, .36, 1) .38s both

// ---- 进度 ----
.loading-bar
  position: relative
  width: 172px
  height: 2px
  margin-top: 36px
  overflow: hidden
  border-radius: 2px
  background: rgba(255, 255, 255, .08)
  animation: desc-reveal .8s cubic-bezier(.22, 1, .36, 1) .5s both

.loading-bar-fill
  display: block
  width: 100%
  height: 100%
  transform-origin: left center
  border-radius: inherit
  background: linear-gradient(90deg, rgba(53, 211, 154, .08), #35d39a 58%, #c2f2dc)
  box-shadow: 0 0 12px rgba(53, 211, 154, .5)
  animation: bar-load 1s cubic-bezier(.3, .85, .3, 1) .5s both

// ---- 非首页：一个极简细环，避免首帧白闪 ----
.loading-dot
  width: 26px
  height: 26px
  border-radius: 50%
  border: 2px solid rgba(53, 211, 154, .16)
  border-top-color: #35d39a
  animation: ring-spin .8s linear infinite

// ---- 退场（由 Common.vue 的 transition name="loading-out" 驱动） ----
.loading-out-leave-active
  transition: opacity .5s ease, transform .5s cubic-bezier(.4, 0, .2, 1)

.loading-out-leave-to
  opacity: 0
  transform: scale(1.035)

// ---- 关键帧 ----
@keyframes ring-in
  from
    opacity: 0
    transform: scale(.8)
  to
    opacity: 1
    transform: scale(1)

@keyframes aurora-drift
  0%
    transform: translate3d(-2%, -1%, 0) scale(1)
    opacity: .7
  100%
    transform: translate3d(2%, 2%, 0) scale(1.12)
    opacity: 1

@keyframes ring-spin
  to
    transform: rotate(360deg)

@keyframes ring-spin-reverse
  to
    transform: rotate(-360deg)

@keyframes title-reveal
  from
    opacity: 0
    transform: translateY(16px)
    filter: blur(7px)
  to
    opacity: 1
    transform: translateY(0)
    filter: blur(0)

@keyframes desc-reveal
  from
    opacity: 0
    transform: translateY(8px)
  to
    opacity: 1
    transform: translateY(0)

@keyframes bar-load
  0%
    transform: scaleX(0)
  55%
    transform: scaleX(.78)
  100%
    transform: scaleX(1)

@media (prefers-reduced-motion: reduce)
  .loading-aurora
  .loading-ring
  .ring-arc
  .ring-arc--inner
  .loading-title
  .loading-desc
  .loading-bar
  .loading-bar-fill
  .loading-dot
    animation: none

  .loading-bar-fill
    transform: scaleX(1)
</style>
