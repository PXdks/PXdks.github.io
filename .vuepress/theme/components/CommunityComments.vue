<template>
  <div class="comments-wrapper community-comments" v-show="isShowComments">
    <div class="cc-head">
      <div>
        <h3 class="cc-title">
          评论
          <span v-if="!loading && !error" class="cc-count">{{ comments.length }}</span>
        </h3>
        <p class="cc-sub">发表评论时会记录昵称、时间，以及当前浏览器和 IP 大致归属地。</p>
      </div>
    </div>

    <form class="cc-form" @submit.prevent="submit">
      <div v-if="replyTo" class="cc-replying">
        <span>回复 <strong>@{{ replyTo.nick }}</strong></span>
        <button type="button" class="cc-link" @click="cancelReply">取消回复</button>
      </div>
      <div class="cc-fields">
        <input
          v-model="nick"
          class="cc-input cc-nick"
          type="text"
          maxlength="30"
          placeholder="昵称（必填，最多 30 字）"
          autocomplete="nickname"
          :disabled="submitting"
        >
        <textarea
          ref="editor"
          v-model="content"
          class="cc-input cc-content"
          rows="4"
          maxlength="2000"
          placeholder="想说点什么…（支持换行，最多 2000 字）"
          :disabled="submitting"
        ></textarea>
      </div>
      <div class="cc-form-foot">
        <span class="cc-tip" :class="{ 'is-error': !!formError }">
          {{ formError || `${content.length} / 2000` }}
        </span>
        <button
          type="submit"
          class="cc-submit"
          :disabled="submitting || !nick.trim() || !content.trim()"
        >{{ submitting ? '提交中…' : (replyTo ? '发表回复' : '发表评论') }}</button>
      </div>
    </form>

    <div class="cc-list">
      <div v-if="loading" class="cc-state">评论加载中…</div>
      <div v-else-if="error" class="cc-state cc-error">
        <p>{{ error }}</p>
        <button type="button" class="cc-retry" @click="loadComments">重新加载</button>
      </div>
      <div v-else-if="!tree.length" class="cc-state">还没有评论，来留下第一条吧。</div>
      <template v-else>
        <article v-for="item in tree" :key="item.id" class="cc-item">
          <div class="cc-avatar" aria-hidden="true">{{ avatar(item.nick) }}</div>
          <div class="cc-body">
            <div class="cc-meta">
              <span class="cc-author">{{ item.nick }}</span>
              <span class="cc-dot">·</span>
              <time class="cc-time" :datetime="item.createdAt">{{ formatTime(item.createdAt) }}</time>
            </div>
            <div class="cc-tags">
              <span class="cc-tag" title="IP 大致归属地">{{ item.location || '未知' }}</span>
              <span class="cc-tag" title="系统与浏览器">{{ item.device || '未知设备' }}</span>
            </div>
            <p class="cc-text">{{ item.content }}</p>
            <button type="button" class="cc-reply-btn" @click="startReply(item)">回复</button>

            <div v-if="item.replies.length" class="cc-replies">
              <article v-for="reply in item.replies" :key="reply.id" class="cc-reply">
                <div class="cc-meta">
                  <span class="cc-author">{{ reply.nick }}</span>
                  <span v-if="reply.replyToNick" class="cc-reply-to">回复 @{{ reply.replyToNick }}</span>
                  <span class="cc-dot">·</span>
                  <time class="cc-time" :datetime="reply.createdAt">{{ formatTime(reply.createdAt) }}</time>
                </div>
                <div class="cc-tags">
                  <span class="cc-tag" title="IP 大致归属地">{{ reply.location || '未知' }}</span>
                  <span class="cc-tag" title="系统与浏览器">{{ reply.device || '未知设备' }}</span>
                </div>
                <p class="cc-text">{{ reply.content }}</p>
                <button type="button" class="cc-reply-btn" @click="startReply(reply)">回复</button>
              </article>
            </div>
          </div>
        </article>
      </template>
    </div>
  </div>
</template>

<script>
/**
 * 自建评论区（不依赖 Valine / giscus）。
 *
 * - 列表：displayName、正文、提交时间、IP 大致归属地、系统与浏览器版本
 * - 发表：昵称 + 正文；支持回复（旧评论的 pid/rid 层级按根评论归档）
 * - 数据：来自 server/ 的 /api/community，历史评论由 LeanCloud 备份迁移而来
 * - 每次路由切换都会按新页面重新加载；页脚里 isShowComments=false 时不发请求
 */
import { fetchCommunity, postComment } from '@theme/helpers/communityApi'

const NICK_KEY = 'pxdks-blog-nick'

