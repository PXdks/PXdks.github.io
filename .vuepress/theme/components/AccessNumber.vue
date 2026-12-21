<template>
  <span class="views-count" :style="numStyle">{{ display }}</span>
</template>

<script>
/**
 * 文章访问量（静态基线）。
 *
 * 原实现依赖 LeanCloud 的 Counter（Valine 的 visitor 功能），LeanCloud 于
 * 2027-01-12 停止服务并销毁数据，因此改为读取随站点发布的 /views.json。
 * 该文件是 2026-12-21 从 LeanCloud 导出的历史读数，不再实时累加。
 *
 * 保留组件名与 props 形状，避免改动 PageInfo / Footer 的调用点。
 */
let cachePromise = null

function loadViews () {
  if (cachePromise) return cachePromise
  cachePromise = fetch('/views.json')
    .then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status)
      return r.json()
    })
    .catch(() => null)
  return cachePromise
}

export default {
  name: 'AccessNumber',
  props: {
    idVal: { type: String, default: '' },
    numStyle: { type: Object, default: null },
    flagTitle: { type: String, default: '' }
  },
  data () {
    return { count: null }
  },
  computed: {
    display () {
      return this.count === null ? '…' : String(this.count)
    }
  },
  mounted () {
    this.fetchCount()
  },
  watch: {
    idVal () { this.fetchCount() }
  },
  methods: {
    async fetchCount () {
      const data = await loadViews()
      if (!data || !data.views) {
        this.count = 0
        return
      }
      // idVal 是页面 path，与 Counter 里存的 url 一致；首页传的是 "/"
      const key = this.idVal || '/'
      this.count = data.views[key] || 0
    }
  }
}
</script>

<style lang="stylus">
.views-count
  font-variant-numeric tabular-nums
</style>
