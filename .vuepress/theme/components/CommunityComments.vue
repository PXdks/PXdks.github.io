<template>
  <div class="comments-wrapper community-comments" v-show="isShowComments">
    <!-- 评论服务不可用时自动降级到 giscus（GitHub Discussions），保证评论区仍可用 -->
    <template v-if="fallback">
      <p class="cc-fallback-note">
        <span>评论服务暂时连接不上，已自动切换到 GitHub 评论。</span>
        <button type="button" class="cc-link" @click="retry">重试</button>
      </p>
      <giscus-comments :isShowComments="isShowComments" />
    </template>

    <section v-else class="cc-card">
      <header class="cc-head">
        <div class="cc-head-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3C6.48 3 2 6.69 2 11.25c0 2.53 1.26 4.8 3.27 6.34-.12.98-.56 2.13-1.4 3.12-.2.24-.03.6.28.57 1.8-.16 3.4-.88 4.38-1.45 1.12.3 2.3.47 3.47.47 5.52 0 10-3.69 10-8.25S17.52 3 12 3Zm-3.5 9.75a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm3.5 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm3.5 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z"/></svg>
        </div>
        <div class="cc-head-text">
          <div class="cc-title-row">
            <h3 class="cc-title">评论</h3>
            <span v-if="!loading && comments.length" class="cc-count">
              {{ comments.length }} 条评论<template v-if="replyCount"> · {{ replyCount }} 条回复</template>
            </span>
          </div>
          <p class="cc-sub">欢迎留下你的想法，支持表情与回复</p>
        </div>
      </header>

      <form class="cc-form cc-composer" :class="{ 'is-replying': !!replyTo }" @submit.prevent="submit">
        <div v-if="replyTo" class="cc-replying">
          <span class="cc-replying-text">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 4V1.5L1.5 6.5 7 11.5V9c3 0 5.5.8 7 3 .2-4.4-2-7.6-7-8Z"/></svg>
            正在回复 <strong>@{{ replyTo.nick }}</strong>
          </span>
          <button type="button" class="cc-link" @click="cancelReply">取消</button>
        </div>

        <div class="cc-nick-row">
          <div class="cc-avatar cc-avatar--preview" :style="avatarStyle(nick || '访')" aria-hidden="true">{{ avatar(nick || '访') }}</div>
          <input
            v-model="nick"
            class="cc-input cc-nick"
            type="text"
            maxlength="30"
            placeholder="输入你的昵称…"
            autocomplete="nickname"
            aria-label="昵称"
            :disabled="submitting"
          >
        </div>

        <div ref="emojiArea" class="cc-editor-area">
          <textarea
            ref="editor"
            v-model="content"
            class="cc-input cc-content"
            rows="4"
            maxlength="2000"
            placeholder="友善评论，温暖彼此… 也可以点下方「表情」插入 emoji"
            aria-label="评论内容"
            :disabled="submitting"
            @keydown.esc="emojiOpen = false"
          ></textarea>

          <div class="cc-editor-bar">
            <div class="cc-editor-tools">
              <button
                type="button"
                class="cc-emoji-toggle"
                :class="{ 'is-open': emojiOpen }"
                :aria-expanded="emojiOpen ? 'true' : 'false'"
                aria-label="插入表情"
                @click="toggleEmoji"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm4.75-3.15a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm5.5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2ZM4.63 9.9a.75.75 0 0 1 1.05-.14c.65.5 1.45.74 2.32.74s1.67-.24 2.32-.74a.75.75 0 1 1 .94 1.18 4.9 4.9 0 0 1-3.26 1.06 4.9 4.9 0 0 1-3.26-1.06.75.75 0 0 1-.11-1.04Z"/></svg>
                <span>表情</span>
              </button>
              <span class="cc-editor-hint">支持换行与 emoji</span>
            </div>
            <div class="cc-editor-actions">
              <span class="cc-counter" :class="{ 'is-over': content.length > 2000 }">{{ content.length }} / 2000</span>
              <button
                type="submit"
                class="cc-submit"
                :disabled="submitting || !nick.trim() || !content.trim()"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M14.4 1.6a.75.75 0 0 0-.8-.13L1.7 6.8a.75.75 0 0 0 .06 1.39l4.1 1.55 1.55 4.1a.75.75 0 0 0 1.39.06l5.33-11.9a.75.75 0 0 0-.23-.4ZM5.9 8.5l6.4-3.7-4.4 6.4-.5-1.5-1.5-1.2Z"/></svg>
                <span>{{ submitting ? '提交中…' : (replyTo ? '发表回复' : '发表评论') }}</span>
              </button>
            </div>
          </div>

          <transition name="cc-emoji-fade">
            <div v-if="emojiOpen" class="cc-emoji-panel" role="dialog" aria-label="选择表情" @click.stop>
              <div class="cc-emoji-tabs" role="tablist">
                <button
                  v-for="(group, gi) in emojiGroups"
                  :key="group.key"
                  type="button"
                  role="tab"
                  class="cc-emoji-tab"
                  :class="{ 'is-active': gi === emojiTab }"
                  :aria-selected="gi === emojiTab ? 'true' : 'false'"
                  @click="emojiTab = gi"
                >{{ group.label }}</button>
              </div>
              <div class="cc-emoji-grid" role="tabpanel">
                <button
                  v-for="emoji in activeEmojis"
                  :key="emoji"
                  type="button"
                  class="cc-emoji-btn"
                  :aria-label="'插入表情 ' + emoji"
                  @click="insertEmoji(emoji)"
                >{{ emoji }}</button>
              </div>
              <p class="cc-emoji-hint">点击表情插入到光标位置，可连续选择多个</p>
            </div>
          </transition>
        </div>

        <p v-if="formError" class="cc-form-error" role="alert">{{ formError }}</p>
      </form>

      <div class="cc-list" aria-live="polite">
        <div v-if="loading" class="cc-skeleton" aria-hidden="true">
          <div v-for="n in 2" :key="n" class="cc-skeleton-item">
            <span class="cc-skeleton-avatar"></span>
            <span class="cc-skeleton-body">
              <span class="cc-skeleton-line cc-skeleton-line--short"></span>
              <span class="cc-skeleton-line"></span>
              <span class="cc-skeleton-line cc-skeleton-line--mid"></span>
            </span>
          </div>
        </div>

        <div v-else-if="!tree.length" class="cc-state cc-empty">
          <span class="cc-empty-icon" aria-hidden="true">💬</span>
          <p>还没有评论，来留下第一条吧。</p>
        </div>

        <template v-else>
          <article
            v-for="(item, idx) in tree"
            :key="item.id"
            class="cc-item"
            :class="{ 'is-new': item.id === newId }"
            :style="{ '--cc-delay': Math.min(idx * 45, 270) + 'ms' }"
          >
            <div class="cc-avatar" :style="avatarStyle(item.nick)" aria-hidden="true">{{ avatar(item.nick) }}</div>
            <div class="cc-body">
              <div class="cc-meta">
                <span class="cc-author">{{ item.nick }}</span>
                <span v-if="isAuthor(item.nick)" class="cc-owner">作者</span>
                <span class="cc-rel" :title="fullTime(item.createdAt)">{{ relativeTime(item.createdAt) }}</span>
                <button type="button" class="cc-reply-btn" :aria-label="'回复 ' + item.nick" @click="startReply(item)">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 4V1.5L1.5 6.5 7 11.5V9c3 0 5.5.8 7 3 .2-4.4-2-7.6-7-8Z"/></svg>
                  回复
                </button>
              </div>
              <p class="cc-text">{{ displayContent(item.content) }}</p>
              <div class="cc-tags">
                <span class="cc-tag cc-tag--time" :title="fullTime(item.createdAt)">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm7.25-4.75v4.31l3.35 2.01-.77 1.29L5.75 8.5V3.25h1.5Z"/></svg>
                  <time :datetime="item.createdAt">{{ fullTime(item.createdAt) }}</time>
                </span>
                <span class="cc-tag cc-tag--loc" :class="{ 'is-muted': !hasLocation(item.location) }" title="IP 大致归属地（仅供参考）">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a4.5 4.5 0 0 0-4.5 4.5c0 3.1 3.6 7.3 4.1 7.9a.5.5 0 0 0 .8 0c.5-.6 4.1-4.8 4.1-7.9A4.5 4.5 0 0 0 8 1.5Zm0 6.25a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z"/></svg>
                  {{ locationText(item.location) }}
                </span>
                <span class="cc-tag cc-tag--dev" title="浏览器与设备">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1.75 2.5h12.5c.41 0 .75.34.75.75v7.5c0 .41-.34.75-.75.75H9.5v1.25h2.25a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5H6.5V11.5H1.75a.75.75 0 0 1-.75-.75v-7.5c0-.41.34-.75.75-.75Zm.75 1.5v6h11v-6h-11Z"/></svg>
                  {{ deviceText(item.device) }}
                </span>
              </div>

              <div v-if="item.replies.length" class="cc-replies">
                <article
                  v-for="reply in item.replies"
                  :key="reply.id"
                  class="cc-reply"
                  :class="{ 'is-new': reply.id === newId }"
                >
                  <div class="cc-avatar cc-avatar--sm" :style="avatarStyle(reply.nick)" aria-hidden="true">{{ avatar(reply.nick) }}</div>
                  <div class="cc-reply-body">
                    <div class="cc-meta">
                      <span class="cc-author">{{ reply.nick }}</span>
                      <span v-if="isAuthor(reply.nick)" class="cc-owner">作者</span>
                      <span v-if="reply.replyToNick" class="cc-reply-to">@{{ reply.replyToNick }}</span>
                      <span class="cc-rel" :title="fullTime(reply.createdAt)">{{ relativeTime(reply.createdAt) }}</span>
                      <button type="button" class="cc-reply-btn" :aria-label="'回复 ' + reply.nick" @click="startReply(reply)">
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 4V1.5L1.5 6.5 7 11.5V9c3 0 5.5.8 7 3 .2-4.4-2-7.6-7-8Z"/></svg>
                        回复
                      </button>
                    </div>
                    <p class="cc-text">{{ displayContent(reply.content) }}</p>
                    <div class="cc-tags">
                      <span class="cc-tag cc-tag--time" :title="fullTime(reply.createdAt)">
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm7.25-4.75v4.31l3.35 2.01-.77 1.29L5.75 8.5V3.25h1.5Z"/></svg>
                        <time :datetime="reply.createdAt">{{ fullTime(reply.createdAt) }}</time>
                      </span>
                      <span class="cc-tag cc-tag--loc" :class="{ 'is-muted': !hasLocation(reply.location) }" title="IP 大致归属地（仅供参考）">
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a4.5 4.5 0 0 0-4.5 4.5c0 3.1 3.6 7.3 4.1 7.9a.5.5 0 0 0 .8 0c.5-.6 4.1-4.8 4.1-7.9A4.5 4.5 0 0 0 8 1.5Zm0 6.25a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z"/></svg>
                        {{ locationText(reply.location) }}
                      </span>
                      <span class="cc-tag cc-tag--dev" title="浏览器与设备">
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1.75 2.5h12.5c.41 0 .75.34.75.75v7.5c0 .41-.34.75-.75.75H9.5v1.25h2.25a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5H6.5V11.5H1.75a.75.75 0 0 1-.75-.75v-7.5c0-.41.34-.75.75-.75Zm.75 1.5v6h11v-6h-11Z"/></svg>
                        {{ deviceText(reply.device) }}
                      </span>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </article>
        </template>
      </div>

      <p v-if="!loading && tree.length" class="cc-foot">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 5.5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 7Zm0-3.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>
        归属地为 IP 大致位置，仅供参考；评论按提交时间从早到晚排列
      </p>
    </section>
  </div>
