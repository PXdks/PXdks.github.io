<template>
  <div v-if="visible" class="live2d-widget-container" :style="containerStyle">
    <canvas
      id="live2d_canvas"
      :style="canvasStyle"
      :width="width"
      :height="height"
    />
  </div>
</template>

<script>
/**
 * 看板娘（Live2D）客户端组件
 *
 * 原先使用 vuepress-plugin-helper-live2d，但该插件会把 live2d 运行时静态注入
 * enhanceApp，构建阶段在 Node 里求值时直接抛 "window is not defined"，导致 build 失败。
 * 这里改为：仅在浏览器端、且是桌面端时，动态 import 运行时，SSR 阶段完全不触碰它。
 */
const MODEL_NAME = 'koharu'
const MODEL_URL = `/live2d/${MODEL_NAME}/assets/${MODEL_NAME}.model.json`

export default {
  name: 'Live2DWidget',

  data () {
    return {
      visible: false,
      width: 135,
      height: 300,
      hOffset: 65,
      opacity: 0.8
    }
  },

  computed: {
    containerStyle () {
      return {
        position: 'fixed',
        right: `${this.hOffset}px`,
        bottom: '0px',
        width: `${this.width}px`,
        height: `${this.height}px`,
        zIndex: 99999,
        opacity: this.opacity,
        pointerEvents: 'none'
      }
    },
    canvasStyle () {
      return {
        position: 'absolute',
        left: '0px',
        top: '0px',
        width: `${this.width}px`,
        height: `${this.height}px`
      }
    }
  },

  mounted () {
    // 移动端不加载，省流量也避免遮挡内容
    if (!this.isDesktop()) return
    this.visible = true
    this.$nextTick(this.loadWidget)
  },

  methods: {
    isDesktop () {
      if (typeof navigator === 'undefined') return false
      return !/Android|iPhone|iPad|iPod|SymbianOS|Windows Phone/i.test(navigator.userAgent)
    },

    loadWidget () {
      import(/* webpackChunkName: "live2d-widget" */ 'vuepress-plugin-helper-live2d/libs/live2d.js')
        .then(() => {
          if (typeof window.loadlive2d !== 'function') {
            console.warn('[live2d] 运行时未就绪，跳过看板娘')
            return
          }
          const base = (this.$site && this.$site.base) || '/'
          window.loadlive2d('live2d_canvas', `${base.replace(/\/$/, '')}${MODEL_URL}`)
        })
        .catch(error => {
          console.warn('[live2d] 看板娘加载失败：', error)
        })
    }
  }
}
</script>

<style lang="stylus">
.live2d-widget-container
  canvas
    display block
</style>