export default {
  name: 'CommunityComments',
  props: {
    // 与 Page.vue / Footer.vue 的调用方式保持一致
    isShowComments: {
      type: Boolean,
      default: true
    }
  },
  data () {
    return {
      loading: true,
      loaded: false,
      error: '',
      comments: [],
      nick: '',
      content: '',
      submitting: false,
      formError: '',
      replyTo: null
    }
  },
  computed: {
    pagePath () {
      return this.$route.path
    },
    apiBase () {
      const cc = this.$themeConfig && this.$themeConfig.commentConfig
      return (cc && cc.apiBase) || ''
    },
    tree () {
      return buildTree(this.comments)
    }
  },
  watch: {
    '$route.path' (to, from) {
      if (to !== from && this.isShowComments) this.resetAndLoad()
    },
    isShowComments (val) {
      if (val && !this.loaded) this.loadComments()
    }
  },
  mounted () {
    try {
      this.nick = localStorage.getItem(NICK_KEY) || ''
    } catch (error) {
      this.nick = ''
    }
    if (this.isShowComments) this.loadComments()
  },
  methods: {
    resetAndLoad () {
      this.replyTo = null
      this.formError = ''
      this.content = ''
      this.error = ''
      this.loaded = false
      this.loadComments()
    },
    async loadComments () {
      if (!this.isShowComments) return
      const token = (this.loadToken = (this.loadToken || 0) + 1)
      this.loading = true
      this.error = ''
      try {
        const data = await fetchCommunity(this.apiBase, this.pagePath)
        if (token !== this.loadToken) return
        this.comments = Array.isArray(data.comments) ? data.comments : []
        this.loaded = true
      } catch (err) {
        if (token !== this.loadToken) return
        this.error = err && err.status
          ? `评论加载失败：${err.message}`
          : '评论服务暂时连接不上，请稍后重试。'
      } finally {
        if (token === this.loadToken) this.loading = false
      }
    },
    async submit () {
      const nick = this.nick.trim()
      const content = this.content.trim()
      if (!nick) {
        this.formError = '请先填写昵称'
        return
      }
      if (!content) {
        this.formError = '评论内容不能为空'
        return
      }
      if (content.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      if (this.submitting) return
      this.submitting = true
      this.formError = ''
      try {
        const data = await postComment(this.apiBase, this.pagePath, {
          nick,
          content,
          parentId: this.replyTo ? this.replyTo.id : null
        })
        if (!data || !data.comment) throw new Error('服务返回数据异常')
        this.comments = this.comments.concat(data.comment)
        this.content = ''
        this.replyTo = null
        try {
          localStorage.setItem(NICK_KEY, nick)
        } catch (error) {
          // 存不了昵称不影响发表成功
        }
      } catch (err) {
        this.formError = err && err.status
          ? err.message
          : '提交失败，请检查网络后重试'
      } finally {
        this.submitting = false
      }
    },
    startReply (comment) {
      this.replyTo = { id: comment.id, nick: comment.nick }
      this.formError = ''
      this.$nextTick(() => {
        const editor = this.$refs.editor
        if (editor && editor.focus) editor.focus()
      })
    },
    cancelReply () {
      this.replyTo = null
    },
    formatTime (iso) {
      const d = new Date(iso)
      if (isNaN(d.getTime())) return String(iso || '')
      const p = n => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
    },
    avatar (nick) {
      const s = String(nick || '').trim()
      return s ? Array.from(s)[0].toUpperCase() : '访'
    }
  }
}

/**
 * 把扁平评论整理成「根评论 + 一层回复」。
 * 若回复指向另一条回复（旧数据里的 pid），归到同一个根评论下并标注回复对象。
 */
function buildTree (comments) {
  const list = comments.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  const byId = new Map(list.map(c => [c.id, c]))
  const rootOf = (comment) => {
    let cur = comment
    const seen = new Set()
    while (cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id)
      cur = byId.get(cur.parentId)
    }
    return cur
  }
  const rootNodes = new Map()
  const roots = []
  list.forEach(c => {
    const parentMissing = !c.parentId || !byId.has(c.parentId)
    if (parentMissing || rootOf(c).id === c.id) {
      const node = { ...c, replies: [] }
      rootNodes.set(c.id, node)
      roots.push(node)
    }
  })
  list.forEach(c => {
    if (!c.parentId || !byId.has(c.parentId)) return
    const root = rootOf(c)
    if (root.id === c.id) return
    const node = rootNodes.get(root.id)
    if (!node) return
    const parent = byId.get(c.parentId)
    node.replies.push({ ...c, replyToNick: parent ? parent.nick : '' })
  })
  return roots
}
</script>

