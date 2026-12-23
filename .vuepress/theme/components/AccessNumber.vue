<template>
  <span class="views-count" :style="numStyle" :title="flagTitle || '页面访问量'">{{ display }}</span>
</template>

<script>
/**
 * 访问量（第三方：Vercount 公共计数器）。
 *
 * - 页头（idVal = 页面 path）显示本页阅读量 page_pv
 * - 页脚（idVal = "/"）显示全站访问量 site_pv
 * - 打开/切换页面时上报一次浏览并取回读数，同一页面两个读数共用一次请求
 * - 计数器不可用时回退到 /views.json 的历史基线，不会显示空白
 */
import { fetchViewStats, loadViewBaseline } from '@theme/helpers/viewCounter'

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
    this.load()
  },
  watch: {
    idVal () { this.load() },
    '$route.path' () { this.load() }
  },
  methods: {
    async load () {
      const key = this.idVal || '/'
      const token = (this.loadToken = (this.loadToken || 0) + 1)

      const [stats, baseline] = await Promise.all([fetchViewStats(), loadViewBaseline()])
      if (token !== this.loadToken) return
      const views = (baseline && baseline.views) || {}
      // 历史读数（LeanCloud 迁移的 /views.json 基线）+ Vercount 新计数，保持数字连续
      const baseCount = key === '/'
        ? Object.values(views).reduce((sum, n) => sum + Number(n || 0), 0)
        : (Number(views[key]) || 0)
      const liveCount = stats ? (key === '/' ? stats.site_pv : stats.page_pv) : 0
      this.count = baseCount + liveCount
    }
  }
}
</script>

<style lang="stylus">
.views-count
  font-variant-numeric tabular-nums
</style>