</template>

<script>
/**
 * 自建评论区（不依赖 Valine / giscus iframe），对接 server/community.js。
 *
 * - 列表：昵称、正文、相对时间 + 完整日期时间、IP 大致归属地、浏览器/设备、回复层级
 * - 发表：昵称 + 正文 + emoji 表情面板（插入到光标处），提交后由服务端解析
 *   访客的 IP 归属地与 UA 并存进评论，新评论立刻出现在列表里
 * - 降级：评论服务不可用时自动切换到 giscus（GitHub Discussions），保证评论区仍可用
 * - 每次路由切换都会按新页面重新加载；页脚里 isShowComments=false 时不发请求
 */
import { fetchCommunity, postComment } from '@theme/helpers/communityApi'
import GiscusComments from '@theme/components/GiscusComments.vue'

const NICK_KEY = 'pxdks-blog-nick'

// 头像配色：按昵称哈希取一组，明暗两套色板通过 CSS 变量切换
const AVATAR_PALETTES = [
  { bg: '#e3f4ea', fg: '#1f7a52', darkBg: 'rgba(119, 200, 167, .16)', darkFg: '#8fd8c6' },
  { bg: '#e2f3f6', fg: '#1d6f7a', darkBg: 'rgba(119, 194, 200, .16)', darkFg: '#8fd3d8' },
  { bg: '#e6f0fa', fg: '#2a5f9e', darkBg: 'rgba(137, 178, 226, .16)', darkFg: '#9dc3ef' },
  { bg: '#ecebfa', fg: '#5246a8', darkBg: 'rgba(165, 155, 230, .16)', darkFg: '#bdb3f0' },
  { bg: '#f5e9f8', fg: '#7b3f96', darkBg: 'rgba(199, 155, 220, .16)', darkFg: '#d9b4e8' },
  { bg: '#fbe9f0', fg: '#a03b67', darkBg: 'rgba(226, 155, 180, .16)', darkFg: '#eab0c5' },
  { bg: '#fbeee2', fg: '#9a5a1c', darkBg: 'rgba(224, 180, 130, .16)', darkFg: '#e8c39c' },
  { bg: '#eef3df', fg: '#5b7420', darkBg: 'rgba(181, 201, 128, .16)', darkFg: '#cbd99b' }
]