<style lang="stylus">
.community-comments
  margin-top 1.5rem
  color var(--text-color)
  .cc-head
    margin-bottom 1rem
  .cc-title
    margin 0
    font-size 1.25rem
    font-weight 700
    color var(--blog-ink, var(--text-color))
  .cc-count
    display inline-block
    margin-left .35rem
    padding .05rem .5rem
    border-radius 999px
    background var(--blog-accent-soft, rgba(33, 126, 88, .1))
    color $accentColor
    font-size .8rem
    font-weight 600
    vertical-align middle
  .cc-sub
    margin .35rem 0 0
    font-size .82rem
    line-height 1.6
    color var(--text-color-sub, #7f7f7f)
  .cc-form
    margin-bottom 1.75rem
    padding 1rem
    border 1px solid var(--blog-border, $borderColor)
    border-radius 14px
    background var(--blog-surface, #fff)
  .cc-replying
    display flex
    align-items center
    justify-content space-between
    margin-bottom .65rem
    font-size .88rem
    color $accentColor
  .cc-link
    border none
    background transparent
    padding 0
    color $accentColor
    font-size .85rem
    cursor pointer
  .cc-fields
    display flex
    flex-direction column
    gap .6rem
  .cc-input
    width 100%
    box-sizing border-box
    padding .7rem .85rem
    border 1px solid var(--blog-border, $borderColor)
    border-radius 10px
    background var(--blog-surface, #fff)
    color var(--text-color)
    font-size .92rem
    line-height 1.7
    font-family inherit
    outline none
    transition border-color .18s ease, box-shadow .18s ease
    &::placeholder
      color var(--text-color-sub, #999)
      opacity .75
    &:focus
      border-color $accentColor
      box-shadow 0 0 0 3px var(--blog-accent-soft, rgba(33, 126, 88, .12))
    &:disabled
      opacity .65
      cursor not-allowed
  .cc-content
    resize vertical
    min-height 6rem
  .cc-form-foot
    display flex
    align-items center
    justify-content space-between
    gap 1rem
    margin-top .75rem
  .cc-tip
    font-size .8rem
    color var(--text-color-sub, #888)
    &.is-error
      color #d9534f
  .cc-submit
    flex none
    padding .5rem 1.2rem
    border none
    border-radius 999px
    background linear-gradient(135deg, #207f58, #359d77)
    color #fff
    font-size .88rem
    font-weight 600
    cursor pointer
    transition opacity .18s ease, transform .18s ease
    &:hover:not(:disabled)
      transform translateY(-1px)
    &:disabled
      opacity .55
      cursor not-allowed
  .cc-list
    border-top 1px solid var(--blog-border, $borderColor)
  .cc-state
    padding 1.5rem 0
    text-align center
    font-size .9rem
    color var(--text-color-sub, #888)
    &.cc-error
      color #d9534f
      p
        margin 0 0 .6rem
  .cc-retry
    padding .35rem .9rem
    border 1px solid var(--blog-border, $borderColor)
    border-radius 999px
    background transparent
    color var(--text-color)
    font-size .82rem
    cursor pointer
  .cc-item
    display flex
    gap .85rem
    padding 1.15rem 0
    border-bottom 1px solid var(--blog-border, $borderColor)
  .cc-avatar
    flex none
    width 2.25rem
    height 2.25rem
    border-radius 50%
    display flex
    align-items center
    justify-content center
    background var(--blog-accent-soft, rgba(33, 126, 88, .12))
    color $accentColor
    font-size .95rem
    font-weight 700
    user-select none
  .cc-body
    flex 1
    min-width 0
  .cc-meta
    display flex
    flex-wrap wrap
    align-items center
    gap .35rem
    font-size .88rem
    line-height 1.5
  .cc-author
    font-weight 600
    color var(--blog-ink, var(--text-color))
  .cc-dot
    color var(--text-color-sub, #999)
  .cc-time
    color var(--text-color-sub, #888)
    font-variant-numeric tabular-nums
  .cc-reply-to
    color $accentColor
    font-size .82rem
  .cc-tags
    display flex
    flex-wrap wrap
    gap .4rem
    margin-top .35rem
  .cc-tag
    display inline-block
    padding .05rem .5rem
    border-radius 999px
    background var(--blog-accent-soft, rgba(33, 126, 88, .08))
    color var(--text-color-sub, #777)
    font-size .74rem
    line-height 1.6
  .cc-text
    margin .55rem 0 .35rem
    font-size .94rem
    line-height 1.75
    color var(--text-color)
    white-space pre-wrap
    overflow-wrap anywhere
    word-break break-word
  .cc-reply-btn
    padding 0
    border none
    background transparent
    color $accentColor
    font-size .82rem
    cursor pointer
    &:hover
      text-decoration underline
  .cc-replies
    margin-top .7rem
    padding-left .9rem
    border-left 2px solid var(--blog-accent-mid, rgba(33, 126, 88, .2))
  .cc-reply
    padding .65rem 0
    & + .cc-reply
      border-top 1px dashed var(--blog-border, $borderColor)
    .cc-text
      margin-top .4rem
      font-size .9rem

@media (max-width: $MQMobile)
  .community-comments
    .cc-form-foot
      align-items flex-end
      flex-direction column
      gap .5rem
    .cc-submit
      width 100%
    .cc-item
      gap .65rem
    .cc-avatar
      width 2rem
      height 2rem
</style>
