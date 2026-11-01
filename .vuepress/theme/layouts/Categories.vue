<template>
  <Common class="categories-index" :sidebar="false">
    <div v-show="recoShowModule" class="cat-index">
      <header class="cat-index-head">
        <span class="cat-eyebrow">ALL COLLECTIONS</span>
        <h1 class="cat-title">文章分类</h1>
        <p class="cat-sub">
          已归类 <strong>{{ totalPosts }}</strong> 篇，分布在
          <strong>{{ categories.length }}</strong> 个分类里，按篇数从多到少排列。
        </p>
      </header>

      <ul v-if="categories.length" class="cat-grid">
        <li
          v-for="(item, index) in categories"
          :key="item.name"
          class="cat-card"
          :class="'cat-tone-' + (index % 4)"
        >
          <router-link :to="item.path" :aria-label="'查看分类 ' + item.name + '，共 ' + item.pages.length + ' 篇'">
            <span class="cat-card-top">
              <strong class="cat-name">{{ item.name }}</strong>
              <span class="cat-count">{{ item.pages.length }}</span>
            </span>
            <span class="cat-bar" aria-hidden="true"></span>
            <ul class="cat-preview">
              <li v-for="page in item.pages.slice(0, 3)" :key="page.path">
                <span class="cat-dot" aria-hidden="true"></span>
                <span class="cat-post-title">{{ page.title }}</span>
              </li>
            </ul>
            <span class="cat-more">查看 {{ item.pages.length }} 篇 <span aria-hidden="true">→</span></span>
          </router-link>
        </li>
      </ul>

      <p v-else class="cat-empty">还没有任何分类。</p>
    </div>
  </Common>
</template>

<script>
import { defineComponent, computed } from 'vue-demi'
import Common from '@theme/components/Common'
import moduleTransitonMixin from '@theme/mixins/moduleTransiton'
import { useInstance } from '@theme/helpers/composable'

export default defineComponent({
  name: 'Categories',
  mixins: [moduleTransitonMixin],
  components: { Common },

  setup () {
    const instance = useInstance()

    const categories = computed(() => {
      const list = (instance.$categoriesList || []).filter((item) => item.pages.length > 0)
      return list.slice().sort((a, b) => b.pages.length - a.pages.length)
    })

    const totalPosts = computed(() => {
      const seen = {}
      categories.value.forEach((item) => {
        item.pages.forEach((page) => { seen[page.path] = true })
      })
      return Object.keys(seen).length
    })

    return { categories, totalPosts }
  }
})
</script>