function pickPalette (nick) {
  const s = String(nick || '访')
  let hash = 0
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length]
}

export default {
  name: 'CommunityComments',
  components: { GiscusComments },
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
      fallback: false,
      comments: [],
      nick: '',
      content: '',
      submitting: false,
      formError: '',
      replyTo: null,
      newId: '',
      emojiOpen: false,
      emojiTab: 0,
      emojiGroups: [
        {
          key: 'face',
          label: '表情',
          list: ['😀', '😄', '😁', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😜', '🤪', '🤔', '🤗', '🤭', '😏', '😌', '😴', '😪', '😅', '😭', '😢', '😤', '😡', '🥺', '😱', '🤯', '🥳', '🤩', '😎', '🙃', '🫡', '😶', '🙄', '😬']
        },
        {
          key: 'hand',
          label: '手势',
          list: ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤙', '👏', '🙌', '🙏', '🤝', '💪', '👋', '🫶', '👀', '✍️', '👐', '🙇']
        },
        {
          key: 'heart',
          label: '氛围',
          list: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💞', '💓', '💔', '💯', '✨', '🔥', '🎉', '🎊', '⭐', '🌟', '🌈']
        },
        {
          key: 'nature',
          label: '动物',
          list: ['🐱', '🐶', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🐧', '🐦', '🦄', '🐝', '🐢', '🐬', '🐳', '🌸', '🍀', '🌿', '🍃', '🌙', '☀️']
        },
        {
          key: 'food',
          label: '美食',
          list: ['🍎', '🍊', '🍋', '🍉', '🍓', '🍇', '🍑', '🍒', '🍔', '🍟', '🍕', '🌭', '🍜', '🍚', '🍣', '🍰', '🍩', '🍪', '☕', '🍵', '🧋', '🥤', '🍺', '🍻']
        },
        {
          key: 'object',
          label: '符号',
          list: ['✅', '❌', '⚠️', '❓', '❗', '💡', '📌', '📖', '📝', '✏️', '💬', '🚀', '🎯', '🏆', '🎁', '🎵', '🎶', '📷', '🖥️', '📱', '⌨️', '🌐', '🔒', '🔔']
        }
      ]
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
    },
    replyCount () {
      return this.comments.filter(c => c.parentId).length
    },
    activeEmojis () {
      const group = this.emojiGroups[this.emojiTab] || this.emojiGroups[0]
      return group ? group.list : []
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
    document.addEventListener('click', this.handleDocClick)
    if (this.isShowComments) this.loadComments()
  },
  beforeDestroy () {
    document.removeEventListener('click', this.handleDocClick)
    this.loadToken = (this.loadToken || 0) + 1
  },
  methods: {
    handleDocClick (event) {
      if (!this.emojiOpen) return
      const area = this.$refs.emojiArea
      if (area && area.contains(event.target)) return
      this.emojiOpen = false
    },
    toggleEmoji () {
      this.emojiOpen = !this.emojiOpen
    },
    insertEmoji (emoji) {
      const editor = this.$refs.editor
      const content = this.content || ''
      if (content.length + emoji.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      this.formError = ''
      const start = editor && typeof editor.selectionStart === 'number'
        ? Math.min(editor.selectionStart, content.length)
        : content.length
      const end = editor && typeof editor.selectionEnd === 'number'
        ? Math.min(editor.selectionEnd, content.length)
        : content.length
      this.content = content.slice(0, start) + emoji + content.slice(end)
      const caret = start + emoji.length
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        try {
          editor.setSelectionRange(caret, caret)
        } catch (error) {
          // 某些旧浏览器不支持 setSelectionRange 时忽略
        }
      })
    },
    resetAndLoad () {
      this.replyTo = null
      this.formError = ''
      this.content = ''
      this.emojiOpen = false
      this.newId = ''
      this.comments = []
      this.loaded = false
      this.fallback = false
      this.loadComments()
    },
    async loadComments () {
      if (!this.isShowComments) return
      const token = (this.loadToken = (this.loadToken || 0) + 1)
      this.loading = true
      try {
        const data = await fetchCommunity(this.apiBase, this.pagePath)
        if (token !== this.loadToken) return
        this.comments = Array.isArray(data.comments) ? data.comments : []
        this.fallback = false
        this.loaded = true
      } catch (err) {
        if (token !== this.loadToken) return
        this.fallback = true
        this.loaded = true
      } finally {
        if (token === this.loadToken) this.loading = false
      }
    },
    retry () {
      this.fallback = false
      this.loading = true
      this.loadComments()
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
        this.emojiOpen = false
        this.newId = data.comment.id
        try {
          localStorage.setItem(NICK_KEY, nick)
        } catch (error) {
          // 存不了昵称不影响发表成功
        }
        this.$nextTick(() => {
          const el = this.$el && this.$el.querySelector('.is-new')
          if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        })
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
    fullTime (iso) {
      const d = new Date(iso)
      if (isNaN(d.getTime())) return String(iso || '')
      const p = n => String(n).padStart(2, '0')
      return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`
    },
    relativeTime (iso) {
      const d = new Date(iso)
      const t = d.getTime()
      if (isNaN(t)) return ''
      const diff = Date.now() - t
      if (diff < 60000) return '刚刚'
      if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
      if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
      const days = Math.floor(diff / 86400000)
      if (days === 1) return '昨天'
      if (days < 30) return `${days} 天前`
      const months = Math.floor(days / 30)
      if (months < 12) return `${months} 个月前`
      return `${Math.max(1, Math.floor(days / 365))} 年前`
    },
    hasLocation (loc) {
      const s = String(loc || '').trim()
      return !!s && s !== '未知' && !s.startsWith('未知')
    },
    locationText (loc) {
      const s = String(loc || '').trim()
      if (!s || s === '未知') return '位置未知'
      if (s.startsWith('未知')) return '位置未记录'
      if (s === '本地') return '本地网络'
      return s
    },
    deviceText (device) {
      const s = String(device || '').trim()
      return s && s !== '未知设备' ? s : '未知设备'
    },
    displayContent (text) {
      // 旧 Valine 迁移过来的评论里带 [sad]/[tear] 短码，展示时替换为对应 emoji
      const map = { '[sad]': '😔', '[tear]': '😢' }
      return String(text || '').replace(/\[(sad|tear)\]/gi, m => map[m.toLowerCase()] || m)
    },
    isAuthor (nick) {
      const author = (this.$themeConfig && this.$themeConfig.author) || ''
      return !!author && String(nick || '').trim() === String(author).trim()
    },
    avatar (nick) {
      const s = String(nick || '').trim()
      return s ? Array.from(s)[0].toUpperCase() : '访'
    },
    avatarStyle (nick) {
      const p = pickPalette(nick)
      return {
        '--cc-av-bg': p.bg,
        '--cc-av-fg': p.fg,
        '--cc-av-bg-dark': p.darkBg,
        '--cc-av-fg-dark': p.darkFg
      }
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
  --cc-ink var(--text-color, #24332c)
  --cc-muted #72837b
  --cc-faint #94a39b
  --cc-surface var(--blog-surface, #fbfcfa)
  --cc-soft #f4f8f5
  --cc-field #ffffff
  --cc-reply-bg #f3f8f5
  --cc-line rgba(40, 70, 54, .11)
  --cc-ring #ffffff
  --cc-accent-text #1f7a52
  --cc-accent-soft rgba(33, 126, 88, .1)
  --cc-tag-time-bg rgba(108, 122, 114, .09)
  --cc-tag-time-fg #6c7e75
  --cc-tag-loc-bg rgba(33, 126, 88, .09)
  --cc-tag-loc-fg #227a55
  --cc-tag-dev-bg rgba(63, 108, 168, .09)
  --cc-tag-dev-fg #4b6ea6
  margin-top 1.5rem
  color var(--cc-ink)

  .cc-fallback-note
    display flex
    flex-wrap wrap
    align-items center
    justify-content space-between
    gap .4rem .9rem
    margin 0 0 .85rem
    padding .6rem .95rem
    border 1px solid var(--cc-line)
    border-radius 12px
    background var(--cc-accent-soft)
    color var(--cc-muted)
    font-size .8rem
    line-height 1.6

  .cc-link
    padding 0
    border none
    background transparent
    color var(--cc-accent-text)
    font-family inherit
    font-size .8rem
    font-weight 600
    cursor pointer

    &:hover
      text-decoration underline

  .cc-card
    position relative
    padding 1.6rem 1.7rem 1.3rem
    border 1px solid var(--cc-line)
    border-radius 22px
    background radial-gradient(460px 210px at 97% -8%, rgba(57, 166, 120, .11), transparent 72%), var(--cc-surface)
    box-shadow 0 2px 6px rgba(23, 45, 33, .025), 0 22px 48px -30px rgba(23, 45, 33, .18)
    overflow hidden
    transition border-color .25s ease, box-shadow .25s ease

    &::before
      content ''
      position absolute
      top 0
      left 0
      right 0
      height 3px
      background linear-gradient(90deg, rgba(32, 127, 88, .2), #2f9d70 32%, #4cc08e 55%, rgba(76, 192, 142, .18))

  .cc-head
    display flex
    align-items center
    gap .85rem
    margin-bottom 1.2rem

  .cc-head-icon
    flex none
    display flex
    align-items center
    justify-content center
    width 2.65rem
    height 2.65rem
    border-radius 14px
    background linear-gradient(135deg, #35a97b, #1e7b53)
    color #fff
    box-shadow 0 10px 20px -10px rgba(32, 127, 88, .55), inset 0 1px 0 rgba(255, 255, 255, .28)

    svg
      width 1.4rem
      height 1.4rem

  .cc-head-text
    min-width 0

  .cc-title-row
    display flex
    align-items center
    flex-wrap wrap
    gap .6rem

  .cc-title
    margin 0
    border none
    padding 0
    font-size 1.2rem
    font-weight 700
    line-height 1.4
    letter-spacing .02em
    color var(--cc-ink)

    &::before,
    &::after
      display none

  .cc-count
    display inline-flex
    align-items center
    height 1.62rem
    padding 0 .68rem
    border 1px solid rgba(33, 126, 88, .18)
    border-radius 999px
    background linear-gradient(135deg, rgba(33, 126, 88, .12), rgba(57, 166, 120, .07))
    color var(--cc-accent-text)
    font-size .73rem
    font-weight 600
    font-variant-numeric tabular-nums
    letter-spacing .01em
    white-space nowrap

  .cc-sub
    margin .3rem 0 0
    font-size .8rem
    line-height 1.55
    color var(--cc-muted)

  .cc-form
    padding 1rem 1.15rem .95rem
    border 1px solid var(--cc-line)
    border-radius 18px
    background var(--cc-field)
    box-shadow 0 4px 14px -12px rgba(23, 45, 33, .12)
    transition border-color .2s ease, box-shadow .2s ease

    &:hover
      border-color rgba(53, 157, 119, .28)

    &:focus-within
      border-color rgba(53, 157, 119, .5)
      box-shadow 0 0 0 4px var(--cc-accent-soft)

  .cc-replying
    display flex
    align-items center
    justify-content space-between
    gap .6rem
    margin-bottom .7rem
    padding .42rem .75rem
    border-radius 10px
    background var(--cc-accent-soft)
    color var(--cc-accent-text)
    font-size .8rem
    line-height 1.5

    strong
      font-weight 700

  .cc-replying-text
    display inline-flex
    align-items center
    gap .35rem

    svg
      flex none
      width .85rem
      height .85rem

  .cc-nick-row
    display flex
    align-items center
    gap .65rem

  .cc-avatar
    flex none
    display inline-flex
    align-items center
    justify-content center
    width 2.35rem
    height 2.35rem
    border-radius 50%
    background var(--cc-av-bg, #e3f4ea)
    color var(--cc-av-fg, #1f7a52)
    box-shadow 0 0 0 2px var(--cc-ring), 0 0 0 3px var(--cc-line)
    font-size .95rem
    font-weight 700
    line-height 1
    user-select none
    transition transform .2s ease

  .cc-avatar--preview
    width 2rem
    height 2rem
    font-size .85rem

  .cc-avatar--sm
    width 1.8rem
    height 1.8rem
    font-size .76rem
    box-shadow 0 0 0 2px var(--cc-reply-bg), 0 0 0 3px var(--cc-line)

  .cc-input
    width 100%
    box-sizing border-box
    font-family inherit
    color var(--cc-ink)
    outline none

    &::placeholder
      color var(--cc-faint)
      font-weight 400
      opacity .95

    &:disabled
      opacity .6
      cursor not-allowed

  .cc-nick
    flex 1
    min-width 0
    height 2.4rem
    padding 0 .6rem
    border 1px solid transparent
    border-radius 10px
    background transparent
    font-size .9rem
    font-weight 600
    line-height 2.4rem
    transition background-color .18s ease, border-color .18s ease

    &:hover
      background var(--cc-accent-soft)

    &:focus
      background var(--cc-soft)
      border-color rgba(53, 157, 119, .32)
      box-shadow none

  .cc-editor-area
    margin-top .55rem

  .cc-content
    display block
    min-height 5.8rem
    padding .45rem .15rem
    border none
    border-radius 0
    background transparent
    font-size .93rem
    line-height 1.8
    resize vertical
    box-shadow none

    &:focus
      border-color transparent
      background transparent
      box-shadow none

  .cc-editor-bar
    display flex
    align-items center
    justify-content space-between
    flex-wrap wrap
    gap .6rem .8rem
    margin-top .4rem
    padding-top .75rem
    border-top 1px solid var(--cc-line)

  .cc-editor-tools,
  .cc-editor-actions
    display flex
    align-items center
    gap .7rem

  .cc-editor-hint
    font-size .73rem
    color var(--cc-faint)

  .cc-emoji-toggle
    display inline-flex
    align-items center
    gap .35rem
    height 2rem
    padding 0 .8rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background var(--cc-field)
    color var(--cc-muted)
    font-family inherit
    font-size .78rem
    font-weight 600
    line-height 1
    cursor pointer
    transition border-color .18s ease, color .18s ease, background-color .18s ease

    svg
      flex none
      width .95rem
      height .95rem

    &:hover
      border-color rgba(53, 157, 119, .38)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

    &.is-open
      border-color rgba(53, 157, 119, .5)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-counter
    font-size .73rem
    color var(--cc-faint)
    font-variant-numeric tabular-nums

    &.is-over
      color #d9534f

  .cc-submit
    flex none
    display inline-flex
    align-items center
    justify-content center
    gap .4rem
    height 2.2rem
    padding 0 1.15rem
    border none
    border-radius 999px
    background linear-gradient(135deg, #279568, #1c7d54)
    color #fff
    font-family inherit
    font-size .84rem
    font-weight 600
    letter-spacing .02em
    cursor pointer
    box-shadow 0 8px 18px -8px rgba(32, 127, 88, .55), inset 0 1px 0 rgba(255, 255, 255, .18)
    transition transform .18s ease, box-shadow .18s ease, opacity .18s ease

    svg
      width .86rem
      height .86rem
      opacity .95

    &:hover:not(:disabled)
      transform translateY(-1px)
      box-shadow 0 11px 22px -8px rgba(32, 127, 88, .6)

    &:active:not(:disabled)
      transform translateY(0)

    &:disabled
      opacity .42
      cursor not-allowed
      box-shadow none

  .cc-form-error
    margin .6rem 0 0
    font-size .76rem
    line-height 1.5
    color #d9534f

  .cc-emoji-panel
    margin-top .65rem
    padding .65rem .75rem .55rem
    border 1px solid var(--cc-line)
    border-radius 14px
    background var(--cc-surface)
    box-shadow 0 14px 32px -14px rgba(23, 45, 33, .2)

  .cc-emoji-tabs
    display flex
    flex-wrap nowrap
    max-width 100%
    overflow-x auto
    gap .2rem
    margin-bottom .6rem
    padding 3px
    border-radius 999px
    background var(--cc-soft)
    scrollbar-width none

    &::-webkit-scrollbar
      display none

  .cc-emoji-tab
    flex none
    height 1.65rem
    padding 0 .68rem
    border none
    border-radius 999px
    background transparent
    color var(--cc-muted)
    font-family inherit
    font-size .74rem
    font-weight 600
    cursor pointer
    transition background-color .15s ease, color .15s ease, box-shadow .15s ease

    &:hover
      color var(--cc-accent-text)

    &.is-active
      background linear-gradient(135deg, #279568, #1e7d54)
      color #fff
      box-shadow 0 4px 10px -5px rgba(32, 127, 88, .5)

  .cc-emoji-grid
    display grid
    grid-template-columns repeat(auto-fill, minmax(2.3rem, 1fr))
    gap .2rem

  .cc-emoji-btn
    display inline-flex
    align-items center
    justify-content center
    width 100%
    height 2.3rem
    padding 0
    border none
    border-radius 10px
    background transparent
    font-family "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif
    font-size 1.25rem
    line-height 1
    cursor pointer
    transition background-color .15s ease, transform .15s ease

    &:hover
      background var(--cc-accent-soft)
      transform scale(1.14)

    &:active
      transform scale(.96)

  .cc-emoji-hint
    margin .5rem 0 0
    font-size .72rem
    line-height 1.5
    color var(--cc-faint)

  .cc-list
    margin-top 1.35rem

  .cc-item
    display flex
    gap .85rem
    padding 1.05rem 1.1rem
    border 1px solid var(--cc-line)
    border-radius 17px
    background var(--cc-field)
    box-shadow 0 4px 14px -12px rgba(23, 45, 33, .1)
    animation cc-rise .42s cubic-bezier(.2, .7, .3, 1) both
    animation-delay var(--cc-delay, 0ms)
    transition border-color .2s ease, box-shadow .2s ease, transform .2s ease

    & + .cc-item
      margin-top .8rem

    &:hover
      border-color rgba(53, 157, 119, .32)
      transform translateY(-1px)
      box-shadow 0 14px 30px -20px rgba(23, 45, 33, .22)

    &.is-new
      border-color rgba(53, 157, 119, .5)
      animation cc-new 1.6s ease

  .cc-body
    flex 1
    min-width 0

  .cc-meta
    display flex
    flex-wrap wrap
    align-items center
    gap .35rem .55rem
    font-size .88rem
    line-height 1.5

  .cc-author
    font-size .93rem
    font-weight 700
    color var(--cc-ink)

  .cc-owner
    padding .05rem .4rem
    border-radius 5px
    background linear-gradient(135deg, #279568, #1e7d54)
    color #fff
    font-size .64rem
    font-weight 600
    line-height 1.5

  .cc-rel
    color var(--cc-faint)
    font-size .74rem
    font-variant-numeric tabular-nums
    white-space nowrap

  .cc-reply-to
    padding .05rem .42rem
    border-radius 6px
    background var(--cc-accent-soft)
    color var(--cc-accent-text)
    font-size .71rem
    font-weight 600
    white-space nowrap

  .cc-reply-btn
    display inline-flex
    align-items center
    gap .25rem
    margin-left auto
    padding .2rem .6rem
    border none
    border-radius 999px
    background transparent
    color var(--cc-muted)
    font-family inherit
    font-size .75rem
    line-height 1.4
    cursor pointer
    transition color .16s ease, background-color .16s ease

    svg
      flex none
      width .8rem
      height .8rem

    &:hover
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-text
    margin .42rem 0 .62rem
    font-size .94rem
    line-height 1.8
    color var(--cc-ink)
    white-space pre-wrap
    overflow-wrap anywhere
    word-break break-word

  .cc-tags
    display flex
    flex-wrap wrap
    align-items center
    gap .38rem

  .cc-tag
    display inline-flex
    align-items center
    gap .28rem
    max-width 100%
    min-height 1.52rem
    padding .1rem .58rem
    border none
    border-radius 999px
    font-size .71rem
    font-weight 500
    line-height 1.45
    font-variant-numeric tabular-nums
    letter-spacing .01em

    svg
      flex none
      width .76rem
      height .76rem
      opacity .85

    &.cc-tag--time
      background var(--cc-tag-time-bg)
      color var(--cc-tag-time-fg)

    &.cc-tag--loc
      background var(--cc-tag-loc-bg)
      color var(--cc-tag-loc-fg)

    &.cc-tag--dev
      background var(--cc-tag-dev-bg)
      color var(--cc-tag-dev-fg)

    &.is-muted
      opacity .75

  .cc-replies
    margin-top .85rem
    padding .6rem .9rem .65rem
    border-left 3px solid rgba(53, 157, 119, .32)
    border-radius 0 14px 14px 0
    background var(--cc-reply-bg)

  .cc-reply
    display flex
    gap .65rem
    padding .6rem 0

    &:first-child
      padding-top .15rem

    &:last-child
      padding-bottom .1rem

    & + .cc-reply
      border-top 1px solid var(--cc-line)

    &.is-new
      animation cc-new 1.6s ease

    .cc-author
      font-size .86rem

    .cc-text
      margin .32rem 0 .48rem
      font-size .9rem
      line-height 1.75

    .cc-reply-btn
      font-size .72rem
      padding .15rem .5rem

    .cc-tag
      min-height 1.44rem
      font-size .68rem
      padding .08rem .5rem

  .cc-reply-body
    flex 1
    min-width 0

  .cc-state
    padding 2.2rem 1rem
    border 1px dashed var(--cc-line)
    border-radius 16px
    text-align center
    font-size .86rem
    color var(--cc-muted)
    background var(--cc-soft)

    p
      margin 0

  .cc-empty-icon
    display block
    margin-bottom .45rem
    font-size 1.6rem

  .cc-skeleton
    display flex
    flex-direction column
    gap .75rem

  .cc-skeleton-item
    display flex
    gap .85rem
    padding 1.05rem 1.1rem
    border 1px solid var(--cc-line)
    border-radius 17px

  .cc-skeleton-avatar
    flex none
    width 2.35rem
    height 2.35rem
    border-radius 50%

  .cc-skeleton-body
    flex 1
    display flex
    flex-direction column
    gap .55rem
    padding-top .15rem

  .cc-skeleton-line
    display block
    width 100%
    height .62rem
    border-radius 999px

  .cc-skeleton-line--short
    width 32%

  .cc-skeleton-line--mid
    width 68%

  .cc-skeleton-avatar,
  .cc-skeleton-line
    background linear-gradient(90deg, var(--cc-soft) 25%, rgba(53, 157, 119, .12) 45%, var(--cc-soft) 65%)
    background-size 300% 100%
    animation cc-shimmer 1.5s ease-in-out infinite

  .cc-foot
    display flex
    align-items center
    justify-content flex-end
    gap .35rem
    margin 1rem 0 0
    font-size .72rem
    line-height 1.6
    color var(--cc-faint)
    text-align right

    svg
      flex none
      width .82rem
      height .82rem

.cc-emoji-fade-enter-active,
.cc-emoji-fade-leave-active
  transition opacity .16s ease, transform .16s ease

.cc-emoji-fade-enter,
.cc-emoji-fade-leave-to
  opacity 0
  transform translateY(-4px)

@keyframes cc-rise
  0%
    opacity 0
    transform translateY(10px)
  100%
    opacity 1
    transform translateY(0)

@keyframes cc-new
  0%
    background-color rgba(53, 157, 119, .14)
    box-shadow 0 0 0 5px rgba(53, 157, 119, .1)
  100%
    background-color var(--cc-field)
    box-shadow 0 0 0 0 rgba(53, 157, 119, 0)

@keyframes cc-shimmer
  0%
    background-position 100% 0
  100%
    background-position -100% 0

:root.dark .community-comments
  --cc-muted #8ea49b
  --cc-faint #7d9389
  --cc-soft rgba(119, 200, 181, .055)
  --cc-field rgba(255, 255, 255, .035)
  --cc-reply-bg rgba(119, 200, 181, .06)
  --cc-line rgba(173, 204, 191, .14)
  --cc-ring #162124
  --cc-accent-text #8fd8c6
  --cc-accent-soft rgba(119, 200, 181, .12)
  --cc-tag-time-bg rgba(255, 255, 255, .055)
  --cc-tag-time-fg #9cb2a8
  --cc-tag-loc-bg rgba(119, 200, 181, .12)
  --cc-tag-loc-fg #8fd8c6
  --cc-tag-dev-bg rgba(126, 176, 235, .12)
  --cc-tag-dev-fg #9dc5f0

  .cc-card
    background radial-gradient(460px 210px at 97% -8%, rgba(119, 200, 181, .1), transparent 72%), var(--blog-surface, #162124)

  .cc-count
    border-color rgba(119, 200, 181, .25)
    background rgba(119, 200, 181, .1)

  .cc-submit
    box-shadow 0 8px 18px -8px rgba(0, 0, 0, .45)

@media (max-width: 860px)
  .community-comments
    .cc-editor-hint
      display none

@media (max-width: 600px)
  .community-comments
    .cc-card
      padding 1.15rem .95rem 1rem
      border-radius 18px

    .cc-head-icon
      width 2.3rem
      height 2.3rem
      border-radius 12px

      svg
        width 1.2rem
        height 1.2rem

    .cc-title
      font-size 1.08rem

    .cc-form
      padding .8rem .8rem .8rem

    .cc-nick-row
      gap .55rem

    .cc-avatar
      width 2rem
      height 2rem
      font-size .84rem

    .cc-avatar--preview
      width 1.8rem
      height 1.8rem
      font-size .78rem

    .cc-avatar--sm
      width 1.65rem
      height 1.65rem
      font-size .7rem

    .cc-editor-bar
      gap .5rem

    .cc-editor-tools,
    .cc-editor-actions
      gap .45rem

    .cc-counter
      display none

    .cc-submit
      height 2.05rem
      padding 0 .9rem
      font-size .8rem

    .cc-emoji-grid
      grid-template-columns repeat(auto-fill, minmax(2.15rem, 1fr))

    .cc-emoji-tabs
      gap .1rem

    .cc-emoji-tab
      padding 0 .45rem
      font-size .72rem

    .cc-item
      gap .65rem
      padding .9rem .85rem
      border-radius 15px

    .cc-replies
      margin-top .7rem
      padding .55rem .7rem .6rem

    .cc-reply
      gap .55rem

    .cc-tag
      font-size .67rem
      padding .08rem .5rem

    .cc-reply-btn
      padding .15rem .4rem

    .cc-foot
      justify-content flex-start
      text-align left

@media (prefers-reduced-motion: reduce)
  .community-comments
    .cc-item,
    .cc-reply,
    .cc-submit,
    .cc-emoji-btn,
    .cc-avatar
      transition none
      animation none

    .cc-skeleton-avatar,
    .cc-skeleton-line
      animation none
</style>
