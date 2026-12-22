<template>
  <span class="views-count" :style="numStyle" :title="flagTitle || '页面访问量'">{{ display }}</span>
</template>

<script>
/**
 * 文章访问量。
 *
 * 打开页面时调用评论服务的 /api/community/view：服务端按「页面 + 本机访客 ID + 自然日」
 * 去重后累加并返回最新读数，同一访客同一天刷新不会重复计数。
 * 页脚里的站点总访问量只读取、不累加；只有打开首页时才会给 "/" 计数。
 * 服务不可用时降级为 /views.json 里的历史基线，至少保留迁移前的读数。
 */
import { fetchViews, recordView, loadViewBaseline } from '@theme/helpers/communityApi'

export default {
  name: 'AccessNumber',
  props: {
    idVal: { type: String, default: '' },
    numStyle: { type: Object, default: null },
    flagTitle: { type: String, default: '' },
    track: { type: Boolean, default: true }
  },
  data () {
    return { count: null }
  },
  computed: {
    display () {
      return this.count === null ? '…' : String(this.count)
    },
    apiBase () {
      const cc = this.$themeConfig && this.$themeConfig.commentConfig
      return (cc && cc.apiBase) || ''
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
      const currentPath = (this.$route && this.$route.path) || '/'
      const shouldTrack = this.track && (key !== '/' || currentPath === '/')
      const signature = `${key}|${shouldTrack ? 'track' : 'read'}`
      if (signature === this.lastSignature) return
      this.lastSignature = signature
      const token = (this.loadToken = (this.loadToken || 0) + 1)

      try {
        const data = shouldTrack
          ? await recordView(this.apiBase, key)
          : await fetchViews(this.apiBase, key)
        if (token !== this.loadToken) return
        this.count = Number(data && data.views) || 0
      } catch (error) {
        const baseline = await loadViewBaseline()
        if (token !== this.loadToken) return
        this.count = (baseline && baseline.views && baseline.views[key]) || 0
      }
    }
  }
}
</script>

<style lang="stylus">
.views-count
  font-variant-numeric tabular-nums
</style>
