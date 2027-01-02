<template>
  <section class="theme-container ui-404" v-if="!noFoundPageByTencent">
    <article class="content ui-404-card">
      <p class="ui-404-code" aria-hidden="true">404</p>
      <h1 class="ui-404-title">这个页面走丢了</h1>
      <p class="ui-404-msg">{{ getMsg() }}</p>
      <div class="ui-404-actions">
        <router-link class="ui-404-btn ui-404-home" to="/">回到首页</router-link>
        <button type="button" class="ui-404-btn ui-404-back" @click="goBack">返回上一页</button>
      </div>
    </article>
  </section>
</template>

<script>
import { defineComponent, computed, onMounted } from 'vue-demi'
import { useInstance } from '@theme/helpers/composable'

const msgs = [
  '页面可能已被移动或删除，回首页再逛逛吧。',
  '链接也许输错了一个字符。',
  '这条小路通向了一片空白。',
  '换个入口，说不定能遇见更有趣的内容。'
]

export default defineComponent({
  setup (props, ctx) {
    const instance = useInstance()

    const noFoundPageByTencent = computed(() => {
      return instance.$themeConfig.noFoundPageByTencent !== false
    })

    const getMsg = () => {
      return msgs[Math.floor(Math.random() * msgs.length)]
    }

    const goBack = () => {
      if (window.history.length > 1) {
        instance.$router.back()
      } else {
        instance.$router.push('/')
      }
    }

    onMounted(() => {
      // 仅在主题配置显式开启时加载腾讯公益 404（当前配置为关闭，走上面的自建页面）
      if (noFoundPageByTencent.value) {
        const dom = document.createElement('script')
        dom.setAttribute('homePageName', '回到首页')
        dom.setAttribute('homePageUrl', instance.$site.base)
        dom.setAttribute('src', '//qzonestyle.gtimg.cn/qzone/hybrid/app/404/search_children.js')

        document.body.append(dom)
      }
    })

    return { noFoundPageByTencent, getMsg, goBack }
  }
})
</script>

<style src="../styles/theme.styl" lang="stylus"></style>
