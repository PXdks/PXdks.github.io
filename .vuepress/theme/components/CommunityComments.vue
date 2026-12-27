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
        <div class="cc-head-left">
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
        </div>
        <button
          type="button"
          class="cc-refresh-btn"
          :class="{ 'is-spinning': refreshing }"
          :disabled="loading || refreshing"
          title="刷新评论列表"
          @click="refreshComments"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M13.6 8a5.6 5.6 0 1 1-1.65-3.95M13.8 2.6v2.9h-2.9"/></svg>
          <span>{{ refreshing ? '刷新中' : '刷新' }}</span>
        </button>
      </header>

      <form class="cc-form cc-composer" :class="{ 'is-replying': !!replyTo }" @submit.prevent="submit">
        <transition name="cc-slide">
          <div v-if="replyTo" class="cc-replying">
            <div class="cc-replying-main">
              <span class="cc-replying-text">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 4V1.5L1.5 6.5 7 11.5V9c3 0 5.5.8 7 3 .2-4.4-2-7.6-7-8Z"/></svg>
                正在回复 <strong>@{{ replyTo.nick }}</strong>
              </span>
              <p v-if="replyTo.snippet" class="cc-replying-quote">{{ replyTo.snippet }}</p>
            </div>
            <button type="button" class="cc-reply-cancel" aria-label="取消回复" @click="cancelReply">✕</button>
          </div>
        </transition>

        <div class="cc-nick-row" :class="{ 'is-error': nickError }">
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
          <button type="button" class="cc-nick-dice" title="随机生成一个昵称" aria-label="随机生成昵称" :disabled="submitting" @click="randomNick">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M3 2.5h10A1.5 1.5 0 0 1 14.5 4v8a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12V4A1.5 1.5 0 0 1 3 2.5Z"/><path fill="currentColor" d="M4.7 4.4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm6.6 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM8 6.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm-3.3 2.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm6.6 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>
          </button>
          <span class="cc-nick-badge">{{ nick.trim() ? '游客 · 已填写' : '游客身份' }}</span>
        </div>

        <transition name="cc-slide">
          <div v-if="draftNotice" class="cc-draft-note">
            <span>已恢复上次未发送的草稿，可继续编辑</span>
            <button type="button" class="cc-draft-discard" @click="discardDraft">丢弃草稿</button>
          </div>
        </transition>

        <div ref="emojiArea" class="cc-editor-area">
          <textarea
            v-show="!previewMode"
            ref="editor"
            v-model="content"
            class="cc-input cc-content"
            rows="3"
            maxlength="2000"
            placeholder="友善评论，温暖彼此… 支持 **加粗**、*斜体*、`代码`、> 引用与 emoji（Ctrl+Enter 发送）"
            aria-label="评论内容"
            :disabled="submitting"
            @keydown="onEditorKeydown"
            @input="onEditorInput"
          ></textarea>

          <div v-if="previewMode" class="cc-preview-pane" aria-label="评论实时预览">
            <p v-if="!content.trim()" class="cc-preview-empty">输入内容后，这里会实时展示排版效果 ✨</p>
            <cc-rich-text v-else :text="content" class="cc-preview-text" />
          </div>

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
              <button
                v-for="em in quickEmojis"
                :key="'q' + em"
                type="button"
                class="cc-quick-emo"
                :title="'直接插入 ' + em"
                :aria-label="'快捷插入表情 ' + em"
                @click="insertEmoji(em)"
              >{{ em }}</button>
              <span class="cc-tool-sep" aria-hidden="true"></span>
              <button
                type="button"
                class="cc-md-btn cc-md-btn--bold"
                title="加粗 (**文字**) · Ctrl+B"
                aria-label="加粗选中文字"
                @click="wrapSelection('**', '**', '加粗文字')"
              >B</button>
              <button
                type="button"
                class="cc-md-btn"
                title="行内代码 (`code`)"
                aria-label="插入行内代码"
                @click="wrapSelection('`', '`', 'code')"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9 3l-2 10"/></svg>
              </button>
              <button
                type="button"
                class="cc-md-btn"
                title="插入链接 · Ctrl+K"
                aria-label="插入链接"
                @click="wrapSelection('[', '](https://)', '链接文字')"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M6.5 9.5a3 3 0 0 0 4.24 0l2-2a3 3 0 1 0-4.24-4.24l-.7.7M9.5 6.5a3 3 0 0 0-4.24 0l-2 2a3 3 0 1 0 4.24 4.24l.7-.7"/></svg>
              </button>
              <div class="cc-format-wrap">
                <button
                  type="button"
                  class="cc-md-btn cc-format-toggle"
                  :class="{ 'is-open': formatOpen }"
                  title="更多排版：斜体、删除线、引用、列表"
                  aria-label="更多排版"
                  :aria-expanded="formatOpen ? 'true' : 'false'"
                  @click.stop="formatOpen = !formatOpen; emojiOpen = false"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M10.5 3h-7M12 8H4m6 5H3M13 4l2 1-2 1"/></svg>
                  <span class="cc-format-label">排版</span>
                </button>
                <transition name="cc-emoji-fade">
                  <div v-if="formatOpen" class="cc-format-menu" role="menu" aria-label="更多排版" @click.stop>
                    <button type="button" role="menuitem" @click="wrapSelection('*', '*', '斜体文字'); formatOpen = false">
                      <span class="cc-fmt-ico cc-fmt-em">I</span><span>斜体</span><kbd>Ctrl+I</kbd>
                    </button>
                    <button type="button" role="menuitem" @click="wrapSelection('~~', '~~', '删除线文字'); formatOpen = false">
                      <span class="cc-fmt-ico cc-fmt-del">S</span><span>删除线</span><kbd>~~</kbd>
                    </button>
                    <button type="button" role="menuitem" @click="prefixLines('&gt; ')">
                      <span class="cc-fmt-ico">&gt;</span><span>引用块（可切换）</span><kbd>&gt;</kbd>
                    </button>
                    <button type="button" role="menuitem" @click="prefixLines('- ')">
                      <span class="cc-fmt-ico">•</span><span>列表（可切换）</span><kbd>-</kbd>
                    </button>
                    <button type="button" role="menuitem" @click="insertCodeBlock">
                      <span class="cc-fmt-ico">&lt;/&gt;</span><span>代码块（多行）</span><kbd>```</kbd>
                    </button>
                    <button type="button" role="menuitem" @click="insertHr">
                      <span class="cc-fmt-ico">—</span><span>分割线</span><kbd>---</kbd>
                    </button>
                  </div>
                </transition>
              </div>
              <span class="cc-editor-hint">支持加粗、代码、引用</span>
            </div>
            <div class="cc-editor-actions">
              <span v-if="content.trim()" class="cc-draft-status">{{ draftSaved ? '草稿已存' : '保存中…' }}</span>
              <button
                v-if="content"
                type="button"
                class="cc-clear-btn"
                title="清空当前输入（可在弹出的提示中撤销）"
                @click="clearContentWithUndo"
              >清空</button>
              <button
                type="button"
                class="cc-preview-btn"
                :class="{ 'is-active': previewMode }"
                :aria-pressed="previewMode ? 'true' : 'false'"
                title="实时预览评论排版"
                @click="previewMode = !previewMode; formatOpen = false"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 3C4.5 3 1.6 5.1.3 8c1.3 2.9 4.2 5 7.7 5s6.4-2.1 7.7-5c-1.3-2.9-4.2-5-7.7-5Zm0 8.4A3.4 3.4 0 1 1 8 4.6a3.4 3.4 0 0 1 0 6.8Zm0-1.5a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8Z"/></svg>
                <span>{{ previewMode ? '继续编辑' : '预览' }}</span>
              </button>
              <span class="cc-counter" :class="{ 'is-near': content.length >= 1800 && content.length <= 2000, 'is-over': content.length > 2000 }">{{ content.length }} / 2000</span>
              <button
                type="submit"
                class="cc-submit"
                :disabled="submitting || !nick.trim() || !content.trim() || content.length > 2000"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M14.4 1.6a.75.75 0 0 0-.8-.13L1.7 6.8a.75.75 0 0 0 .06 1.39l4.1 1.55 1.55 4.1a.75.75 0 0 0 1.39.06l5.33-11.9a.75.75 0 0 0-.23-.4ZM5.9 8.5l6.4-3.7-4.4 6.4-.5-1.5-1.5-1.2Z"/></svg>
                <span>{{ submitting ? '提交中…' : (replyTo ? '发表回复' : '发表评论') }}</span>
              </button>
            </div>
          </div>

          <div v-if="mentionOpen && mentionCandidates.length" class="cc-mention-pop" role="listbox" aria-label="提及评论里的用户" @click.stop>
            <div class="cc-mention-head">
              <span>提及评论里的人</span>
              <span class="cc-mention-keys">↑↓ 选择 · Enter 插入 · Esc 关闭</span>
            </div>
            <div class="cc-mention-list">
              <button
                v-for="(name, mi) in mentionCandidates"
                :key="'m-' + name"
                type="button"
                class="cc-mention-item"
                :class="{ 'is-active': mi === mentionIndex }"
                role="option"
                :aria-selected="mi === mentionIndex ? 'true' : 'false'"
                @mouseenter="mentionIndex = mi"
                @click="selectMention(name)"
              >
                <span class="cc-mention-av" :style="avatarStyle(name)" aria-hidden="true">{{ avatar(name) }}</span>
                <span class="cc-mention-name">{{ name }}</span>
              </button>
            </div>
          </div>

          <transition name="cc-emoji-fade">
            <div v-if="emojiOpen" class="cc-emoji-panel" role="dialog" aria-label="选择表情" @click.stop>
              <label class="cc-emoji-search">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M11 6.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Zm-1.1 3.6L13.5 13.5"/></svg>
                <input
                  v-model="emojiQuery"
                  type="text"
                  maxlength="20"
                  placeholder="搜索表情：笑、心、火、赞、猫、ok…"
                  aria-label="搜索表情"
                >
                <button v-if="emojiQuery" type="button" class="cc-emoji-search-clear" aria-label="清空表情搜索" @click="emojiQuery = ''">✕</button>
              </label>
              <div v-if="!emojiQuery.trim()" class="cc-emoji-tabs" role="tablist">
                <button
                  v-for="(group, gi) in emojiTabs"
                  :key="group.key"
                  type="button"
                  role="tab"
                  class="cc-emoji-tab"
                  :class="{ 'is-active': gi === emojiTab }"
                  :aria-selected="gi === emojiTab ? 'true' : 'false'"
                  @click="emojiTab = gi"
                ><span class="cc-tab-ico" aria-hidden="true">{{ group.icon }}</span>{{ group.label }}</button>
              </div>
              <p v-if="emojiQuery.trim()" class="cc-emoji-result-tip">
                {{ activeEmojis.length ? '找到 ' + activeEmojis.length + ' 个相关表情' : '没有找到相关表情，换个关键词试试' }}
              </p>
              <div v-if="activeEmojis.length" class="cc-emoji-grid" role="tabpanel">
                <button
                  v-for="emoji in activeEmojis"
                  :key="emoji"
                  type="button"
                  class="cc-emoji-btn"
                  :aria-label="'插入表情 ' + emoji"
                  @click="insertEmoji(emoji)"
                >{{ emoji }}</button>
              </div>
              <p class="cc-emoji-hint">点击插入到光标处 · 支持中文关键词搜索 · 常用表情自动排进「最近」</p>
            </div>
          </transition>
        </div>

        <p v-if="formError" class="cc-form-error" role="alert">{{ formError }}</p>
      </form>

      <div v-if="!loading && comments.length" class="cc-toolbar">
        <label class="cc-search">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M11 6.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Zm-1.1 3.6L13.5 13.5"/></svg>
          <input
            v-model="searchQuery"
            class="cc-search-input"
            type="text"
            maxlength="60"
            placeholder="搜索昵称或评论内容…"
            aria-label="搜索评论"
          >
          <button v-if="searchQuery" type="button" class="cc-search-clear" aria-label="清空搜索" @click="searchQuery = ''">✕</button>
        </label>
        <button
          type="button"
          class="cc-author-filter"
          :class="{ 'is-active': onlyAuthor }"
          :aria-pressed="onlyAuthor ? 'true' : 'false'"
          title="只显示站长本人发表的评论"
          @click="onlyAuthor = !onlyAuthor"
        >只看作者</button>
        <button
          v-if="myCommentIds.length || onlyMine"
          type="button"
          class="cc-author-filter cc-mine-filter"
          :class="{ 'is-active': onlyMine }"
          :aria-pressed="onlyMine ? 'true' : 'false'"
          title="只显示你在本台设备上发表过的评论"
          @click="onlyMine = !onlyMine"
        >只看我的</button>
        <div class="cc-sort" role="group" aria-label="评论排序">
          <button
            type="button"
            class="cc-sort-btn"
            :class="{ 'is-active': sortOrder === 'asc' }"
            :aria-pressed="sortOrder === 'asc' ? 'true' : 'false'"
            @click="sortOrder = 'asc'"
          >最早</button>
          <button
            type="button"
            class="cc-sort-btn"
            :class="{ 'is-active': sortOrder === 'desc' }"
            :aria-pressed="sortOrder === 'desc' ? 'true' : 'false'"
            @click="sortOrder = 'desc'"
          >最新</button>
          <button
            type="button"
            class="cc-sort-btn"
            :class="{ 'is-active': sortOrder === 'hot' }"
            :aria-pressed="sortOrder === 'hot' ? 'true' : 'false'"
            @click="sortOrder = 'hot'"
          >最热</button>
        </div>
        <button type="button" class="cc-goto-compose" title="回到上方编辑框写评论" @click="focusComposer">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M10.7 2.3a1.7 1.7 0 0 1 2.4 0l.6.6a1.7 1.7 0 0 1 0 2.4L6.9 14.1l-3.8.6.6-3.8 7-7ZM2 3.2h4a.7.7 0 0 1 0 1.4H3.5v8h8v-2.5a.7.7 0 1 1 1.4 0V13c0 .6-.4 1-1 1h-9a1 1 0 0 1-1-1V4c0-.5.4-1 1-1Z" opacity=".85" transform="translate(0 -1) scale(.92)"/></svg>
          <span>写评论</span>
        </button>
      </div>

      <p v-if="!loading && hasFilter && comments.length" class="cc-filter-summary">
        <template v-if="filterNick">只看「{{ filterNick }}」 · </template>筛选出 {{ tree.length }} 条主评论<template v-if="visibleReplyCount"> · {{ visibleReplyCount }} 条回复</template>
        <button type="button" class="cc-link" @click="clearFilters">清除筛选</button>
      </p>

      <div v-if="!loading && replyCount > 0" class="cc-subbar">
        <span class="cc-subbar-info">共 {{ replyCount }} 条楼中楼回复<template v-if="hasFilter">（当前筛选范围）</template></span>
        <button
          type="button"
          class="cc-collapse-all"
          :class="{ 'is-active': allThreadsClosed }"
          :aria-pressed="allThreadsClosed ? 'true' : 'false'"
          title="一键收起或展开所有楼中楼回复"
          @click="toggleAllThreads"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M4 5.5h8M4 10.5h8M7 3 5 1M9 3 11 1M7 13l-2 2M9 13l2 2"/></svg>
          <span>{{ allThreadsClosed ? '展开全部讨论' : '收起全部讨论' }}</span>
        </button>
      </div>

      <transition name="cc-fade">
        <div v-if="newCommentIds.length" class="cc-new-banner" role="status">
          <span class="cc-new-dot" aria-hidden="true"></span>
          <span class="cc-new-text">刚刚收到 {{ newCommentIds.length }} 条新评论</span>
          <button type="button" class="cc-new-jump" @click="jumpToComment(newCommentIds[0])">查看第一条 →</button>
          <button type="button" class="cc-new-close" aria-label="关闭新评论提示" @click="dismissNewBanner">✕</button>
        </div>
      </transition>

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
          <div class="cc-empty-art" aria-hidden="true">
            <svg viewBox="0 0 64 64"><path fill="rgba(53,157,119,.12)" d="M32 8c-13.8 0-25 9-25 20 0 6.3 3.2 12 8.2 15.7-.3 2.5-1.4 5.4-3.5 7.9-.5.6 0 1.5.7 1.4 4.5-.4 8.6-2.2 11-3.6 2.8.8 5.7 1.2 8.6 1.2 13.8 0 25-9 25-20S45.8 8 32 8Z"/><path fill="#35a977" d="M24 27.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm8 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm8 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path fill="none" stroke="#35a977" stroke-linecap="round" stroke-width="2.2" d="M26 35.5c1.8 1.8 3.9 2.6 6 2.6s4.2-.8 6-2.6"/></svg>
          </div>
          <template v-if="hasFilter">
            <p class="cc-empty-title">没有符合条件的评论</p>
            <p class="cc-empty-sub">换个关键词试试，或者清除筛选条件看看全部</p>
            <button type="button" class="cc-sofa-btn" @click="clearFilters">清除筛选</button>
          </template>
          <template v-else>
            <p class="cc-empty-title">还没有人留言，沙发还空着</p>
            <p class="cc-empty-sub">写下第一条想法，和大家打个招呼吧</p>
            <button type="button" class="cc-sofa-btn" @click="focusComposer">来抢沙发</button>
          </template>
        </div>

        <template v-else>
          <article
            v-for="(item, idx) in displayTree"
            :id="'cc-' + item.id"
            :key="item.id"
            class="cc-item"
            :class="{ 'is-new': item.id === newId, 'is-anchor': anchorId === item.id, 'is-fresh': newCommentIds.includes(item.id) }"
            :style="{ '--cc-delay': Math.min(idx * 45, 270) + 'ms' }"
          >
            <div class="cc-avatar" :style="avatarStyle(item.nick)" aria-hidden="true">{{ avatar(item.nick) }}</div>
            <div class="cc-body">
              <div class="cc-meta">
                <span
                  class="cc-author cc-author--filter"
                  :class="{ 'is-filtering': filterNick === item.nick }"
                  role="button"
                  tabindex="0"
                  :title="'点击只看 ' + item.nick + ' 的发言（再次点击取消）'"
                  @click="filterByNick(item.nick)"
                  @keydown.enter="filterByNick(item.nick)"
                >{{ item.nick }}</span>
                <span v-if="isAuthor(item.nick)" class="cc-owner">作者</span>
                <span v-else-if="isMine(item.id)" class="cc-mine-badge" title="你在本台设备上发表的评论">我</span>
                <span v-if="hotCommentIds.includes(item.id)" class="cc-hot-badge" title="人气热评（点赞数 ≥5 的前 3 条主评论）">🔥 热评</span>
                <span class="cc-rel" :title="fullTime(item.createdAt)">{{ relativeTime(item.createdAt) }}</span>
                <div class="cc-meta-actions">
                  <span
                    v-if="floorMap[item.id]"
                    class="cc-floor"
                    :title="'第 ' + floorMap[item.id] + ' 楼 · 点击复制本楼链接'"
                    role="button"
                    tabindex="0"
                    @click="copyLink(item)"
                    @keydown.enter="copyLink(item)"
                  >#{{ floorMap[item.id] }}</span>
                  <button
                    type="button"
                    class="cc-like-btn"
                    :class="{ 'is-liked': item.liked, 'is-pop': popIds.includes(item.id) }"
                    :aria-pressed="item.liked ? 'true' : 'false'"
                    :title="item.liked ? '取消点赞' : '点个赞'"
                    @click="toggleLike(item)"
                  >
                    <svg v-if="item.liked" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 13.6s-5.6-3.4-5.6-7.4C2.4 4.2 4 3 5.7 3c1 0 1.9.5 2.3 1.3C8.4 3.5 9.3 3 10.3 3 12 3 13.6 4.2 13.6 6.2c0 4-5.6 7.4-5.6 7.4Z"/></svg>
                    <svg v-else viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M8 13.2 7.1 12.4C4 9.8 2.4 7.9 2.4 5.8c0-1.6 1.2-2.8 2.8-2.8 1 0 1.9.5 2.8 1.4.9-.9 1.8-1.4 2.8-1.4 1.6 0 2.8 1.2 2.8 2.8 0 2.1-1.6 4-4.7 6.6L8 13.2Z"/></svg>
                    <span>{{ item.likes > 0 ? item.likes : '赞' }}</span>
                  </button>
                  <button type="button" class="cc-reply-btn" :aria-label="'回复 ' + item.nick" @click="startReply(item)">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 4V1.5L1.5 6.5 7 11.5V9c3 0 5.5.8 7 3 .2-4.4-2-7.6-7-8Z"/></svg>
                    回复
                  </button>
                  <div class="cc-more-wrap">
                    <button
                      type="button"
                      class="cc-menu-toggle"
                      :aria-label="'更多操作：' + item.nick"
                      :aria-expanded="menuFor === item.id ? 'true' : 'false'"
                      title="复制、引用等更多操作"
                      @click.stop="toggleMenu(item.id)"
                    >
                      <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3.5 6.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.5 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.5 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z"/></svg>
                    </button>
                    <transition name="cc-emoji-fade">
                      <div v-if="menuFor === item.id" class="cc-menu-pop" role="menu" @click.stop>
                        <button type="button" role="menuitem" @click="quoteComment(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 3h5v2H3.5v2H7v3H2V3Zm7 0h5v2h-3.5v2H14v3H9V3Z" opacity=".9" transform="scale(1)"/></svg>
                          引用回复
                        </button>
                        <button type="button" role="menuitem" @click="copyComment(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 1.5h7A1.5 1.5 0 0 1 13.5 3v8A1.5 1.5 0 0 1 12 12.5H5A1.5 1.5 0 0 1 3.5 11V3A1.5 1.5 0 0 1 5 1.5ZM5 3v8h7V3H5ZM2.5 5H2v8.5A1.5 1.5 0 0 0 3.5 15H11v-.5H3.5A.5.5 0 0 1 3 14V5h-.5Z"/></svg>
                          复制正文
                        </button>
                        <button type="button" role="menuitem" @click="copyLink(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d="M6.5 9.5a2.8 2.8 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.6.6M9.5 6.5a2.8 2.8 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.6-.6"/></svg>
                          复制评论链接
                        </button>
                      </div>
                    </transition>
                  </div>
                </div>
              </div>
              <cc-rich-text
                :text="item.content"
                class="cc-text"
                :class="{ 'is-collapsed': needsFold(item.content) && !expandedIds.includes(item.id), 'cc-text--emoji-only': isEmojiOnlyContent(item.content) }"
              />
              <button v-if="needsFold(item.content)" type="button" class="cc-more-btn" @click="toggleExpand(item.id)">
                {{ expandedIds.includes(item.id) ? '收起' : '展开全文' }}
              </button>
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
                  <svg v-if="isMobileDevice(item.device)" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.75 1.5h6.5c.83 0 1.5.67 1.5 1.5v10c0 .83-.67 1.5-1.5 1.5h-6.5c-.83 0-1.5-.67-1.5-1.5V3c0-.83.67-1.5 1.5-1.5Zm.25 1.5v9.5h6V3h-6Zm2.25 8.25h1.5v1h-1.5v-1Z"/></svg>
                  <svg v-else viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1.75 2.5h12.5c.41 0 .75.34.75.75v7.5c0 .41-.34.75-.75.75H9.5v1.25h2.25a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5H6.5V11.5H1.75a.75.75 0 0 1-.75-.75v-7.5c0-.41.34-.75.75-.75Zm.75 1.5v6h11v-6h-11Z"/></svg>
                  {{ deviceText(item.device) }}
                </span>
              </div>

              <button
                v-if="isThreadClosed(item) && item.replies.length"
                type="button"
                class="cc-thread-collapsed-bar"
                @click="toggleThreadCollapsed(item.id)"
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 4 9.5 8 5 12V4Z"/></svg>
                <span>本楼有 {{ item.replies.length }} 条讨论已收起，点击展开</span>
              </button>

              <div v-if="!isThreadClosed(item) && visibleReplies(item).length" class="cc-replies">
                <article
                  v-for="reply in visibleReplies(item)"
                  :id="'cc-' + reply.id"
                  :key="reply.id"
                  class="cc-reply"
                  :class="{ 'is-new': reply.id === newId, 'is-anchor': anchorId === reply.id, 'is-fresh': newCommentIds.includes(reply.id) }"
                >
                  <div class="cc-avatar cc-avatar--sm" :style="avatarStyle(reply.nick)" aria-hidden="true">{{ avatar(reply.nick) }}</div>
                  <div class="cc-reply-body">
                    <div class="cc-meta">
                      <span
                        class="cc-author cc-author--filter"
                        :class="{ 'is-filtering': filterNick === reply.nick }"
                        role="button"
                        tabindex="0"
                        :title="'点击只看 ' + reply.nick + ' 的发言（再次点击取消）'"
                        @click="filterByNick(reply.nick)"
                        @keydown.enter="filterByNick(reply.nick)"
                      >{{ reply.nick }}</span>
                      <span v-if="isAuthor(reply.nick)" class="cc-owner">作者</span>
                      <span v-else-if="isMine(reply.id)" class="cc-mine-badge" title="你在本台设备上发表的评论">我</span>
                      <button
                        v-if="reply.replyToNick"
                        type="button"
                        class="cc-reply-to"
                        :title="'回复 ' + reply.replyToNick + '：悬停预览原评论，点击跳转定位'"
                        :aria-label="'回复 ' + reply.replyToNick + '，点击定位原评论'"
                        @click="jumpToComment(reply.parentId)"
                        @mouseenter="showRefPreview($event, reply)"
                        @mouseleave="hideRefPreview"
                        @focus="showRefPreview($event, reply)"
                        @blur="hideRefPreview"
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6.5 4 3 7.5l3.5 3.5V9c2.5 0 4.5.6 6.5 2.5-.2-3.8-1.8-6.5-6.5-6.7V4Z"/></svg>
                        <span>{{ reply.replyToNick }}</span>
                      </button>
                      <span class="cc-rel" :title="fullTime(reply.createdAt)">{{ relativeTime(reply.createdAt) }}</span>
                      <div class="cc-meta-actions">
                        <button
                          type="button"
                          class="cc-like-btn cc-like-btn--sm"
                          :class="{ 'is-liked': reply.liked, 'is-pop': popIds.includes(reply.id) }"
                          :aria-pressed="reply.liked ? 'true' : 'false'"
                          :title="reply.liked ? '取消点赞' : '点个赞'"
                          @click="toggleLike(reply)"
                        >
                          <svg v-if="reply.liked" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 13.6s-5.6-3.4-5.6-7.4C2.4 4.2 4 3 5.7 3c1 0 1.9.5 2.3 1.3C8.4 3.5 9.3 3 10.3 3 12 3 13.6 4.2 13.6 6.2c0 4-5.6 7.4-5.6 7.4Z"/></svg>
                          <svg v-else viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M8 13.2 7.1 12.4C4 9.8 2.4 7.9 2.4 5.8c0-1.6 1.2-2.8 2.8-2.8 1 0 1.9.5 2.8 1.4.9-.9 1.8-1.4 2.8-1.4 1.6 0 2.8 1.2 2.8 2.8 0 2.1-1.6 4-4.7 6.6L8 13.2Z"/></svg>
                          <span>{{ reply.likes > 0 ? reply.likes : '赞' }}</span>
                        </button>
                        <button type="button" class="cc-reply-btn" :aria-label="'回复 ' + reply.nick" @click="startReply(reply)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7 4V1.5L1.5 6.5 7 11.5V9c3 0 5.5.8 7 3 .2-4.4-2-7.6-7-8Z"/></svg>
                          回复
                        </button>
                        <div class="cc-more-wrap">
                          <button
                            type="button"
                            class="cc-menu-toggle"
                            :aria-label="'更多操作：' + reply.nick"
                            :aria-expanded="menuFor === reply.id ? 'true' : 'false'"
                            title="复制、引用等更多操作"
                            @click.stop="toggleMenu(reply.id)"
                          >
                            <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3.5 6.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.5 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.5 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z"/></svg>
                          </button>
                          <transition name="cc-emoji-fade">
                            <div v-if="menuFor === reply.id" class="cc-menu-pop" role="menu" @click.stop>
                              <button type="button" role="menuitem" @click="quoteComment(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 3h5v2H3.5v2H7v3H2V3Zm7 0h5v2h-3.5v2H14v3H9V3Z"/></svg>
                                引用回复
                              </button>
                              <button type="button" role="menuitem" @click="copyComment(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 1.5h7A1.5 1.5 0 0 1 13.5 3v8A1.5 1.5 0 0 1 12 12.5H5A1.5 1.5 0 0 1 3.5 11V3A1.5 1.5 0 0 1 5 1.5ZM5 3v8h7V3H5ZM2.5 5H2v8.5A1.5 1.5 0 0 0 3.5 15H11v-.5H3.5A.5.5 0 0 1 3 14V5h-.5Z"/></svg>
                                复制正文
                              </button>
                              <button type="button" role="menuitem" @click="copyLink(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d="M6.5 9.5a2.8 2.8 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.6.6M9.5 6.5a2.8 2.8 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.6-.6"/></svg>
                                复制评论链接
                              </button>
                            </div>
                          </transition>
                        </div>
                      </div>
                    </div>
                    <cc-rich-text
                      :text="reply.content"
                      class="cc-text"
                      :class="{ 'is-collapsed': needsFold(reply.content) && !expandedIds.includes(reply.id), 'cc-text--emoji-only': isEmojiOnlyContent(reply.content) }"
                    />
                    <button v-if="needsFold(reply.content)" type="button" class="cc-more-btn" @click="toggleExpand(reply.id)">
                      {{ expandedIds.includes(reply.id) ? '收起' : '展开全文' }}
                    </button>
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
                        <svg v-if="isMobileDevice(reply.device)" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.75 1.5h6.5c.83 0 1.5.67 1.5 1.5v10c0 .83-.67 1.5-1.5 1.5h-6.5c-.83 0-1.5-.67-1.5-1.5V3c0-.83.67-1.5 1.5-1.5Zm.25 1.5v9.5h6V3h-6Zm2.25 8.25h1.5v1h-1.5v-1Z"/></svg>
                        <svg v-else viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1.75 2.5h12.5c.41 0 .75.34.75.75v7.5c0 .41-.34.75-.75.75H9.5v1.25h2.25a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5H6.5V11.5H1.75a.75.75 0 0 1-.75-.75v-7.5c0-.41.34-.75.75-.75Zm.75 1.5v6h11v-6h-11Z"/></svg>
                        {{ deviceText(reply.device) }}
                      </span>
                    </div>
                  </div>
                </article>
                <button
                  v-if="!isThreadClosed(item) && item.replies.length > 3"
                  type="button"
                  class="cc-thread-toggle"
                  @click="toggleThread(item.id)"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true" :style="{ transform: isThreadOpen(item) ? 'rotate(180deg)' : 'none' }"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M4 6l4 4 4-4"/></svg>
                  {{ isThreadOpen(item) ? '收起回复' : ('展开其余 ' + (item.replies.length - 3) + ' 条回复') }}
                </button>
              </div>
            </div>
          </article>
        </template>
      </div>

      <div v-if="!loading && !hasFilter && tree.length > visibleLimit" class="cc-load-more-wrap">
        <button type="button" class="cc-load-more-btn" @click="loadMoreRoots">
          加载更多评论（剩余 {{ tree.length - visibleLimit }} 条）
        </button>
        <span class="cc-load-more-hint">已显示 {{ visibleLimit }} / {{ tree.length }} 条主评论</span>
      </div>

      <p v-if="!loading && comments.length" class="cc-foot">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 5.5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 7Zm0-3.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>
        归属地为 IP 大致位置仅供参考 · Ctrl/⌘+Enter 发送 · 点楼层号复制链接
      </p>
    </section>

    <transition name="cc-float-slide">
      <div v-if="floatBarVisible" class="cc-float-bar" role="region" aria-label="悬浮评论工具栏">
        <label class="cc-float-search">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M11 6.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Zm-1.1 3.6L13.5 13.5"/></svg>
          <input v-model="searchQuery" type="text" maxlength="60" placeholder="搜索评论…" aria-label="悬浮搜索评论">
          <button v-if="searchQuery" type="button" aria-label="清空搜索" @click="searchQuery = ''">✕</button>
        </label>
        <div class="cc-sort cc-float-sort" role="group" aria-label="评论排序">
          <button type="button" class="cc-sort-btn" :class="{ 'is-active': sortOrder === 'asc' }" @click="sortOrder = 'asc'">最早</button>
          <button type="button" class="cc-sort-btn" :class="{ 'is-active': sortOrder === 'desc' }" @click="sortOrder = 'desc'">最新</button>
          <button type="button" class="cc-sort-btn" :class="{ 'is-active': sortOrder === 'hot' }" @click="sortOrder = 'hot'">最热</button>
        </div>
        <button type="button" class="cc-goto-compose" title="回到上方编辑框写评论" @click="focusComposer">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M10.7 2.3a1.7 1.7 0 0 1 2.4 0l.6.6a1.7 1.7 0 0 1 0 2.4L6.9 14.1l-3.8.6.6-3.8 7-7Z"/></svg>
          <span>写评论</span>
        </button>
        <button type="button" class="cc-float-close" aria-label="关闭悬浮工具栏" title="本次不再显示" @click="dismissFloatBar">✕</button>
      </div>
    </transition>

    <div
      v-if="refPreview && refPreview.target"
      class="cc-ref-pop"
      :style="{ left: refPreview.left + 'px', top: refPreview.top + 'px' }"
      role="tooltip"
      aria-hidden="true"
    >
      <div class="cc-ref-pop-head">
        <span class="cc-ref-pop-label">回复 {{ refPreview.reply.nick }} 的对象</span>
        <span class="cc-ref-pop-time">{{ relativeTime(refPreview.target.createdAt) }}</span>
      </div>
      <div class="cc-ref-pop-body">
        <span class="cc-ref-pop-av" :style="avatarStyle(refPreview.target.nick)">{{ avatar(refPreview.target.nick) }}</span>
        <div class="cc-ref-pop-text">
          <strong>{{ refPreview.target.nick }}</strong>
          <p>{{ refPreview.snippet }}</p>
        </div>
      </div>
      <div class="cc-ref-pop-foot">点击 @ 胶囊可跳转到这条评论</div>
    </div>

    <transition name="cc-fade">
      <div v-if="toast" class="cc-toast" :class="{ 'cc-toast--action': toastUndo }" role="status">
        <span>{{ toast }}</span>
        <button v-if="toastUndo" type="button" class="cc-toast-undo" @click="undoClearContent">撤销</button>
      </div>
    </transition>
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
import { fetchCommunity, postComment, toggleCommentLike } from '@theme/helpers/communityApi'
import GiscusComments from '@theme/components/GiscusComments.vue'
import CcRichText, { isEmojiOnly } from '@theme/components/CcRichText.js'

const NICK_KEY = 'pxdks-blog-nick'
const RECENT_EMOJI_KEY = 'pxdks-cc-recent-emojis'
const DEFAULT_RECENT_EMOJIS = ['😄', '👍', '❤️', '🎉', '😂', '🔥', '✨', '🤔', '🙏', '🥰', '💡', '🚀']
const QUICK_EMOJIS = ['😄', '👍', '🎉']
const DRAFT_PREFIX = 'pxdks-blog-draft:'
const MY_COMMENTS_KEY = 'pxdks-cc-my-comments'
const NICK_POOL = ['晚风', '青柠', '星河', '拾光', '山月', '云间', '听雪', '微光', '木白', '南枝', '半夏', '清野', '眠鹿', '知夏']

// 表情中文 / 拼音 / 英文关键词映射，用于表情面板搜索（按组展开合并，单个表情可命中多组词）
const EMOJI_KEYWORD_GROUPS = [
  ['笑 开心 快乐 高兴 微笑 哈哈 嘿嘿 smile happy laugh xiao kaixin', '😀 😄 😁 😊'],
  ['笑哭 爆笑 眼泪 哈哈哈 太好笑 rofl lol laugh', '😂 🤣'],
  ['可爱 萌 害羞 脸红包 乖巧 cute love shy', '😊 🥰 ☺️ 🥺'],
  ['天使 乖巧 纯洁 angel', '😇'],
  ['微笑 平静 淡定 smile calm', '🙂 😌'],
  ['眨眼 调皮 俏皮 wink', '😉 😋'],
  ['爱心 喜欢 心动 爱慕 花痴 love heart xihuan', '😍 🥰 😘'],
  ['亲亲 飞吻 kiss', '😘'],
  ['鬼脸 调皮 吐舌 恶搞 silly joke', '😜 🤪'],
  ['思考 嗯 想 疑惑 疑问 think hmm', '🤔'],
  ['拥抱 抱抱 hug', '🤗'],
  ['偷笑 捂嘴 憋笑 oops', '🤭'],
  ['得意 坏笑 斜眼 smirk', '😏'],
  ['睡觉 困 晚安 sleep zzz', '😴 😪'],
  ['流汗 尴尬 汗颜 苦笑 sweat awkward', '😅 😬'],
  ['哭 大哭 伤心 难过 泪 cry sad ku', '😭 😢'],
  ['委屈 可怜 求求 pleading', '🥺'],
  ['生气 怒 火大 angry', '😤 😡'],
  ['震惊 吓 惊恐 害怕 shock wow', '😱'],
  ['爆炸 脑子 震惊 mind blown', '🤯'],
  ['庆祝 派对 狂欢 party', '🥳'],
  ['星星眼 崇拜 哇 awesome star', '🤩'],
  ['酷 墨镜 帅 cool', '😎'],
  ['倒脸 反转 无语 sike', '🙃'],
  ['敬礼 收到 ok 没问题 salute roger', '🫡 👌'],
  ['沉默 无语 闭嘴 speechless', '😶'],
  ['翻白眼 白眼 鄙视 roll eyes', '🙄'],
  ['赞 好 棒 厉害 顶 不错 thumbs up good zan', '👍'],
  ['踩 差 不好 thumbs down no', '👎'],
  ['胜利 耶 剪刀手 victory yeah', '✌️'],
  ['幸运 祈祷 加油 luck cross', '🤞'],
  ['摇滚 金属 rock', '🤟'],
  ['打电话 联系 call', '🤙'],
  ['鼓掌 鼓掌 掌声 clap', '👏'],
  ['欢呼 万岁 庆祝 hooray', '🙌'],
  ['拜托 谢谢 感谢 求 祈祷 thanks please', '🙏'],
  ['握手 合作 成交 deal', '🤝'],
  ['加油 强壮 力量 肌肉 strong muscle', '💪'],
  ['挥手 你好 再见 hi hello bye wave', '👋'],
  ['比心 爱你 heart finger', '🫶'],
  ['看 眼睛 围观 look eyes', '👀'],
  ['写 记录 write', '✍️'],
  ['张开 拥抱 open', '👐'],
  ['鞠躬 道歉 拜 bow', '🙇'],
  ['红 心 爱心 爱情 love red', '❤️ 💕 💞 💓'],
  ['橙 橙心 orange', '🧡'],
  ['黄 黄心 yellow', '💛'],
  ['绿 绿心 green', '💚'],
  ['蓝 蓝心 blue', '💙'],
  ['紫 紫心 purple', '💜'],
  ['黑 黑心 black', '🖤'],
  ['白 白心 white', '🤍'],
  ['心碎 伤心 失恋 broken', '💔'],
  ['满分 一百 100 厉害 perfect', '💯'],
  ['闪 星光 亮晶晶 魔法 sparkle', '✨'],
  ['火 热 燃 热门 fire hot huo', '🔥'],
  ['庆祝 彩带 撒花 恭喜 party congrats', '🎉 🎊'],
  ['星 星星 star', '⭐ 🌟'],
  ['彩虹 彩虹屁 rainbow', '🌈'],
  ['猫 猫咪 cat mao', '🐱'],
  ['狗 狗狗 dog gou', '🐶'],
  ['老鼠 mouse', '🐭'],
  ['仓鼠 hamster', '🐹'],
  ['兔子 兔兔 rabbit', '🐰'],
  ['狐狸 fox', '🦊'],
  ['熊 bear', '🐻'],
  ['熊猫 panda', '🐼'],
  ['考拉 koala', '🐨'],
  ['老虎 tiger', '🐯'],
  ['狮子 lion', '🦁'],
  ['青蛙 蛙 frog', '🐸'],
  ['猴子 monkey', '🐵'],
  ['企鹅 penguin', '🐧'],
  ['鸟 bird', '🐦'],
  ['独角兽 unicorn', '🦄'],
  ['蜜蜂 bee', '🐝'],
  ['乌龟 turtle', '🐢'],
  ['海豚 dolphin', '🐬'],
  ['鲸鱼 whale', '🐳'],
  ['樱花 花 春天 sakura flower', '🌸'],
  ['四叶草 幸运 lucky clover', '🍀'],
  ['草 叶子 植物 leaf', '🌿 🍃'],
  ['月亮 晚安 moon', '🌙'],
  ['太阳 晴天 sun', '☀️'],
  ['苹果 apple', '🍎'],
  ['橘子 橙子 orange', '🍊'],
  ['柠檬 lemon', '🍋'],
  ['西瓜 watermelon', '🍉'],
  ['草莓 strawberry', '🍓'],
  ['葡萄 grape', '🍇'],
  ['桃子 peach', '🍑'],
  ['樱桃 cherry', '🍒'],
  ['汉堡 burger', '🍔'],
  ['薯条 fries', '🍟'],
  ['披萨 披萨 pizza', '🍕'],
  ['热狗 hotdog', '🌭'],
  ['面条 拉面 noodle', '🍜'],
  ['米饭 饭 rice', '🍚'],
  ['寿司 sushi', '🍣'],
  ['蛋糕 生日 cake', '🍰'],
  ['甜甜圈 donut', '🍩'],
  ['饼干 cookie', '🍪'],
  ['咖啡 美式 coffee', '☕'],
  ['茶 喝茶 tea', '🍵'],
  ['奶茶 milktea', '🧋'],
  ['饮料 可乐 drink', '🥤'],
  ['啤酒 干杯 喝酒 beer cheers', '🍺 🍻'],
  ['对 正确 完成 勾 是的 yes ok correct check', '✅'],
  ['错 错误 叉 no wrong', '❌'],
  ['警告 注意 warning', '⚠️'],
  ['问题 疑问 问号 question', '❓'],
  ['感叹 重要 注意 exclamation', '❗'],
  ['灯泡 想法 灵感 idea bulb', '💡'],
  ['图钉 置顶 pin', '📌'],
  ['书 阅读 book read', '📖'],
  ['笔记 记录 memo note', '📝'],
  ['铅笔 编辑 edit pencil', '✏️'],
  ['对话 评论 留言 comment chat', '💬'],
  ['火箭 起飞 冲 launch rocket', '🚀'],
  ['目标 靶心 target goal', '🎯'],
  ['奖杯 冠军 第一 win trophy', '🏆'],
  ['礼物 送礼 gift', '🎁'],
  ['音乐 音符 music', '🎵 🎶'],
  ['相机 拍照 photo camera', '📷'],
  ['电脑 显示器 pc computer', '🖥️'],
  ['手机 phone mobile', '📱'],
  ['键盘 keyboard', '⌨️'],
  ['地球 网络 world web', '🌐'],
  ['锁 安全 lock', '🔒'],
  ['铃 通知 bell', '🔔']
]

function buildEmojiKwMap (groups) {
  const map = {}
  groups.forEach(g => {
    g.list.forEach(em => {
      if (!map[em]) map[em] = (g.label + ' ')
    })
  })
  EMOJI_KEYWORD_GROUPS.forEach(([kw, chars]) => {
    chars.split(' ').forEach(em => {
      if (!em) return
      map[em] = (map[em] || '') + kw.toLowerCase() + ' '
    })
  })
  return map
}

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
  components: { GiscusComments, CcRichText },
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
      sortOrder: 'asc',
      previewMode: false,
      expandedIds: [],
      refreshing: false,
      floatBarVisible: false,
      floatBarDismissed: false,
      effectiveApiBase: '',
      searchQuery: '',
      onlyAuthor: false,
      formatOpen: false,
      menuFor: '',
      openThreads: [],
      closedThreads: [],
      visibleLimit: 8,
      newCommentIds: [],
      refPreview: null,
      toastUndo: false,
      lastCleared: null,
      anchorId: '',
      popIds: [],
      likeBusy: {},
      toast: '',
      recentEmojis: DEFAULT_RECENT_EMOJIS.slice(),
      draftNotice: false,
      draftSaved: false,
      suppressDraft: false,
      quickEmojis: QUICK_EMOJIS.slice(),
      emojiOpen: false,
      emojiTab: 0,
      emojiQuery: '',
      onlyMine: false,
      myCommentIds: [],
      nickError: false,
      filterNick: '',
      mentionOpen: false,
      mentionQuery: '',
      mentionIndex: 0,
      mentionStart: -1,
      emojiGroups: [
        {
          key: 'face',
          icon: '😊',
          label: '表情',
          list: ['😀', '😄', '😁', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😜', '🤪', '🤔', '🤗', '🤭', '😏', '😌', '😴', '😪', '😅', '😭', '😢', '😤', '😡', '🥺', '😱', '🤯', '🥳', '🤩', '😎', '🙃', '🫡', '😶', '🙄', '😬']
        },
        {
          key: 'hand',
          icon: '👍',
          label: '手势',
          list: ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤙', '👏', '🙌', '🙏', '🤝', '💪', '👋', '🫶', '👀', '✍️', '👐', '🙇']
        },
        {
          key: 'heart',
          icon: '❤️',
          label: '氛围',
          list: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💞', '💓', '💔', '💯', '✨', '🔥', '🎉', '🎊', '⭐', '🌟', '🌈']
        },
        {
          key: 'nature',
          icon: '🐱',
          label: '动物',
          list: ['🐱', '🐶', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🐧', '🐦', '🦄', '🐝', '🐢', '🐬', '🐳', '🌸', '🍀', '🌿', '🍃', '🌙', '☀️']
        },
        {
          key: 'food',
          icon: '🍉',
          label: '美食',
          list: ['🍎', '🍊', '🍋', '🍉', '🍓', '🍇', '🍑', '🍒', '🍔', '🍟', '🍕', '🌭', '🍜', '🍚', '🍣', '🍰', '🍩', '🍪', '☕', '🍵', '🧋', '🥤', '🍺', '🍻']
        },
        {
          key: 'object',
          icon: '✨',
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
      const cc = (this.$themeConfig && this.$themeConfig.commentConfig) || {}
      // 本地预览时优先连本机 server/community.js（支持尚未部署上线的新接口）
      if (typeof window !== 'undefined' && /^(127\.0\.0\.1|localhost)$/.test(window.location.hostname) && cc.localApiBase) {
        return cc.localApiBase
      }
      return cc.apiBase || ''
    },
    remoteApiBase () {
      const cc = (this.$themeConfig && this.$themeConfig.commentConfig) || {}
      return cc.apiBase || ''
    },
    baseUrl () {
      return this.effectiveApiBase || this.apiBase
    },
    hasFilter () {
      return !!this.searchQuery.trim() || this.onlyAuthor || this.onlyMine || !!this.filterNick
    },
    hotCommentIds () {
      return buildTree(this.comments)
        .filter(r => (Number(r.likes) || 0) >= 5)
        .sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0))
        .slice(0, 3)
        .map(r => r.id)
    },
    mentionCandidates () {
      const q = this.mentionQuery.trim().toLowerCase()
      const selfNick = this.nick.trim()
      const ordered = this.comments.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const seen = new Set()
      const out = []
      for (let i = 0; i < ordered.length; i++) {
        const name = String(ordered[i].nick || '').trim()
        if (!name || name === selfNick || seen.has(name)) continue
        if (q && name.toLowerCase().indexOf(q) === -1) continue
        seen.add(name)
        out.push(name)
        if (out.length >= 6) break
      }
      return out
    },
    emojiTabs () {
      return [{ key: 'recent', icon: '🕒', label: '最近', list: this.recentEmojis }].concat(this.emojiGroups)
    },
    tree () {
      const roots = buildTree(this.comments)
      const q = this.searchQuery.trim().toLowerCase()
      let out = roots
      if (q || this.onlyAuthor || this.onlyMine || this.filterNick) {
        out = roots
          .map(root => {
            const rootMatch = this.matchesItem(root, q)
            const replies = rootMatch ? root.replies : root.replies.filter(r => this.matchesItem(r, q))
            return Object.assign({}, root, { replies })
          })
          .filter(root => this.matchesItem(root, q) || root.replies.length > 0)
      }
      if (this.sortOrder === 'desc') return out.slice().reverse()
      if (this.sortOrder === 'hot') {
        return out.slice().sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0) || String(a.createdAt).localeCompare(String(b.createdAt)))
      }
      return out
    },
    visibleReplyCount () {
      return this.tree.reduce((sum, r) => sum + r.replies.length, 0)
    },
    floorMap () {
      // 楼层号固定按发表时间从早到晚编排，切换「最早/最新/最热」时楼层不变
      const map = {}
      buildTree(this.comments).forEach((root, idx) => { map[root.id] = idx + 1 })
      return map
    },
    replyCount () {
      return this.comments.filter(c => c.parentId).length
    },
    activeEmojis () {
      const q = this.emojiQuery.trim().toLowerCase()
      if (q) {
        const all = []
        const seen = new Set()
        this.emojiGroups.forEach(g => g.list.forEach(em => {
          if (!seen.has(em)) { seen.add(em); all.push(em) }
        }))
        const kwMap = this._emojiKwMap || {}
        return all.filter(em => em.toLowerCase() === q || (kwMap[em] && kwMap[em].indexOf(q) !== -1)).slice(0, 72)
      }
      const group = this.emojiTabs[this.emojiTab] || this.emojiTabs[0]
      return group ? group.list : []
    },
    displayTree () {
      if (this.hasFilter) return this.tree
      return this.tree.slice(0, this.visibleLimit)
    },
    allThreadsClosed () {
      const rootsWithReplies = buildTree(this.comments).filter(r => r.replies.length > 0)
      return rootsWithReplies.length > 0 && rootsWithReplies.every(r => this.closedThreads.includes(r.id))
    }
  },
  created () {
    this._emojiKwMap = buildEmojiKwMap(this.emojiGroups)
  },
  watch: {
    nick (val) {
      if (this.nickError && val.trim()) this.nickError = false
    },
    '$route.path' (to, from) {
      if (to !== from) {
        if (this.content.trim()) this.saveDraftNow(from)
        if (this.isShowComments) this.resetAndLoad()
      }
    },
    content () {
      this.$nextTick(() => this.autoGrowEditor())
      if (this.suppressDraft) return
      this.draftNotice = false
      this.draftSaved = false
      clearTimeout(this.draftTimer)
      this.draftTimer = setTimeout(() => this.saveDraftNow(), 350)
    },
    previewMode (val) {
      if (!val) this.$nextTick(() => this.autoGrowEditor())
    },
    isShowComments (val) {
      if (val && !this.loaded) this.loadComments()
    }
  },
  mounted () {
    try {
      this.nick = localStorage.getItem(NICK_KEY) || ''
      const savedRecent = JSON.parse(localStorage.getItem(RECENT_EMOJI_KEY) || 'null')
      if (Array.isArray(savedRecent) && savedRecent.length) this.recentEmojis = savedRecent.slice(0, 18)
      const savedMine = JSON.parse(localStorage.getItem(MY_COMMENTS_KEY) || '[]')
      if (Array.isArray(savedMine)) this.myCommentIds = savedMine.filter(id => typeof id === 'string' && id)
    } catch (error) {
      this.nick = this.nick || ''
    }
    this.restoreDraft()
    this.$nextTick(() => this.autoGrowEditor())
    document.addEventListener('click', this.handleDocClick)
    document.addEventListener('keydown', this.handleDocKeydown)
    window.addEventListener('hashchange', this.checkHashAnchor)
    window.addEventListener('scroll', this.onWindowScroll, { passive: true })
    window.addEventListener('resize', this.onWindowScroll)
    if (this.isShowComments) this.loadComments()
  },
  beforeDestroy () {
    document.removeEventListener('click', this.handleDocClick)
    document.removeEventListener('keydown', this.handleDocKeydown)
    window.removeEventListener('hashchange', this.checkHashAnchor)
    window.removeEventListener('scroll', this.onWindowScroll)
    window.removeEventListener('resize', this.onWindowScroll)
    clearTimeout(this.draftTimer)
    clearTimeout(this.toastTimer)
    clearTimeout(this.refTimer)
    clearTimeout(this.anchorTimer)
    this.loadToken = (this.loadToken || 0) + 1
  },
  methods: {
    handleDocClick (event) {
      const target = event.target
      if (target && typeof target.closest === 'function') {
        if (!target.closest('.cc-emoji-panel') && !target.closest('.cc-emoji-toggle') && !target.closest('.cc-quick-emo')) this.emojiOpen = false
        if (!target.closest('.cc-format-wrap')) this.formatOpen = false
        if (!target.closest('.cc-more-wrap')) this.menuFor = ''
        if (!target.closest('.cc-mention-pop') && !target.closest('.cc-content')) this.mentionOpen = false
      }
    },
    handleDocKeydown (e) {
      if (e.key !== 'Escape') return
      this.mentionOpen = false
      this.emojiOpen = false
      this.formatOpen = false
      this.menuFor = ''
      this.refPreview = null
    },
    isThreadClosed (item) {
      return this.closedThreads.includes(item.id)
    },
    toggleThreadCollapsed (id) {
      const i = this.closedThreads.indexOf(id)
      if (i >= 0) this.closedThreads.splice(i, 1)
      else {
        this.closedThreads.push(id)
        const ti = this.openThreads.indexOf(id)
        if (ti >= 0) this.openThreads.splice(ti, 1)
      }
    },
    toggleAllThreads () {
      const rootsWithReplies = buildTree(this.comments).filter(r => r.replies.length > 0).map(r => r.id)
      if (!rootsWithReplies.length) return
      if (this.allThreadsClosed) {
        this.closedThreads = []
        this.openThreads = Array.from(new Set(this.openThreads.concat(rootsWithReplies)))
        this.showToast('已展开全部讨论')
      } else {
        this.closedThreads = rootsWithReplies.slice()
        this.openThreads = []
        this.showToast('已收起楼中楼回复，只看主楼')
      }
    },
    loadMoreRoots () {
      this.visibleLimit += 8
      this.$nextTick(() => this.updateFloatBar())
    },
    dismissNewBanner () {
      this.newCommentIds = []
    },
    revealComment (target) {
      if (!target) return null
      const byId = new Map(this.comments.map(c => [c.id, c]))
      let root = byId.get(target.id)
      const seen = new Set()
      while (root && root.parentId && byId.has(root.parentId) && !seen.has(root.id)) {
        seen.add(root.id)
        root = byId.get(root.parentId)
      }
      const rootId = root ? root.id : target.id
      const closedIdx = this.closedThreads.indexOf(rootId)
      if (closedIdx >= 0) this.closedThreads.splice(closedIdx, 1)
      if (target.parentId) this.ensureThreadOpen(target)
      if (this.hasFilter) {
        const visibleInFilter = this.tree.some(r => r.id === target.id || r.replies.some(reply => reply.id === target.id))
        if (!visibleInFilter) this.clearFilters()
      }
      let ordered = buildTree(this.comments)
      if (this.sortOrder === 'desc') ordered = ordered.slice().reverse()
      else if (this.sortOrder === 'hot') ordered = ordered.slice().sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0) || String(a.createdAt).localeCompare(String(b.createdAt)))
      const rootIdx = ordered.findIndex(r => r.id === rootId)
      if (rootIdx >= this.visibleLimit) this.visibleLimit = rootIdx + 1
      return rootId
    },
    jumpToComment (id) {
      this.refPreview = null
      if (!id) return
      const target = this.comments.find(c => c.id === id)
      if (!target) {
        this.showToast('未找到对应的原评论')
        return
      }
      this.revealComment(target)
      this.$nextTick(() => {
        const el = document.getElementById('cc-' + id)
        if (!el) return
        this.anchorId = id
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        clearTimeout(this.anchorTimer)
        this.anchorTimer = setTimeout(() => { if (this.anchorId === id) this.anchorId = '' }, 3800)
      })
    },
    showRefPreview (e, reply) {
      clearTimeout(this.refTimer)
      const target = reply && reply.parentId ? this.comments.find(c => c.id === reply.parentId) : null
      if (!target || !e || !e.currentTarget) return
      const rect = e.currentTarget.getBoundingClientRect()
      const popW = Math.min(310, window.innerWidth - 24)
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - popW - 12))
      // 上方空间足够优先放上方，避免遮挡下面的回复；否则放下方
      const popH = 168
      let top = rect.top - popH - 8
      if (top < 72) top = rect.bottom + 8
      if (top + popH > window.innerHeight - 12) top = Math.max(72, window.innerHeight - popH - 12)
      const plain = this.displayContent(target.content).replace(/\s+/g, ' ').trim()
      this.refPreview = {
        reply,
        target,
        snippet: plain.length > 88 ? plain.slice(0, 88) + '…' : plain,
        left,
        top
      }
    },
    hideRefPreview () {
      clearTimeout(this.refTimer)
      this.refTimer = setTimeout(() => { this.refPreview = null }, 80)
    },
    toggleMenu (id) {
      this.menuFor = this.menuFor === id ? '' : id
      this.formatOpen = false
    },
    isMine (id) {
      return !!id && this.myCommentIds.includes(id)
    },
    matchesItem (item, q) {
      if (this.onlyAuthor && !this.isAuthor(item.nick)) return false
      if (this.onlyMine && !this.isMine(item.id)) return false
      if (this.filterNick && String(item.nick || '').trim() !== this.filterNick) return false
      if (q) {
        const hay = (String(item.nick || '') + ' ' + String(item.content || '')).toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    },
    clearFilters () {
      this.searchQuery = ''
      this.onlyAuthor = false
      this.onlyMine = false
      this.filterNick = ''
    },
    filterByNick (nick) {
      const name = String(nick || '').trim()
      if (!name) return
      this.filterNick = this.filterNick === name ? '' : name
      this.menuFor = ''
      this.$nextTick(() => this.updateFloatBar())
    },
    autoGrowEditor () {
      const el = this.$refs.editor
      if (!el || this.previewMode) return
      try {
        el.style.height = 'auto'
        const h = Math.min(Math.max(el.scrollHeight || 92, 92), 340)
        el.style.height = h + 'px'
      } catch (e) {}
    },
    onEditorInput () {
      this.updateMentionState()
    },
    updateMentionState () {
      const editor = this.$refs.editor
      if (!editor || this.previewMode) {
        this.mentionOpen = false
        return
      }
      const caret = editor.selectionStart
      const before = (this.content || '').slice(0, caret)
      const atIdx = before.lastIndexOf('@')
      if (atIdx < 0 || (atIdx > 0 && /[a-zA-Z0-9_.-]/.test(before[atIdx - 1]))) {
        // 邮箱等英文单词内部的 @ 不触发；中文、空白、标点或行首后的 @ 正常触发
        this.mentionOpen = false
        return
      }
      const partial = before.slice(atIdx + 1)
      if (/\s/.test(partial) || partial.length > 16) {
        this.mentionOpen = false
        return
      }
      this.mentionStart = atIdx
      this.mentionQuery = partial
      if (!this.mentionOpen || this.mentionIndex >= this.mentionCandidates.length) this.mentionIndex = 0
      this.mentionOpen = true
    },
    selectMention (name) {
      if (!name) return
      const editor = this.$refs.editor
      const content = this.content || ''
      const end = editor && typeof editor.selectionStart === 'number' ? editor.selectionStart : content.length
      const start = this.mentionStart >= 0 && this.mentionStart < end ? this.mentionStart : Math.max(0, end - 1)
      const insert = '@' + name + ' '
      this.content = content.slice(0, start) + insert + content.slice(end)
      this.mentionOpen = false
      this.mentionQuery = ''
      this.mentionStart = -1
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        const pos = start + insert.length
        try { editor.setSelectionRange(pos, pos) } catch (e) {}
      })
    },
    randomNick () {
      const pool = NICK_POOL.filter(n => !this.nick || this.nick.indexOf(n) !== 0)
      const base = (pool.length ? pool : NICK_POOL)[Math.floor(Math.random() * (pool.length || NICK_POOL.length))]
      this.nick = base + String(Math.floor(10 + Math.random() * 89))
      this.nickError = false
      this.formError = ''
    },
    insertCodeBlock () {
      this.formatOpen = false
      if (this.previewMode) this.previewMode = false
      const content = this.content || ''
      const editor = this.$refs.editor
      const start = editor && typeof editor.selectionStart === 'number' ? Math.min(editor.selectionStart, content.length) : content.length
      const end = editor && typeof editor.selectionEnd === 'number' ? Math.min(editor.selectionEnd, content.length) : content.length
      const selected = content.slice(start, end) || '在这里粘贴代码'
      const beforePad = start > 0 && !content.slice(0, start).endsWith('\n') ? '\n\n' : ''
      const afterPad = end < content.length && !content.slice(end).startsWith('\n') ? '\n\n' : '\n'
      const open = beforePad + '```\n'
      const close = '\n```' + afterPad
      const insert = open + selected + close
      if (content.length - (end - start) + insert.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      this.formError = ''
      this.content = content.slice(0, start) + insert + content.slice(end)
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        try {
          const innerStart = start + open.length
          editor.setSelectionRange(innerStart, innerStart + selected.length)
        } catch (e) {}
      })
    },
    dismissFloatBar () {
      this.floatBarDismissed = true
      this.floatBarVisible = false
    },
    onWindowScroll () {
      if (this.scrollTicking) return
      this.scrollTicking = true
      const raf = typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame.bind(window) : fn => setTimeout(fn, 50)
      raf(() => {
        this.scrollTicking = false
        this.updateFloatBar()
      })
    },
    updateFloatBar () {
      if (this.fallback || this.loading || !this.comments.length || this.floatBarDismissed || !this.$el || !this.$el.querySelector) {
        this.floatBarVisible = false
        return
      }
      const toolbar = this.$el.querySelector('.cc-toolbar')
      const list = this.$el.querySelector('.cc-list')
      if (!toolbar || !list) {
        this.floatBarVisible = false
        return
      }
      const tRect = toolbar.getBoundingClientRect()
      const lRect = list.getBoundingClientRect()
      // 原位工具条已滚过顶栏下方，且评论区还没读到末尾时显示悬浮快捷栏
      this.floatBarVisible = tRect.bottom < 76 && lRect.bottom > 160
    },
    visibleReplies (item) {
      const list = item.replies || []
      if (this.isThreadClosed(item)) return []
      if (this.hasFilter || this.isThreadOpen(item)) return list
      return list.slice(0, 3)
    },
    isThreadOpen (item) {
      return this.openThreads.includes(item.id) || this.hasFilter
    },
    toggleThread (id) {
      const i = this.openThreads.indexOf(id)
      if (i >= 0) this.openThreads.splice(i, 1)
      else this.openThreads.push(id)
    },
    ensureThreadOpen (comment) {
      if (!comment || !comment.parentId) return
      const byId = new Map(this.comments.map(c => [c.id, c]))
      let cur = byId.get(comment.parentId)
      const seen = new Set()
      while (cur && cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
        seen.add(cur.id)
        cur = byId.get(cur.parentId)
      }
      const rootId = cur ? cur.id : comment.parentId
      if (!this.openThreads.includes(rootId)) this.openThreads.push(rootId)
    },
    toggleEmoji () {
      this.emojiOpen = !this.emojiOpen
      if (this.emojiOpen) {
        this.emojiQuery = ''
        this.formatOpen = false
        this.menuFor = ''
        if (this.previewMode) this.previewMode = false
      }
    },
    showToast (text, withUndo) {
      clearTimeout(this.toastTimer)
      this.toast = text
      this.toastUndo = !!withUndo
      this.toastTimer = setTimeout(() => { this.toast = ''; this.toastUndo = false }, withUndo ? 5200 : 2200)
    },
    clearContentWithUndo () {
      if (!this.content) return
      this.lastCleared = { content: this.content, replyTo: this.replyTo ? Object.assign({}, this.replyTo) : null }
      this.suppressDraft = true
      this.content = ''
      this.draftNotice = false
      this.draftSaved = false
      try { localStorage.removeItem(this.draftKey(this.pagePath)) } catch (e) {}
      this.$nextTick(() => { this.suppressDraft = false })
      this.showToast('已清空输入框', true)
    },
    undoClearContent () {
      if (this.lastCleared) {
        this.suppressDraft = true
        this.content = this.lastCleared.content
        this.replyTo = this.lastCleared.replyTo
        this.$nextTick(() => { this.suppressDraft = false })
      }
      clearTimeout(this.toastTimer)
      this.toast = ''
      this.toastUndo = false
      const editor = this.$refs.editor
      if (editor && editor.focus) editor.focus()
      this.showToast('已恢复刚才的内容')
    },
    draftKey (path) {
      return DRAFT_PREFIX + (path || this.pagePath)
    },
    saveDraftNow (path) {
      clearTimeout(this.draftTimer)
      try {
        const key = this.draftKey(path)
        if (this.content && this.content.trim()) {
          localStorage.setItem(key, this.content)
          if (!path || path === this.pagePath) this.draftSaved = true
        } else {
          localStorage.removeItem(key)
          if (!path || path === this.pagePath) this.draftSaved = false
        }
      } catch (error) {
        // localStorage 不可用时忽略草稿保存
      }
    },
    restoreDraft () {
      try {
        const saved = localStorage.getItem(this.draftKey(this.pagePath))
        if (saved && saved.trim()) {
          this.suppressDraft = true
          this.content = saved
          this.draftNotice = true
          this.draftSaved = true
          this.$nextTick(() => { this.suppressDraft = false })
        }
      } catch (error) {
        // 忽略读取失败
      }
    },
    discardDraft () {
      this.clearContentWithUndo()
      this.draftNotice = false
    },
    async copyText (text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch (error) {
        // 继续走 execCommand 兜底
      }
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        return ok
      } catch (error) {
        return false
      }
    },
    async copyComment (item) {
      this.menuFor = ''
      const ok = await this.copyText(this.displayContent(item.content))
      this.showToast(ok ? '已复制评论正文' : '复制失败，请手动选中复制')
    },
    async copyLink (item) {
      this.menuFor = ''
      const url = window.location.origin + window.location.pathname + '#cc-' + item.id
      const ok = await this.copyText(url)
      this.showToast(ok ? '已复制本楼直达链接' : '复制失败：' + url)
    },
    quoteComment (item) {
      this.menuFor = ''
      this.quoteTextIntoEditor(item)
      this.startReply(item)
    },
    quoteTextIntoEditor (item) {
      const plain = this.displayContent(item.content).replace(/\s+/g, ' ').trim()
      const snippet = plain.length > 64 ? plain.slice(0, 64) + '…' : plain
      const quote = '> @' + item.nick + '：' + snippet + '\n'
      if (!this.content.includes(quote.trim())) {
        this.content = quote + (this.content ? '\n' + this.content.replace(/^\n+/, '') : '')
      }
      this.previewMode = false
      this.$nextTick(() => {
        const editor = this.$refs.editor
        if (editor && editor.setSelectionRange) {
          try { editor.setSelectionRange(quote.length, quote.length) } catch (e) {}
        }
      })
    },
    checkHashAnchor () {
      const hash = (window.location.hash || '').trim()
      if (!hash.startsWith('#cc-')) return
      const id = hash.slice(4)
      const target = this.comments.find(c => c.id === id)
      if (target) this.revealComment(target)
      this.$nextTick(() => {
        const el = document.getElementById('cc-' + id)
        if (el) {
          this.anchorId = id
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
          clearTimeout(this.anchorTimer)
          this.anchorTimer = setTimeout(() => { if (this.anchorId === id) this.anchorId = '' }, 4200)
        }
      })
    },
    wrapSelection (before, after, placeholder) {
      this.formatOpen = false
      const editor = this.$refs.editor
      if (this.previewMode) this.previewMode = false
      const content = this.content || ''
      const start = editor && typeof editor.selectionStart === 'number'
        ? Math.min(editor.selectionStart, content.length)
        : content.length
      const end = editor && typeof editor.selectionEnd === 'number'
        ? Math.min(editor.selectionEnd, content.length)
        : content.length
      const selected = content.slice(start, end) || placeholder
      const insert = before + selected + after
      if (content.length - (end - start) + insert.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      this.formError = ''
      this.content = content.slice(0, start) + insert + content.slice(end)
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        try {
          if (end > start) {
            // 有选中文本时选中包裹后的内文，方便继续修改
            editor.setSelectionRange(start + before.length, start + before.length + selected.length)
          } else {
            const caret = start + before.length + selected.length
            editor.setSelectionRange(caret, caret)
          }
        } catch (error) {
          // 忽略不支持 setSelectionRange 的环境
        }
      })
    },
    prefixLines (prefix) {
      this.formatOpen = false
      if (this.previewMode) this.previewMode = false
      const editor = this.$refs.editor
      const content = this.content || ''
      const start = editor && typeof editor.selectionStart === 'number'
        ? Math.min(editor.selectionStart, content.length)
        : content.length
      const end = editor && typeof editor.selectionEnd === 'number'
        ? Math.min(editor.selectionEnd, content.length)
        : content.length
      const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1
      const nextNewline = content.indexOf('\n', end)
      const lineEnd = nextNewline === -1 ? content.length : nextNewline
      const block = content.slice(lineStart, lineEnd)
      const lines = block.split('\n')
      const allPrefixed = lines.every(l => !l.trim() || l.startsWith(prefix))
      const nextBlock = lines.map(l => {
        if (allPrefixed) return l.startsWith(prefix) ? l.slice(prefix.length) : l
        return l.startsWith(prefix) ? l : prefix + l
      }).join('\n')
      if (content.length - block.length + nextBlock.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      this.formError = ''
      this.content = content.slice(0, lineStart) + nextBlock + content.slice(lineEnd)
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        try { editor.setSelectionRange(lineStart, lineStart + nextBlock.length) } catch (e) {}
      })
    },
    insertHr () {
      this.formatOpen = false
      if (this.previewMode) this.previewMode = false
      const content = this.content || ''
      const needLeading = content && !content.endsWith('\n') ? '\n\n' : ''
      const add = needLeading + '---\n\n'
      if (content.length + add.length > 2000) return
      const editor = this.$refs.editor
      const caretPos = editor && typeof editor.selectionStart === 'number' ? editor.selectionStart : content.length
      const pos = editor && document.activeElement === editor ? caretPos : content.length
      this.content = content.slice(0, pos) + add + content.slice(pos)
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        try { editor.setSelectionRange(pos + add.length, pos + add.length) } catch (e) {}
      })
    },
    onEditorKeydown (e) {
      const mod = e.ctrlKey || e.metaKey
      const key = String(e.key || '').toLowerCase()
      if (this.mentionOpen && this.mentionCandidates.length) {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          this.mentionIndex = (this.mentionIndex + 1) % this.mentionCandidates.length
          return
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          this.mentionIndex = (this.mentionIndex - 1 + this.mentionCandidates.length) % this.mentionCandidates.length
          return
        }
        if ((e.key === 'Enter' && !mod) || e.key === 'Tab') {
          e.preventDefault()
          this.selectMention(this.mentionCandidates[this.mentionIndex] || this.mentionCandidates[0])
          return
        }
      }
      if (e.key === 'Escape' && this.mentionOpen) {
        e.preventDefault()
        this.mentionOpen = false
        return
      }
      if (e.key === 'Escape') {
        if (this.emojiOpen) this.emojiOpen = false
        else if (this.formatOpen) this.formatOpen = false
        else if (this.menuFor) this.menuFor = ''
        else if (this.replyTo) this.cancelReply()
        return
      }
      if (mod && e.key === 'Enter') {
        e.preventDefault()
        this.submit()
        return
      }
      if (mod && key === 'b') {
        e.preventDefault()
        this.wrapSelection('**', '**', '加粗文字')
      } else if (mod && key === 'i') {
        e.preventDefault()
        this.wrapSelection('*', '*', '斜体文字')
      } else if (mod && key === 'k') {
        e.preventDefault()
        this.wrapSelection('[', '](https://)', '链接文字')
      }
    },
    isEmojiOnlyContent (text) {
      return isEmojiOnly(text)
    },
    needsFold (text) {
      return String(text || '').length > 320
    },
    toggleExpand (id) {
      const i = this.expandedIds.indexOf(id)
      if (i >= 0) this.expandedIds.splice(i, 1)
      else this.expandedIds.push(id)
    },
    focusComposer () {
      if (this.previewMode) this.previewMode = false
      this.$nextTick(() => {
        const target = (!this.nick.trim() && this.$el.querySelector('.cc-nick')) || this.$refs.editor
        if (target && target.focus) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' })
          target.focus()
        }
      })
    },
    insertEmoji (emoji) {
      const editor = this.$refs.editor
      const content = this.content || ''
      if (content.length + emoji.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      // 记录最近使用，排到「最近」表情最前面
      const nextRecent = [emoji].concat(this.recentEmojis.filter(e => e !== emoji)).slice(0, 18)
      this.recentEmojis = nextRecent
      try { localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(nextRecent)) } catch (e) {}
      this.formError = ''
      const start = editor && typeof editor.selectionStart === 'number' && !this.previewMode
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
      this.suppressDraft = true
      this.content = ''
      this.draftNotice = false
      this.draftSaved = false
      this.restoreDraft()
      this.$nextTick(() => { this.suppressDraft = false })
      this.emojiOpen = false
      this.formatOpen = false
      this.menuFor = ''
      this.mentionOpen = false
      this.previewMode = false
      this.expandedIds = []
      this.openThreads = []
      this.closedThreads = []
      this.visibleLimit = 8
      this.newCommentIds = []
      this.refPreview = null
      this.anchorId = ''
      this.floatBarDismissed = false
      this.floatBarVisible = false
      this.clearFilters()
      this.newId = ''
      this.comments = []
      this.loaded = false
      this.fallback = false
      this.effectiveApiBase = ''
      this.loadComments()
    },
    normalizeComments (list) {
      return list.map(c => Object.assign({}, c, { likes: Number(c.likes) || 0, liked: !!c.liked }))
    },
    async loadComments () {
      if (!this.isShowComments) return
      const token = (this.loadToken = (this.loadToken || 0) + 1)
      this.loading = true
      try {
        const data = await fetchCommunity(this.baseUrl, this.pagePath)
        if (token !== this.loadToken) return
        this.comments = this.normalizeComments(Array.isArray(data.comments) ? data.comments : [])
      this.fallback = false
      this.loaded = true
      this.floatBarDismissed = false
      this.$nextTick(() => {
        this.checkHashAnchor()
        this.updateFloatBar()
      })
      } catch (err) {
        if (token !== this.loadToken) return
        // 本机新接口未启动时，自动退回线上云服务再试一次，避免本地预览直接降级
        if (this.apiBase !== this.remoteApiBase && this.baseUrl !== this.remoteApiBase && this.remoteApiBase) {
          this.effectiveApiBase = this.remoteApiBase
          try {
            const fallbackData = await fetchCommunity(this.baseUrl, this.pagePath)
            if (token !== this.loadToken) return
            this.comments = this.normalizeComments(Array.isArray(fallbackData.comments) ? fallbackData.comments : [])
            this.fallback = false
            this.loaded = true
            return
          } catch (secondErr) {
            if (token !== this.loadToken) return
            this.fallback = true
            this.loaded = true
            return
          } finally {
            if (token === this.loadToken) this.loading = false
          }
        }
        this.fallback = true
        this.loaded = true
      } finally {
        if (token === this.loadToken) this.loading = false
      }
    },
    async refreshComments () {
      if (this.loading || this.refreshing) return
      this.refreshing = true
      try {
        const oldIds = new Set(this.comments.map(c => c.id))
        const data = await fetchCommunity(this.baseUrl, this.pagePath)
        const nextList = this.normalizeComments(Array.isArray(data.comments) ? data.comments : [])
        this.comments = nextList
        this.fallback = false
        const fresh = nextList.filter(c => !oldIds.has(c.id)).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
        if (fresh.length) {
          this.newCommentIds = fresh.map(c => c.id)
          this.showToast('收到 ' + fresh.length + ' 条新评论')
        } else {
          this.newCommentIds = []
          this.showToast('已是最新，暂无新评论')
        }
        this.$nextTick(() => this.updateFloatBar())
      } catch (err) {
        this.showToast('刷新失败，请稍后重试')
      } finally {
        this.refreshing = false
      }
    },
    async toggleLike (item) {
      if (this.likeBusy[item.id]) return
      const prevLikes = Number(item.likes || 0)
      const prevLiked = !!item.liked
      const nextLiked = !prevLiked
      this.$set(this.likeBusy, item.id, true)
      this.updateCommentLike(item.id, prevLikes + (nextLiked ? 1 : -1), nextLiked)
      if (nextLiked) {
        this.popIds = this.popIds.concat(item.id)
        setTimeout(() => { this.popIds = this.popIds.filter(id => id !== item.id) }, 520)
      }
      try {
        const res = await toggleCommentLike(this.baseUrl, this.pagePath, item.id)
        this.updateCommentLike(item.id, Number(res.likes || 0), !!res.liked)
      } catch (err) {
        this.updateCommentLike(item.id, prevLikes, prevLiked)
        this.showToast((err && err.status && err.message) ? err.message : '点赞失败，请检查网络后重试')
      } finally {
        this.$set(this.likeBusy, item.id, false)
      }
    },
    updateCommentLike (id, likes, liked) {
      const target = this.comments.find(c => c.id === id)
      if (target) {
        this.$set(target, 'likes', Math.max(0, likes))
        this.$set(target, 'liked', liked)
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
        this.nickError = true
        this.formError = '请先填写昵称（也可以点昵称旁的骰子随机生成）'
        const nickInput = this.$el && this.$el.querySelector('.cc-nick')
        if (nickInput && nickInput.focus) nickInput.focus()
        return
      }
      this.nickError = false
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
        const data = await postComment(this.baseUrl, this.pagePath, {
          nick,
          content,
          parentId: this.replyTo ? this.replyTo.id : null
        })
        if (!data || !data.comment) throw new Error('服务返回数据异常')
        const saved = Object.assign({}, data.comment, {
          likes: Number(data.comment.likes) || 0,
          liked: !!data.comment.liked
        })
        this.comments = this.comments.concat(saved)
        this.myCommentIds = [saved.id].concat(this.myCommentIds.filter(id => id !== saved.id)).slice(0, 300)
        try { localStorage.setItem(MY_COMMENTS_KEY, JSON.stringify(this.myCommentIds)) } catch (e) {}
        this.suppressDraft = true
        this.content = ''
        this.draftNotice = false
        this.draftSaved = false
        this.$nextTick(() => { this.suppressDraft = false })
        try { localStorage.removeItem(this.draftKey(this.pagePath)) } catch (e) {}
        this.replyTo = null
        this.emojiOpen = false
        this.mentionOpen = false
        this.previewMode = false
        this.newId = data.comment.id
        this.newCommentIds = this.newCommentIds.filter(id => id !== saved.id)
        this.revealComment(saved)
        try {
          localStorage.setItem(NICK_KEY, nick)
        } catch (error) {
          // 存不了昵称不影响发表成功
        }
        this.$nextTick(() => {
          const el = document.getElementById('cc-' + saved.id)
          if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
      this.menuFor = ''
      this.formatOpen = false
      this.previewMode = false
      const plain = this.displayContent(comment.content).replace(/\s+/g, ' ').trim()
      this.replyTo = {
        id: comment.id,
        nick: comment.nick,
        snippet: plain.length > 56 ? plain.slice(0, 56) + '…' : plain
      }
      this.formError = ''
      this.$nextTick(() => {
        const editor = this.$refs.editor
        if (editor && editor.focus) editor.focus()
        if (this.$el && this.$el.querySelector && this.$el.querySelector('.cc-form').scrollIntoView) {
          this.$el.querySelector('.cc-form').scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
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
    contentSegments (text) {
      // 用纯文本分段渲染，把 emoji 片段单独包 span 放大一点（不走 v-html，安全）
      const raw = this.displayContent(text)
      const re = /((?:\p{Extended_Pictographic}|[\u2600-\u27bf])(?:\uFE0F|\u200D(?:\p{Extended_Pictographic}|[\u2600-\u27bf]))*(?:\p{Emoji_Modifier})?)/gu
      const parts = []
      let last = 0
      let m
      while ((m = re.exec(raw)) !== null) {
        if (m.index > last) parts.push({ text: raw.slice(last, m.index), emoji: false })
        parts.push({ text: m[0], emoji: true })
        last = m.index + m[0].length
      }
      if (last < raw.length) parts.push({ text: raw.slice(last), emoji: false })
      return parts.length ? parts : [{ text: raw, emoji: false }]
    },
    isMobileDevice (device) {
      return /手机|Android|iPhone|iPad|iOS|Mobile|HarmonyOS|鸿蒙/i.test(String(device || ''))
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
    justify-content space-between
    flex-wrap wrap
    gap .8rem 1rem
    margin-bottom 1.2rem

  .cc-head-left
    display flex
    align-items center
    min-width 0
    gap .85rem

  .cc-sort
    flex none
    display inline-flex
    align-items center
    padding 3px
    border 1px solid var(--cc-line)
    border-radius 999px
    background var(--cc-soft)

  .cc-sort-btn
    height 1.7rem
    padding 0 .72rem
    border none
    border-radius 999px
    background transparent
    color var(--cc-muted)
    font-family inherit
    font-size .74rem
    font-weight 600
    line-height 1
    cursor pointer
    transition background-color .16s ease, color .16s ease, box-shadow .16s ease

    &:hover
      color var(--cc-accent-text)

    &.is-active
      background var(--cc-field)
      color var(--cc-accent-text)
      box-shadow 0 2px 6px rgba(23, 45, 33, .08)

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
    align-items flex-start
    justify-content space-between
    gap .6rem
    margin-bottom .8rem
    padding .55rem .8rem
    border 1px solid rgba(53, 157, 119, .16)
    border-left 3px solid #35a977
    border-radius 10px
    background var(--cc-accent-soft)
    color var(--cc-accent-text)
    font-size .8rem
    line-height 1.5

    strong
      font-weight 700

  .cc-replying-main
    flex 1
    min-width 0

  .cc-replying-text
    display inline-flex
    align-items center
    gap .35rem

    svg
      flex none
      width .85rem
      height .85rem

  .cc-replying-quote
    margin .25rem 0 0
    color var(--cc-muted)
    font-size .76rem
    line-height 1.5
    overflow hidden
    text-overflow ellipsis
    white-space nowrap

  .cc-reply-cancel
    flex none
    width 1.45rem
    height 1.45rem
    padding 0
    border none
    border-radius 50%
    background transparent
    color var(--cc-muted)
    font-size .75rem
    line-height 1
    cursor pointer

    &:hover
      background rgba(53, 157, 119, .15)
      color var(--cc-accent-text)

  .cc-nick-row
    display flex
    align-items center
    gap .65rem
    padding-bottom .6rem
    border-bottom 1px solid var(--cc-line)

  .cc-nick-badge
    flex none
    padding .16rem .55rem
    border-radius 999px
    background var(--cc-soft)
    color var(--cc-faint)
    font-size .69rem
    line-height 1.5
    white-space nowrap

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
    margin-top .45rem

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
    display inline-flex
    align-items center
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

  .cc-tab-ico
    margin-right .26rem
    font-family "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif
    font-size .82rem
    line-height 1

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

  .cc-inline-emo
    font-family "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif
    font-size 1.14em
    line-height 1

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

.cc-slide-enter-active,
.cc-slide-leave-active
  transition opacity .18s ease, transform .18s ease

.cc-slide-enter,
.cc-slide-leave-to
  opacity 0
  transform translateY(-5px)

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

    .cc-head
      flex-wrap nowrap
      gap .5rem
      margin-bottom 1rem

    .cc-head-left
      gap .6rem
      flex 1

    .cc-count
      height 1.42rem
      padding 0 .48rem
      font-size .67rem

    .cc-sub
      display none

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

    .cc-nick-badge
      display none

    .cc-sort-btn
      height 1.6rem
      padding 0 .58rem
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
      gap .12rem
      justify-content space-between

    .cc-emoji-tab
      flex 1
      justify-content center
      padding 0 .3rem
      font-size .72rem

    .cc-tab-ico
      display none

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

/* ===== 与文章标题块、正文卡片对齐到同一条 940px 居中栅格 ===== */
.page .comments-wrapper.community-comments
  box-sizing border-box !important
  max-width 940px !important
  width auto !important
  margin 1.4rem auto 2.4rem !important
  padding 0 !important

  .comments-wrapper.giscus-wrapper
    box-sizing border-box !important
    max-width none !important
    width 100% !important
    margin 0 !important
    padding 0 !important

.community-comments
  .cc-card
    border-radius 22px
    box-shadow 0 12px 38px rgba(28, 49, 72, .055)

  /* ===== 写作工具条：Markdown 小工具 + 预览开关 ===== */
  .cc-editor-tools,
  .cc-editor-actions
    flex-wrap wrap
    gap .45rem

  .cc-tool-sep
    width 1px
    height 1.1rem
    background var(--cc-line)

  .cc-md-btn
    flex none
    display inline-flex
    align-items center
    justify-content center
    width 2rem
    height 2rem
    padding 0
    border 1px solid var(--cc-line)
    border-radius 9px
    background var(--cc-field)
    color var(--cc-muted)
    font-family Georgia, serif
    font-size .84rem
    font-weight 700
    cursor pointer
    transition border-color .16s ease, color .16s ease, background-color .16s ease

    svg
      width .95rem
      height .95rem

    &:hover
      border-color rgba(53, 157, 119, .38)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-preview-btn
    display inline-flex
    align-items center
    gap .28rem
    height 1.95rem
    padding 0 .65rem
    border 1px solid transparent
    border-radius 999px
    background transparent
    color var(--cc-muted)
    font-family inherit
    font-size .75rem
    font-weight 600
    cursor pointer
    transition background-color .16s ease, color .16s ease, border-color .16s ease

    svg
      width .88rem
      height .88rem

    &:hover
      background var(--cc-soft)
      color var(--cc-accent-text)

    &.is-active
      border-color rgba(53, 157, 119, .32)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-preview-pane
    min-height 6.2rem
    max-height 20rem
    overflow-y auto
    padding .35rem .1rem .5rem

  .cc-preview-empty
    margin 1rem 0 0
    color var(--cc-faint)
    font-size .86rem

  .cc-preview-text
    margin 0
    font-size .94rem
    line-height 1.8
    white-space pre-wrap
    overflow-wrap anywhere

  /* ===== 正文富文本元素（全部由文本节点渲染，无 innerHTML） ===== */
  .cc-md-code
    padding .1em .42em
    border 1px solid rgba(53, 157, 119, .16)
    border-radius 6px
    background rgba(53, 157, 119, .09)
    color var(--cc-accent-text)
    font-family "SFMono-Regular", Consolas, "Liberation Mono", monospace
    font-size .86em

  .cc-md-strong
    color var(--cc-ink)
    font-weight 700
    background linear-gradient(transparent 70%, rgba(53, 157, 119, .22) 0)

  .cc-md-link
    color var(--cc-accent-text)
    font-weight 600
    text-decoration underline
    text-decoration-color rgba(53, 157, 119, .38)
    text-underline-offset 3px

    &:hover
      text-decoration-color currentColor

  /* ===== 楼层、回复对象、纯表情与折叠 ===== */
  .cc-floor
    margin-left auto
    color var(--cc-faint)
    font-family ui-monospace, SFMono-Regular, Consolas, monospace
    font-size .71rem
    letter-spacing .02em

  .cc-floor + .cc-reply-btn
    margin-left .3rem

  .cc-reply-to
    display inline-flex
    align-items center
    gap .2rem
    padding .08rem .5rem
    border-radius 999px

    svg
      width .68rem
      height .68rem

  .cc-text.is-collapsed
    display -webkit-box
    -webkit-line-clamp 4
    -webkit-box-orient vertical
    overflow hidden

  .cc-text--emoji-only
    font-size 1.65rem
    line-height 1.4

  .cc-more-btn
    margin -.35rem 0 .6rem
    padding .18rem .62rem
    border none
    border-radius 999px
    background var(--cc-soft)
    color var(--cc-accent-text)
    font-family inherit
    font-size .74rem
    font-weight 600
    cursor pointer

    &:hover
      background var(--cc-accent-soft)

  /* ===== 空评论引导 ===== */
  .cc-empty-art
    display flex
    justify-content center
    margin-bottom .25rem

    svg
      width 4.2rem
      height 4.2rem

  .cc-empty-title
    margin .2rem 0 .2rem
    color var(--cc-ink)
    font-size .95rem
    font-weight 700

  .cc-empty-sub
    margin 0 0 .9rem
    color var(--cc-muted)
    font-size .8rem

  .cc-sofa-btn
    display inline-flex
    align-items center
    justify-content center
    height 2.1rem
    padding 0 1.1rem
    border none
    border-radius 999px
    background linear-gradient(135deg, #279568, #1c7d54)
    color #fff
    font-family inherit
    font-size .8rem
    font-weight 600
    cursor pointer
    transition transform .16s ease, box-shadow .16s ease

    &:hover
      transform translateY(-1px)
      box-shadow 0 8px 18px -10px rgba(32, 127, 88, .55)

@media (max-width: 600px)
  .community-comments
    .cc-editor-bar
      flex-wrap nowrap
      gap .4rem

    .cc-editor-tools,
    .cc-editor-actions
      flex-wrap nowrap
      gap .32rem

    .cc-emoji-toggle
      height 1.85rem
      padding 0 .58rem
      font-size .74rem

    .cc-md-btn
      width 1.8rem
      height 1.8rem
      border-radius 8px

    .cc-tool-sep,
    .cc-preview-btn span
      display none

    .cc-preview-btn
      height 1.8rem
      padding 0 .34rem

    .cc-submit
      height 1.95rem
      padding 0 .78rem
      font-size .78rem

      svg
        display none

    .cc-reply .cc-meta
      flex-wrap nowrap
      gap .3rem

    .cc-reply .cc-meta > *
      flex none

    .cc-reply .cc-reply-btn
      margin-left auto !important
      padding .2rem .42rem

    .cc-reply-to
      max-width 5.4rem
      overflow hidden
      text-overflow ellipsis
      font-size .67rem

    .cc-text--emoji-only
      font-size 1.45rem

/* 抵消主题错峰入场动画残留的 identity transform，避免内部 fixed 悬浮栏以卡片为定位基准 */
.community-comments
  transform none !important

.community-comments
    /* ===== 可操作性增强（v7）：放开裁切、刷新、快捷表情与排版菜单 ===== */
    .cc-card
      overflow visible
  
      &::before
        border-radius 22px 22px 0 0
  
    .cc-refresh-btn
      flex none
      display inline-flex
      align-items center
      gap .32rem
      height 2rem
      padding 0 .72rem
      border 1px solid var(--cc-line)
      border-radius 999px
      background var(--cc-field)
      color var(--cc-muted)
      font-family inherit
      font-size .75rem
      font-weight 600
      cursor pointer
      transition color .16s ease, border-color .16s ease, background-color .16s ease
  
      svg
        width .82rem
        height .82rem
  
      &:hover:not(:disabled)
        color var(--cc-accent-text)
        border-color rgba(53, 157, 119, .38)
        background var(--cc-accent-soft)
  
      &:disabled
        opacity .65
        cursor default
  
      &.is-spinning svg
        animation cc-spin .8s linear infinite
  
    .cc-quick-emo
      flex none
      display inline-flex
      align-items center
      justify-content center
      width 1.9rem
      height 1.9rem
      padding 0
      border 1px solid transparent
      border-radius 9px
      background transparent
      font-size .98rem
      line-height 1
      cursor pointer
      transition background-color .15s ease, transform .15s ease, border-color .15s ease
  
      &:hover
        background var(--cc-accent-soft)
        border-color rgba(53, 157, 119, .2)
        transform translateY(-1px)
  
    .cc-format-wrap
      position relative
      display inline-flex
  
    .cc-format-toggle
      display inline-flex
      align-items center
      justify-content center
      gap .28rem
      width auto
      padding 0 .5rem
  
      &.is-open
        background var(--cc-accent-soft)
        color var(--cc-accent-text)
        border-color rgba(53, 157, 119, .4)
  
    .cc-format-label
      font-size .74rem
      font-weight 600
  
    .cc-format-menu
      position absolute
      bottom calc(100% + .45rem)
      left 0
      z-index 40
      width 12.6rem
      padding .34rem
      border 1px solid var(--cc-line)
      border-radius 13px
      background var(--cc-surface)
      box-shadow 0 16px 36px -14px rgba(20, 45, 32, .28), 0 2px 6px rgba(20, 45, 32, .06)
  
      button
        display flex
        align-items center
        gap .55rem
        width 100%
        padding .44rem .55rem
        border none
        border-radius 8px
        background transparent
        color var(--cc-ink)
        font-family inherit
        font-size .78rem
        text-align left
        cursor pointer
  
        &:hover
          background var(--cc-accent-soft)
          color var(--cc-accent-text)
  
        kbd
          margin-left auto
          font-family ui-monospace, SFMono-Regular, Consolas, monospace
          font-size .67rem
          color var(--cc-faint)
          background transparent
          border none
          padding 0
  
    .cc-fmt-ico
      flex none
      width 1.1rem
      text-align center
      font-weight 700
      color var(--cc-muted)
      font-family Georgia, serif
  
    .cc-fmt-em
      font-style italic
  
    .cc-fmt-del
      text-decoration line-through
  
    .cc-draft-note
      display flex
      align-items center
      justify-content space-between
      flex-wrap wrap
      gap .35rem .7rem
      margin .35rem 0 .1rem
      padding .38rem .65rem
      border-radius 9px
      background var(--cc-accent-soft)
      color var(--cc-accent-text)
      font-size .74rem
  
    .cc-draft-discard
      padding .12rem .5rem
      border 1px solid rgba(53, 157, 119, .3)
      border-radius 999px
      background transparent
      color var(--cc-accent-text)
      font-family inherit
      font-size .7rem
      cursor pointer
  
      &:hover
        background var(--cc-accent-soft)
  
    .cc-draft-status
      font-size .7rem
      color var(--cc-faint)
      white-space nowrap
  
    /* ===== 筛选与排序工具条 ===== */
    .cc-toolbar
      position static
      display flex
      align-items center
      flex-wrap nowrap
      gap .5rem
      margin-top 1.35rem
      padding .5rem
      border 1px solid var(--cc-line)
      border-radius 14px
      background var(--cc-surface)
      box-shadow 0 8px 24px -18px rgba(20, 45, 32, .3)
  
    .cc-search
      flex 1
      min-width 8rem
      display flex
      align-items center
      gap .4rem
      height 2.1rem
      padding 0 .62rem
      border 1px solid var(--cc-line)
      border-radius 10px
      background var(--cc-field)
      transition border-color .16s ease, box-shadow .16s ease
  
      &:focus-within
        border-color rgba(53, 157, 119, .48)
        box-shadow 0 0 0 3px var(--cc-accent-soft)
  
      svg
        flex none
        width .88rem
        height .88rem
        color var(--cc-faint)
  
    .cc-search-input
      flex 1
      min-width 0
      padding 0
      border none
      outline none
      background transparent
      color var(--cc-ink)
      font-family inherit
      font-size .8rem
      box-shadow none
  
      &::placeholder
        color var(--cc-faint)
  
    .cc-search-clear
      flex none
      width 1.2rem
      height 1.2rem
      padding 0
      border none
      border-radius 50%
      background var(--cc-soft)
      color var(--cc-muted)
      font-size .66rem
      line-height 1.2rem
      text-align center
      cursor pointer
  
      &:hover
        color var(--cc-accent-text)
  
    .cc-author-filter,
    .cc-goto-compose
      flex none
      display inline-flex
      align-items center
      justify-content center
      gap .28rem
      height 2.1rem
      padding 0 .75rem
      border 1px solid var(--cc-line)
      border-radius 999px
      background transparent
      color var(--cc-muted)
      font-family inherit
      font-size .76rem
      font-weight 600
      white-space nowrap
      cursor pointer
      transition all .16s ease
  
      svg
        width .78rem
        height .78rem
  
      &:hover
        color var(--cc-accent-text)
        border-color rgba(53, 157, 119, .35)
        background var(--cc-accent-soft)
  
    .cc-author-filter.is-active
      border-color rgba(53, 157, 119, .45)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)
  
    .cc-goto-compose
      border-color transparent
      background var(--cc-accent-soft)
      color var(--cc-accent-text)
  
    .cc-toolbar .cc-sort
      flex none
  
    .cc-filter-summary
      margin .55rem .15rem 0
      color var(--cc-muted)
      font-size .75rem
  
      .cc-link
        margin-left .6rem
        font-size .75rem
  
    /* ===== 评论元信息右侧操作组：点赞、回复、更多菜单 ===== */
    .cc-meta-actions
      margin-left auto
      display inline-flex
      align-items center
      flex none
      gap .18rem
  
      .cc-floor
        margin-left 0
        margin-right .2rem
        cursor pointer
        padding .12rem .25rem
        border-radius 6px
  
        &:hover
          color var(--cc-accent-text)
          background var(--cc-accent-soft)
  
      .cc-reply-btn
        margin-left 0
  
    .cc-like-btn
      display inline-flex
      align-items center
      gap .2rem
      padding .2rem .52rem
      border none
      border-radius 999px
      background transparent
      color var(--cc-muted)
      font-family inherit
      font-size .73rem
      font-variant-numeric tabular-nums
      line-height 1.4
      cursor pointer
      transition color .16s ease, background-color .16s ease
  
      svg
        flex none
        width .8rem
        height .8rem
  
      &:hover
        color #d9486b
        background rgba(217, 72, 107, .09)
  
      &.is-liked
        color #d9486b
        background rgba(217, 72, 107, .11)
        font-weight 600
  
      &.is-pop svg
        animation cc-like-pop .48s cubic-bezier(.2, 1.4, .4, 1)
  
    .cc-like-btn--sm
      padding .16rem .44rem
      font-size .7rem
  
      svg
        width .74rem
        height .74rem
  
    .cc-more-wrap
      position relative
      display inline-flex
  
    .cc-menu-toggle
      display inline-flex
      align-items center
      justify-content center
      width 1.65rem
      height 1.65rem
      padding 0
      border none
      border-radius 999px
      background transparent
      color var(--cc-muted)
      cursor pointer
      transition background-color .15s ease, color .15s ease
  
      svg
        width .95rem
        height .95rem
  
      &:hover,
      &[aria-expanded="true"]
        background var(--cc-accent-soft)
        color var(--cc-accent-text)
  
    .cc-menu-pop
      position absolute
      top calc(100% + .25rem)
      right 0
      z-index 40
      width 10.4rem
      padding .32rem
      border 1px solid var(--cc-line)
      border-radius 13px
      background var(--cc-surface)
      box-shadow 0 16px 36px -14px rgba(20, 45, 32, .28), 0 2px 6px rgba(20, 45, 32, .06)
  
      button
        display flex
        align-items center
        gap .48rem
        width 100%
        padding .44rem .58rem
        border none
        border-radius 8px
        background transparent
        color var(--cc-ink)
        font-family inherit
        font-size .78rem
        text-align left
        cursor pointer
  
        svg
          flex none
          width .85rem
          height .85rem
          color var(--cc-muted)
  
        &:hover
          background var(--cc-accent-soft)
          color var(--cc-accent-text)
  
          svg
            color var(--cc-accent-text)
  
    .cc-thread-toggle
      margin-top .5rem
      display inline-flex
      align-items center
      gap .3rem
      padding .3rem .75rem
      border none
      border-radius 999px
      background var(--cc-soft)
      color var(--cc-accent-text)
      font-family inherit
      font-size .75rem
      font-weight 600
      cursor pointer
      transition background-color .16s ease
  
      svg
        width .76rem
        height .76rem
        transition transform .2s ease
  
      &:hover
        background var(--cc-accent-soft)
  
    .cc-item.is-anchor
      border-color rgba(53, 157, 119, .65)
      box-shadow 0 0 0 4px var(--cc-accent-soft)
  
    .cc-reply.is-anchor
      background rgba(53, 157, 119, .14)
      box-shadow 0 0 0 3px var(--cc-accent-soft)
  
    .cc-toast
      position fixed
      left 50%
      bottom 2rem
      z-index 9999
      padding .62rem 1.15rem
      border-radius 999px
      background rgba(24, 40, 32, .92)
      color #fff
      font-size .82rem
      line-height 1.4
      box-shadow 0 12px 30px -10px rgba(0, 0, 0, .35)
      pointer-events none
      transform translateX(-50%)
      white-space nowrap

/* 富文本块级元素样式（提高选择器优先级，避免被文章正文通用样式覆盖） */
.community-comments .cc-text
  .cc-md-p
    margin 0
    padding 0
    line-height inherit

  .cc-md-quote
    margin .3rem 0 .35rem
    padding .38rem .8rem
    border-left 3px solid rgba(53, 157, 119, .48)
    border-radius 0 9px 9px 0
    background var(--cc-accent-soft)
    color var(--cc-muted)
    font-size .9em
    line-height 1.7

  .cc-md-list
    margin .32rem 0 .4rem
    padding-left 1.3rem
    list-style-type disc

    li
      margin .12rem 0
      padding-left .1rem

      &::before
        display none

  .cc-md-hr
    display block
    width 100%
    height 1px
    margin .65rem 0
    border none
    background linear-gradient(90deg, transparent, var(--cc-line), transparent)

  .cc-md-del
    color var(--cc-muted)
    text-decoration line-through
    opacity .85

  .cc-md-em
    font-style italic

.cc-float-bar
  position fixed
  top 4.7rem
  left 0
  right 0
  z-index 19
  display flex
  align-items center
  gap .45rem
  width 680px
  max-width calc(100vw - 1.4rem)
  margin 0 auto
  padding .38rem .5rem
  border 1px solid var(--cc-line)
  border-radius 999px
  background var(--cc-surface)
  box-shadow 0 14px 34px -14px rgba(20, 45, 32, .3), 0 2px 8px rgba(20, 45, 32, .06)

  .cc-float-search
    flex 1
    min-width 6rem
    display flex
    align-items center
    gap .35rem
    height 1.95rem
    padding 0 .6rem
    border-radius 999px
    background var(--cc-soft)

    svg
      flex none
      width .8rem
      height .8rem
      color var(--cc-faint)

    input
      flex 1
      min-width 0
      padding 0
      border none
      outline none
      background transparent
      color var(--cc-ink)
      font-family inherit
      font-size .78rem
      box-shadow none

      &::placeholder
        color var(--cc-faint)

    button
      flex none
      padding 0 .2rem
      border none
      background transparent
      color var(--cc-muted)
      font-size .68rem
      cursor pointer

  .cc-float-sort
    flex none
    padding 2px

    .cc-sort-btn
      height 1.62rem
      padding 0 .58rem
      font-size .71rem

  .cc-goto-compose
    flex none
    height 1.95rem
    padding 0 .72rem
    font-size .74rem

  .cc-float-close
    flex none
    width 1.5rem
    height 1.5rem
    padding 0
    border none
    border-radius 50%
    background transparent
    color var(--cc-faint)
    font-size .72rem
    line-height 1.5rem
    cursor pointer

    &:hover
      background var(--cc-soft)
      color var(--cc-ink)

.cc-float-slide-enter-active,
.cc-float-slide-leave-active
  transition opacity .2s ease, transform .2s ease

.cc-float-slide-enter,
.cc-float-slide-leave-to
  opacity 0
  transform translateY(-8px)

@media (max-width: 600px)
  .community-comments .cc-float-bar
    gap .3rem
    padding .3rem .38rem

    .cc-float-sort .cc-sort-btn
      height 1.5rem
      padding 0 .42rem
      font-size .66rem

    .cc-goto-compose
      height 1.85rem
      padding 0 .52rem

      span
        display none

    .cc-float-search
      height 1.85rem
      padding 0 .48rem

.cc-fade-enter-active,
.cc-fade-leave-active
  transition opacity .2s ease, transform .2s ease

.cc-fade-enter,
.cc-fade-leave-to
  opacity 0

.cc-fade-enter .cc-toast
  transform translate(-50%, 8px)

@keyframes cc-spin
  to
    transform rotate(360deg)

@keyframes cc-like-pop
  0%
    transform scale(1)
  40%
    transform scale(1.38)
  100%
    transform scale(1)

:root.dark .community-comments
  .cc-toolbar,
  .cc-format-menu,
  .cc-menu-pop
    box-shadow 0 14px 32px -14px rgba(0, 0, 0, .5)

  .cc-menu-toggle,
  .cc-like-btn
    color var(--cc-muted)

  .cc-like-btn.is-liked
    color #ff7d97
    background rgba(255, 125, 151, .13)

  .cc-fmt-ico
    color var(--cc-muted)

@media (max-width: 960px)
  .community-comments
    .cc-format-label
      display none

    .cc-format-toggle
      width 1.95rem
      padding 0

    .cc-draft-status
      display none

@media (max-width: 600px)
  .community-comments
    .cc-card::before
      border-radius 18px 18px 0 0

    .cc-refresh-btn span
      display none

    .cc-refresh-btn
      width 1.85rem
      padding 0
      justify-content center

    .cc-quick-emo
      width 1.72rem
      height 1.72rem
      font-size .9rem

    .cc-editor-tools
      gap .24rem

    .cc-toolbar
      top calc(var(--blog-nav-height, 3.6rem) + .4rem)
      flex-wrap wrap
      gap .35rem
      margin-top 1rem
      padding .4rem
      border-radius 12px

    .cc-search
      flex 1 1 100%
      height 1.95rem
      min-width 0

    .cc-author-filter,
    .cc-goto-compose
      height 1.85rem
      padding 0 .62rem
      font-size .72rem

    .cc-toolbar .cc-sort
      margin-left auto

    .cc-toolbar .cc-sort-btn
      height 1.5rem
      padding 0 .5rem
      font-size .68rem

    .cc-reply .cc-meta
      flex-wrap wrap !important

    .cc-reply .cc-meta > .cc-meta-actions
      margin-left auto
      flex-wrap nowrap

    .cc-meta-actions
      gap .08rem

    .cc-meta-actions .cc-floor
      margin-right 0

    .cc-reply .cc-meta-actions .cc-reply-btn
      margin-left 0 !important
      padding .15rem .35rem

    .cc-like-btn
      padding .16rem .38rem

    .cc-like-btn--sm
      padding .12rem .32rem

    .cc-menu-toggle
      width 1.5rem
      height 1.5rem

    .cc-format-menu
      width 11.8rem

    .cc-toast
      bottom 5.2rem
      max-width calc(100vw - 2.5rem)
      white-space normal
      text-align center

/* ===== v8：讨论关系、新评论提醒、分批加载与清空撤销 ===== */
.community-comments
  .cc-editor-actions
    flex-wrap wrap

  .cc-clear-btn
    flex none
    height 2rem
    padding 0 .62rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background transparent
    color var(--cc-muted)
    font-family inherit
    font-size .74rem
    line-height 1
    cursor pointer
    transition color .15s ease, border-color .15s ease, background-color .15s ease

    &:hover
      border-color rgba(217, 83, 79, .32)
      background rgba(217, 83, 79, .07)
      color #c94844

  .cc-counter.is-near
    color #d9822b
    font-weight 700

  .cc-subbar
    display flex
    align-items center
    justify-content space-between
    gap .8rem
    margin-top .7rem
    padding 0 .15rem

  .cc-subbar-info
    color var(--cc-faint)
    font-size .74rem

  .cc-collapse-all
    flex none
    display inline-flex
    align-items center
    gap .3rem
    height 1.9rem
    padding 0 .72rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background var(--cc-field)
    color var(--cc-muted)
    font-family inherit
    font-size .74rem
    font-weight 600
    line-height 1
    cursor pointer
    transition all .16s ease

    svg
      width .8rem
      height .8rem

    &:hover
      border-color rgba(53, 157, 119, .35)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

    &.is-active
      border-color rgba(53, 157, 119, .38)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-new-banner
    display flex
    align-items center
    gap .55rem
    margin-top .8rem
    padding .5rem .7rem .5rem .95rem
    border 1px solid rgba(53, 157, 119, .26)
    border-radius 12px
    background linear-gradient(90deg, rgba(53, 157, 119, .1), rgba(53, 157, 119, .04))
    color var(--cc-accent-text)
    font-size .8rem

  .cc-new-dot
    flex none
    width .45rem
    height .45rem
    border-radius 50%
    background #35a977
    box-shadow 0 0 0 4px rgba(53, 157, 119, .18)

  .cc-new-text
    font-weight 600

  .cc-new-jump
    margin-left auto
    padding .25rem .7rem
    border none
    border-radius 999px
    background rgba(53, 157, 119, .14)
    color var(--cc-accent-text)
    font-family inherit
    font-size .75rem
    font-weight 700
    cursor pointer

    &:hover
      background rgba(53, 157, 119, .24)

  .cc-new-close
    flex none
    width 1.45rem
    height 1.45rem
    padding 0
    border none
    border-radius 50%
    background transparent
    color var(--cc-muted)
    font-size .75rem
    line-height 1
    cursor pointer

    &:hover
      background rgba(53, 157, 119, .14)

  .cc-thread-collapsed-bar
    display inline-flex
    align-items center
    gap .35rem
    margin-top .7rem
    padding .38rem .85rem
    border 1px dashed rgba(53, 157, 119, .3)
    border-radius 999px
    background var(--cc-soft)
    color var(--cc-accent-text)
    font-family inherit
    font-size .76rem
    font-weight 600
    cursor pointer
    transition background-color .16s ease

    svg
      width .75rem
      height .75rem

    &:hover
      background var(--cc-accent-soft)

  .cc-reply-to
    display inline-flex
    align-items center
    gap .2rem
    max-width 9rem
    padding .1rem .52rem
    border none
    border-radius 999px
    background var(--cc-accent-soft)
    color var(--cc-accent-text)
    font-family inherit
    font-size .71rem
    font-weight 600
    line-height 1.4
    white-space nowrap
    cursor pointer
    transition background-color .15s ease, box-shadow .15s ease

    span
      overflow hidden
      text-overflow ellipsis

    svg
      flex none
      width .68rem
      height .68rem

    &:hover, &:focus-visible
      outline none
      background rgba(53, 157, 119, .2)
      box-shadow 0 0 0 2px rgba(53, 157, 119, .14)

  .cc-ref-pop
    position fixed
    box-sizing border-box
    z-index 9998
    width 310px
    max-width calc(100vw - 24px)
    padding .65rem .8rem .55rem
    border 1px solid var(--cc-line)
    border-radius 13px
    background #ffffff
    color var(--cc-ink)
    box-shadow 0 20px 44px -14px rgba(15, 38, 26, .36)
    pointer-events none
    animation cc-ref-in .15s ease

  .cc-ref-pop-head
    display flex
    align-items center
    justify-content space-between
    gap .6rem
    margin-bottom .45rem
    font-size .7rem

  .cc-ref-pop-label
    color var(--cc-accent-text)
    font-weight 700

  .cc-ref-pop-time
    color var(--cc-faint)

  .cc-ref-pop-body
    display flex
    align-items flex-start
    gap .55rem

  .cc-ref-pop-av
    flex none
    display inline-flex
    align-items center
    justify-content center
    width 1.85rem
    height 1.85rem
    border-radius 50%
    font-size .8rem
    font-weight 700

  .cc-ref-pop-text
    flex 1
    min-width 0

    strong
      display block
      font-size .8rem
      line-height 1.3

    p
      display -webkit-box
      -webkit-line-clamp 2
      -webkit-box-orient vertical
      overflow hidden
      margin .2rem 0 0
      color var(--cc-muted)
      font-size .76rem
      line-height 1.5

  .cc-ref-pop-foot
    margin-top .5rem
    padding-top .4rem
    border-top 1px dashed var(--cc-line)
    color var(--cc-faint)
    font-size .68rem

  .cc-load-more-wrap
    display flex
    flex-direction column
    align-items center
    gap .4rem
    margin-top 1.25rem

  .cc-load-more-btn
    padding .55rem 1.5rem
    border 1px solid rgba(53, 157, 119, .28)
    border-radius 999px
    background var(--cc-soft)
    color var(--cc-accent-text)
    font-family inherit
    font-size .83rem
    font-weight 600
    cursor pointer
    transition all .16s ease

    &:hover
      background var(--cc-accent-soft)
      transform translateY(-1px)

  .cc-load-more-hint
    color var(--cc-faint)
    font-size .72rem

  .cc-toast
    display inline-flex
    align-items center
    justify-content center
    gap .75rem

    &.cc-toast--action
      pointer-events auto

  .cc-toast-undo
    flex none
    margin -0.15rem -0.35rem -0.15rem 0
    padding .22rem .68rem
    border none
    border-radius 999px
    background rgba(119, 224, 175, .2)
    color #8ff0c2
    font-family inherit
    font-size .76rem
    font-weight 700
    cursor pointer

    &:hover
      background rgba(119, 224, 175, .32)
      color #b8ffdb

  .cc-item.is-fresh, .cc-reply.is-fresh
    animation cc-fresh-glow 2.4s ease

@keyframes cc-ref-in
  from
    opacity 0
    transform translateY(3px)
  to
    opacity 1
    transform translateY(0)

@keyframes cc-fresh-glow
  0%, 35%
    background rgba(53, 157, 119, .12)
    box-shadow 0 0 0 4px rgba(53, 157, 119, .1)
  100%
    background transparent
    box-shadow 0 0 0 4px transparent

:root.dark .community-comments
  .cc-ref-pop
    background #222c27
    border-color rgba(143, 216, 198, .18)

@media (max-width: 600px)
  .community-comments
    .cc-subbar
      margin-top .55rem

    .cc-subbar-info
      font-size .7rem

    .cc-collapse-all
      height 1.7rem
      padding 0 .55rem
      font-size .7rem

    .cc-new-banner
      flex-wrap wrap
      gap .4rem

    .cc-new-jump
      margin-left 0

    .cc-clear-btn
      height 1.85rem
      padding 0 .5rem
      font-size .7rem

/* =====================================================================
   v9 视觉质感精修（纯样式层）：柔和光晕外壳、统一圆角几何、分段控件、
   通透三色胶囊、轻盈楼中楼、点赞波纹与手机端两行式工具栏。
   ===================================================================== */
.community-comments
  --cc-soft-grad linear-gradient(180deg, #fbfdfc 0%, #f5faf7 100%)
  --cc-inset-bg rgba(40, 105, 72, .045)
  --cc-quote-bg linear-gradient(135deg, rgba(53, 169, 123, .095), rgba(53, 169, 123, .035))
  --cc-thread-grad linear-gradient(90deg, rgba(53, 157, 119, .055), rgba(53, 157, 119, .018))
  --cc-time-border rgba(108, 126, 117, .15)
  --cc-loc-border rgba(33, 126, 88, .15)
  --cc-dev-border rgba(63, 108, 168, .15)

  /* --- 外壳与头部 --- */
  .cc-card
    padding 1.75rem 1.85rem 1.3rem
    border 1px solid rgba(40, 90, 64, .08)
    border-radius 24px
    background radial-gradient(540px 230px at 94% -6%, rgba(67, 184, 131, .13), transparent 70%), radial-gradient(420px 210px at 2% 0%, rgba(67, 184, 131, .08), transparent 72%), #fcfefd
    box-shadow 0 24px 60px -34px rgba(22, 58, 38, .2), 0 4px 18px -12px rgba(22, 58, 38, .07)

    &::before
      height 2px
      background linear-gradient(90deg, transparent, rgba(53, 169, 123, .45) 20%, #35a97b 48%, rgba(76, 192, 142, .45) 80%, transparent)

  .cc-head
    margin-bottom 1.3rem
    padding-bottom 1.15rem
    border-bottom 1px solid rgba(40, 90, 64, .065)

  .cc-head-icon
    width 2.85rem
    height 2.85rem
    border-radius 16px
    background linear-gradient(135deg, #3fbe8c 0%, #238b5d 60%, #1c7650 100%)
    box-shadow 0 10px 22px -8px rgba(32, 140, 93, .42), inset 0 1px 0 rgba(255, 255, 255, .32), 0 0 0 4px rgba(53, 169, 123, .07)

    svg
      width 1.45rem
      height 1.45rem

  .cc-title
    font-size 1.24rem
    letter-spacing .015em

  .cc-count
    height 1.55rem
    border-color rgba(53, 169, 123, .2)
    background linear-gradient(135deg, rgba(53, 169, 123, .13), rgba(53, 169, 123, .055))

  .cc-refresh-btn
    height 2rem
    border 1px solid rgba(40, 90, 64, .1)
    border-radius 999px
    background rgba(255, 255, 255, .75)

  /* --- 编辑器：柔和内衬、统一方圆形按钮几何 --- */
  .cc-form
    padding 1.05rem 1.2rem .95rem
    border 1px solid rgba(40, 90, 64, .085)
    border-radius 18px
    background var(--cc-soft-grad)
    box-shadow inset 0 1px 0 rgba(255, 255, 255, .85), 0 6px 18px -16px rgba(24, 62, 40, .14)

    &:focus-within
      border-color rgba(53, 157, 119, .42)
      box-shadow 0 0 0 4px rgba(53, 157, 119, .08), 0 14px 30px -22px rgba(32, 127, 88, .32)

  .cc-nick-badge
    display inline-flex
    align-items center
    gap .35rem

    &::before
      content ''
      width .34rem
      height .34rem
      border-radius 50%
      background #3ab984

  .cc-avatar--preview
    box-shadow 0 0 0 2px #ffffff, 0 0 0 3px rgba(40, 90, 64, .1)

  .cc-editor-bar
    margin-top .35rem
    padding-top .8rem
    border-top 1px dashed rgba(40, 90, 64, .12)

  .cc-editor-tools,
  .cc-editor-actions
    align-items center
    gap .38rem

  .cc-md-btn,
  .cc-format-toggle,
  .cc-emoji-toggle,
  .cc-quick-emo,
  .cc-preview-btn,
  .cc-clear-btn
    box-sizing border-box
    height 2rem
    min-height 2rem
    border-radius 10px

  .cc-md-btn
    width 2rem
    border 1px solid rgba(40, 90, 64, .1)
    background rgba(255, 255, 255, .85)
    color #5d7267

    &:hover
      border-color rgba(53, 157, 119, .35)
      background #ffffff
      color var(--cc-accent-text)
      box-shadow 0 4px 10px -6px rgba(32, 127, 88, .3)

  .cc-format-toggle
    width auto
    padding 0 .62rem
    gap .3rem

  .cc-emoji-toggle
    border 1px solid rgba(40, 90, 64, .1)
    background rgba(255, 255, 255, .85)

  .cc-quick-emo
    width 2rem
    padding 0
    border 1px solid transparent
    background transparent
    font-size .95rem
    transition background-color .16s ease, transform .18s ease

    &:hover
      background rgba(53, 157, 119, .09)
      transform scale(1.12)

  .cc-preview-btn
    border 1px solid transparent
    border-radius 10px

  .cc-clear-btn
    border-radius 10px

  .cc-submit
    height 2.15rem
    min-height 2.15rem
    padding 0 1.25rem
    border-radius 999px
    background linear-gradient(135deg, #3ab984 0%, #1e875a 100%)
    color #ffffff
    font-weight 600
    box-shadow 0 10px 22px -10px rgba(36, 148, 100, .55), inset 0 1px 0 rgba(255, 255, 255, .24)

    &:disabled
      background rgba(53, 157, 119, .14)
      color rgba(31, 122, 82, .48)
      opacity 1
      box-shadow none

  /* --- 筛选工具条：浅凹槽底 + 一体式分段控件 --- */
  .cc-toolbar
    margin-top 1.25rem
    padding .42rem
    gap .45rem
    border 1px solid rgba(40, 90, 64, .065)
    border-radius 14px
    background var(--cc-inset-bg)
    box-shadow none

  .cc-search
    height 2rem
    border 1px solid rgba(40, 90, 64, .09)
    border-radius 10px
    background var(--cc-field)

    &:focus-within
      border-color rgba(53, 157, 119, .45)
      box-shadow 0 0 0 3px rgba(53, 157, 119, .09)

  .cc-author-filter,
  .cc-goto-compose
    height 2rem
    border-radius 10px

  .cc-author-filter
    border 1px solid rgba(40, 90, 64, .09)
    background var(--cc-field)

  .cc-goto-compose
    border 1px solid rgba(53, 157, 119, .14)
    background var(--cc-accent-soft)

  .cc-toolbar .cc-sort,
  .cc-sort
    padding 3px
    gap 2px
    border 1px solid rgba(40, 90, 64, .075)
    border-radius 11px
    background rgba(30, 80, 55, .055)

  .cc-sort-btn
    height 1.65rem
    padding 0 .72rem
    border-radius 8px
    font-size .73rem
    transition color .18s ease, background-color .18s ease, box-shadow .18s ease

  .cc-sort-btn.is-active
    background var(--cc-field)
    color var(--cc-accent-text)
    box-shadow 0 2px 7px rgba(22, 55, 35, .1), 0 0 0 1px rgba(40, 90, 64, .045)

  /* --- 主楼卡片：去跳动、轻边框、细环头像 --- */
  .cc-list
    margin-top 1.1rem

  .cc-item
    gap .95rem
    padding 1.15rem 1.2rem
    border 1px solid rgba(40, 90, 64, .08)
    border-radius 18px
    background #ffffff
    box-shadow 0 4px 18px -14px rgba(24, 62, 40, .14)
    transition border-color .2s ease, box-shadow .22s ease

    & + .cc-item
      margin-top .85rem

    &:hover
      transform none
      border-color rgba(53, 157, 119, .26)
      box-shadow 0 14px 32px -22px rgba(24, 62, 40, .22)

  .cc-avatar
    width 2.5rem
    height 2.5rem
    font-size .98rem
    box-shadow 0 0 0 2px #ffffff, 0 0 0 3px rgba(40, 90, 64, .1)

  .cc-meta
    gap .3rem .55rem

  .cc-author
    font-size .95rem
    font-weight 700
    letter-spacing .01em

  .cc-owner
    padding .06rem .5rem
    border-radius 999px
    background linear-gradient(135deg, #35ad7c, #1e8358)
    font-size .62rem
    box-shadow inset 0 1px 0 rgba(255, 255, 255, .25)

  .cc-floor
    padding .08rem .4rem
    border-radius 6px
    background rgba(40, 90, 64, .05)
    color #86978e
    font-size .68rem

  .cc-meta-actions
    flex-wrap nowrap
    gap .1rem

  .cc-like-btn,
  .cc-reply-btn
    height 1.7rem
    padding 0 .5rem
    border-radius 8px
    font-size .73rem

  .cc-menu-toggle
    width 1.7rem
    height 1.7rem
    border-radius 8px

  .cc-like-btn
    position relative

    &.is-liked
      background linear-gradient(135deg, rgba(217, 72, 107, .13), rgba(235, 98, 135, .08))
      color #d94368

    &.is-pop::after
      content ''
      position absolute
      left 50%
      top 50%
      width 26px
      height 26px
      margin -13px 0 0 -13px
      border 2px solid rgba(217, 72, 107, .45)
      border-radius 50%
      pointer-events none
      animation cc-like-ring .55s ease-out forwards

  /* --- 正文排版细节 --- */
  .cc-text
    margin .45rem 0 .68rem
    line-height 1.82
    letter-spacing .005em

  .cc-md-quote
    margin .42rem 0 .5rem
    padding .48rem .9rem
    border-left 3px solid #3bb17e
    border-radius 4px 12px 12px 4px
    background var(--cc-quote-bg)
    color var(--cc-ink)
    font-size .88em

  .cc-md-list
    margin .35rem 0 .45rem
    padding-left .2rem
    list-style none

    li
      position relative
      margin .18rem 0
      padding-left 1.05rem
      list-style none

      &::before
        content ''
        position absolute
        left .15rem
        top .68em
        width .36rem
        height .36rem
        margin-top -.18rem
        border-radius 50%
        background #35a977
        display block

  /* --- 彩色三胶囊：8px 方圆角、极细同色描边、柔光渐变 --- */
  .cc-tags
    gap .34rem

  .cc-tag
    min-height 1.5rem
    height 1.5rem
    padding 0 .56rem
    border-radius 8px
    font-size .7rem
    font-weight 500
    white-space nowrap
    box-shadow inset 0 1px 0 rgba(255, 255, 255, .45)

    svg
      width .72rem
      height .72rem

    &.cc-tag--time
      border 1px solid var(--cc-time-border)
      background linear-gradient(135deg, rgba(108, 126, 117, .085), rgba(108, 126, 117, .045))

    &.cc-tag--loc
      border 1px solid var(--cc-loc-border)
      background linear-gradient(135deg, rgba(33, 126, 88, .1), rgba(33, 126, 88, .055))

    &.cc-tag--dev
      border 1px solid var(--cc-dev-border)
      background linear-gradient(135deg, rgba(63, 108, 168, .1), rgba(63, 108, 168, .055))

  /* --- 楼中楼：轻量引导细线与浅渐变底 --- */
  .cc-replies
    margin-top .85rem
    padding .35rem .85rem .4rem .95rem
    border-left 2px solid rgba(53, 157, 119, .26)
    border-radius 4px 14px 14px 4px
    background var(--cc-thread-grad)

  .cc-reply
    gap .65rem
    padding .62rem 0

    .cc-avatar--sm
      width 2rem
      height 2rem
      font-size .82rem
      box-shadow 0 0 0 2px #ffffff, 0 0 0 3px rgba(40, 90, 64, .09)

    & + .cc-reply
      border-top 1px solid rgba(40, 90, 64, .065)

  .cc-reply-to
    display inline-flex
    align-items center
    gap .22rem
    max-width 100%
    padding .08rem .48rem
    border 1px solid rgba(53, 157, 119, .15)
    border-radius 7px
    background rgba(53, 157, 119, .09)
    font-family inherit
    font-size .7rem
    line-height 1.45
    cursor pointer
    transition background-color .16s ease, border-color .16s ease

    svg
      flex none
      width .68rem
      height .68rem

    &:hover
      background rgba(53, 157, 119, .16)
      border-color rgba(53, 157, 119, .32)

  .cc-thread-toggle
    border-radius 10px

  .cc-thread-collapsed-bar
    border-radius 10px

  .cc-foot
    margin-top 1.25rem
    padding-top .85rem
    border-top 1px solid rgba(40, 90, 64, .055)
    font-size .71rem
    letter-spacing .01em

@keyframes cc-like-ring
  0%
    opacity .85
    transform scale(.45)
  100%
    opacity 0
    transform scale(1.45)

/* --- v9 暗色适配 --- */
:root.dark .community-comments
  --cc-soft-grad linear-gradient(180deg, rgba(255, 255, 255, .035), rgba(255, 255, 255, .016))
  --cc-inset-bg rgba(119, 200, 181, .05)
  --cc-quote-bg linear-gradient(135deg, rgba(119, 200, 181, .11), rgba(119, 200, 181, .04))
  --cc-thread-grad linear-gradient(90deg, rgba(119, 200, 181, .075), rgba(119, 200, 181, .025))
  --cc-time-border rgba(255, 255, 255, .08)
  --cc-loc-border rgba(119, 200, 181, .18)
  --cc-dev-border rgba(126, 176, 235, .2)

  .cc-card
    border-color rgba(173, 204, 191, .12)
    background radial-gradient(540px 230px at 94% -6%, rgba(119, 200, 181, .11), transparent 70%), radial-gradient(420px 210px at 2% 0%, rgba(119, 200, 181, .05), transparent 72%), #16211d

  .cc-head
    border-bottom-color rgba(173, 204, 191, .08)

  .cc-refresh-btn,
  .cc-md-btn,
  .cc-emoji-toggle,
  .cc-author-filter,
  .cc-search
    background rgba(255, 255, 255, .045)
    border-color rgba(173, 204, 191, .13)

  .cc-avatar--preview
    box-shadow 0 0 0 2px #16211d, 0 0 0 3px rgba(173, 204, 191, .14)

  .cc-editor-bar
    border-top-color rgba(173, 204, 191, .11)

  .cc-submit:disabled
    background rgba(119, 200, 181, .11)
    color rgba(143, 216, 198, .4)

  .cc-toolbar
    border-color rgba(173, 204, 191, .1)

  .cc-sort
    background rgba(0, 0, 0, .2)
    border-color rgba(173, 204, 191, .1)

  .cc-sort-btn.is-active
    background #26362f
    box-shadow 0 2px 8px rgba(0, 0, 0, .35)

  .cc-item
    background rgba(255, 255, 255, .028)
    border-color rgba(173, 204, 191, .1)
    box-shadow 0 6px 20px -16px rgba(0, 0, 0, .5)

    &:hover
      border-color rgba(143, 216, 198, .26)
      box-shadow 0 14px 32px -22px rgba(0, 0, 0, .55)

  .cc-avatar
    box-shadow 0 0 0 2px #1b2823, 0 0 0 3px rgba(173, 204, 191, .12)

  .cc-floor
    background rgba(255, 255, 255, .05)
    color #8ca299

  .cc-reply .cc-avatar--sm
    box-shadow 0 0 0 2px #1b2823, 0 0 0 3px rgba(173, 204, 191, .1)

  .cc-reply + .cc-reply
    border-top-color rgba(173, 204, 191, .07)

  .cc-tag
    box-shadow none

  .cc-foot
    border-top-color rgba(173, 204, 191, .07)

/* --- v9 移动端 ≤600px：meta 不竖排、工具栏两行整齐排布 --- */
@media (max-width: 600px)
  .community-comments
    .cc-card
      padding 1.1rem .85rem .95rem
      border-radius 20px

    .cc-head
      margin-bottom .9rem
      padding-bottom .85rem

    .cc-head-icon
      width 2.35rem
      height 2.35rem
      border-radius 12px

    .cc-title
      font-size 1.08rem

    .cc-form
      padding .8rem .75rem .75rem
      border-radius 15px

    .cc-editor-bar
      flex-direction column
      align-items stretch
      justify-content flex-start
      gap .5rem
      margin-top .3rem
      padding-top .65rem

    .cc-editor-tools
      width 100%
      flex-wrap nowrap
      align-items center
      justify-content flex-start
      gap .24rem

    .cc-editor-actions
      width 100%
      flex-wrap nowrap
      align-items center
      justify-content flex-end
      gap .34rem

    .cc-draft-status
      margin-right auto

    .cc-editor-tools .cc-emoji-toggle
      height 1.85rem
      min-height 1.85rem
      padding 0 .55rem
      font-size .73rem

    .cc-editor-tools .cc-md-btn,
    .cc-editor-tools .cc-quick-emo
      width 1.75rem
      height 1.85rem
      min-height 1.85rem

    .cc-editor-tools .cc-format-toggle
      width auto
      height 1.85rem
      min-height 1.85rem
      padding 0 .5rem
    .cc-tool-sep
      margin 0 .1rem

    .cc-editor-actions .cc-preview-btn
      height 1.85rem
      min-height 1.85rem
      padding 0 .5rem
      font-size .72rem

    .cc-editor-actions .cc-clear-btn
      height 1.85rem
      min-height 1.85rem

    .cc-submit
      height 1.95rem
      min-height 1.95rem
      padding 0 .85rem
      font-size .77rem

    .cc-item
      gap .65rem
      padding .92rem .85rem
      border-radius 16px

    .cc-avatar
      width 2rem
      height 2rem
      font-size .84rem

    .cc-meta
      gap .26rem .45rem

    .cc-author
      max-width 8.5em
      overflow hidden
      text-overflow ellipsis
      white-space nowrap
      font-size .88rem

    .cc-meta-actions
      margin-left auto
      flex-wrap nowrap
      flex-shrink 0
      gap .06rem

    .cc-meta .cc-floor
      display none

    .cc-like-btn,
    .cc-reply-btn
      height 1.6rem
      padding 0 .36rem
      font-size .71rem

    .cc-menu-toggle
      width 1.5rem
      height 1.6rem

    .cc-reply
      .cc-author
        font-size .83rem

      .cc-reply-to
        max-width 7.5em
        padding .04rem .36rem
        font-size .67rem

        span
          display inline-block
          max-width 5.2em
          overflow hidden
          text-overflow ellipsis
          white-space nowrap
          vertical-align middle

      .cc-avatar--sm
        width 1.8rem
        height 1.8rem
        font-size .76rem

    .cc-text
      margin .36rem 0 .55rem
      font-size .9rem
      line-height 1.78

    .cc-reply .cc-text
      font-size .87rem

    .cc-replies
      margin-top .68rem
      padding .25rem .6rem .32rem .68rem
      border-radius 4px 12px 12px 4px

    .cc-tags
      gap .28rem

    .cc-tag
      min-height 1.4rem
      height 1.4rem
      padding 0 .44rem
      border-radius 7px
      font-size .66rem
      max-width 100%
      overflow hidden

      svg
        width .68rem
        height .68rem

    .cc-reply .cc-tag
      min-height 1.36rem
      height 1.36rem
      font-size .65rem
      padding 0 .4rem

    .cc-toolbar
      flex-wrap wrap
      gap .35rem
      margin-top .95rem
      padding .4rem

    .cc-toolbar .cc-sort-btn
      height 1.5rem
      padding 0 .46rem
      font-size .68rem

/* ===== v9.1 细节修正：引用主题 important 覆盖、原生圆点、桌面单行与窄屏工具条对齐 ===== */
.community-comments
  .cc-editor-hint
    display none

  .cc-floor
    margin-right .28rem

  .cc-md-quote
    border-left 3px solid #3bb17e !important
    color var(--cc-ink) !important

  .cc-md-list
    padding-left 1.2rem !important
    list-style-type disc !important

    li
      padding-left .15rem !important
      list-style-type disc !important

      &::before
        display none !important

      &::marker
        color #35a977

  .cc-editor-bar
    flex-wrap nowrap

  .cc-editor-tools,
  .cc-editor-actions
    flex-wrap nowrap

  .cc-editor-tools .cc-quick-emo
    width 1.85rem

@media (max-width: 860px)
  .community-comments
    .cc-editor-bar
      flex-direction column
      align-items stretch
      gap .5rem

    .cc-editor-tools,
    .cc-editor-actions
      width 100%
      flex-wrap nowrap
      align-items center

    .cc-editor-tools
      justify-content flex-start

    .cc-editor-actions
      justify-content flex-end

    .cc-draft-status
      margin-right auto

@media (max-width: 600px)
  .community-comments
    .cc-editor-actions .cc-preview-btn
      padding 0 .55rem

      span
        display inline

      svg
        width .8rem
        height .8rem

:root.dark .community-comments
  .cc-md-quote
    border-left-color #4bc596 !important

  .cc-md-list li::marker
    color #4bc596

/* ===== v10 体验与视觉精修：多行代码块、表情搜索、我的评论、昵称骰子与状态细节 ===== */
.community-comments
  .cc-nick-dice
    flex none
    display inline-flex
    align-items center
    justify-content center
    width 1.85rem
    height 1.85rem
    padding 0
    border none
    border-radius 9px
    background transparent
    color var(--cc-faint)
    cursor pointer
    transition background-color .18s ease, color .18s ease, transform .2s ease

    svg
      width .95rem
      height .95rem

    &:hover
      background rgba(53, 157, 119, .12)
      color #228a5e
      transform rotate(-12deg)

    &:active
      transform rotate(18deg) scale(.94)

  .cc-nick-row
    transition border-bottom-color .2s ease

    &:focus-within
      border-bottom-color rgba(53, 157, 119, .34)

    .cc-nick:focus
      background transparent !important
      border-color transparent !important
      box-shadow none !important

  .cc-nick-row.is-error
    animation cc-shake .38s ease

    .cc-nick
      border-color rgba(217, 83, 79, .55) !important
      background rgba(217, 83, 79, .05) !important

  .cc-mine-badge
    flex none
    display inline-flex
    align-items center
    padding .04rem .34rem
    border-radius 5px
    border 1px solid rgba(53, 157, 119, .28)
    background rgba(53, 157, 119, .09)
    color #238a5f
    font-size .62rem
    font-weight 600
    line-height 1.35

  .cc-mine-filter.is-active
    border-color rgba(53, 157, 119, .35) !important
    background rgba(53, 157, 119, .12) !important
    color #1e7d54 !important

  .cc-emoji-panel
    .cc-emoji-search
      display flex
      align-items center
      gap .4rem
      height 2.1rem
      padding 0 .65rem
      margin-bottom .5rem
      border 1px solid var(--cc-line)
      border-radius 10px
      background var(--cc-soft)
      transition border-color .18s ease, box-shadow .18s ease, background-color .18s ease

      &:focus-within
        border-color rgba(53, 157, 119, .4)
        background var(--cc-surface)
        box-shadow 0 0 0 3px rgba(53, 157, 119, .1)

      > svg
        flex none
        width .85rem
        height .85rem
        color var(--cc-faint)

      input
        flex 1
        min-width 0
        border none
        outline none
        background transparent
        color var(--cc-ink)
        font-family inherit
        font-size .78rem

        &::placeholder
          color var(--cc-faint)

    .cc-emoji-search-clear
      flex none
      width 1.25rem
      height 1.25rem
      padding 0
      border none
      border-radius 50%
      background rgba(120, 140, 130, .14)
      color var(--cc-muted)
      font-size .66rem
      line-height 1.25rem
      cursor pointer

    .cc-emoji-result-tip
      margin 0 0 .45rem
      color var(--cc-muted)
      font-size .73rem
      line-height 1.5

    .cc-emoji-grid
      max-height 14.5rem
      overflow-y auto
      scrollbar-width thin

  .cc-md-codeblock
    margin .58rem 0 !important
    border 1px solid rgba(45, 105, 75, .15) !important
    border-radius 12px !important
    overflow hidden !important
    background #f3f8f5 !important
    box-shadow none !important
    text-align left !important

  .cc-md-cb-bar
    display flex
    align-items center
    justify-content space-between
    gap .5rem
    padding .28rem .7rem
    border-bottom 1px solid rgba(45, 105, 75, .1)
    background rgba(53, 157, 119, .075)

  .cc-md-cb-lang
    font-family Consolas, Monaco, monospace
    font-size .68rem
    font-weight 600
    letter-spacing .04em
    color #287a56

  .cc-md-cb-copy
    height 1.4rem
    padding 0 .52rem
    border 1px solid rgba(53, 157, 119, .24)
    border-radius 6px
    background rgba(255, 255, 255, .88)
    color #237a54
    font-family inherit
    font-size .67rem
    font-weight 500
    line-height 1.3rem
    cursor pointer
    transition background-color .16s ease, color .16s ease, border-color .16s ease

    &:hover
      border-color #279568
      background #279568
      color #fff

    &.is-copied
      border-color #279568
      background #279568
      color #fff

  .cc-md-cb-pre
    margin 0 !important
    padding .68rem .85rem !important
    border none !important
    border-radius 0 !important
    background transparent !important
    box-shadow none !important
    overflow auto !important
    white-space pre !important
    text-align left !important
    line-height 1.65 !important
    max-height 340px !important

  .cc-md-cb-code
    display block !important
    margin 0 !important
    padding 0 !important
    border none !important
    border-radius 0 !important
    background transparent !important
    color #1d3126 !important
    font-family "JetBrains Mono", Consolas, Monaco, "Courier New", monospace !important
    font-size .8rem !important
    font-weight 400 !important
    line-height 1.65 !important
    white-space pre !important
    text-shadow none !important

  .cc-tags .cc-tag
    transition filter .18s ease, box-shadow .18s ease

    &:hover
      filter saturate(1.18)
      box-shadow 0 3px 10px -5px rgba(33, 126, 88, .28)

  @keyframes cc-shake
    0%, 100%
      transform translateX(0)
    20%
      transform translateX(-4px)
    40%
      transform translateX(4px)
    60%
      transform translateX(-3px)
    80%
      transform translateX(2px)

:root.dark .community-comments
  .cc-mine-badge
    border-color rgba(119, 216, 181, .28)
    background rgba(119, 216, 181, .1)
    color #8fd8c6

  .cc-mine-filter.is-active
    border-color rgba(119, 216, 181, .32) !important
    background rgba(119, 216, 181, .14) !important
    color #9be5cb !important

  .cc-md-codeblock
    border-color rgba(255, 255, 255, .09) !important
    background rgba(255, 255, 255, .035) !important

  .cc-md-cb-bar
    border-bottom-color rgba(255, 255, 255, .07)
    background rgba(119, 200, 167, .08)

  .cc-md-cb-lang
    color #8fd8c6

  .cc-md-cb-copy
    border-color rgba(143, 216, 198, .22)
    background rgba(255, 255, 255, .05)
    color #a8e3cf

    &:hover,
    &.is-copied
      border-color #35a977
      background #279568
      color #fff

  .cc-md-cb-code
    color #d8ede4 !important

@media (max-width: 600px)
  .community-comments
    .cc-nick-badge
      font-size .64rem
      padding .14rem .44rem

    .cc-md-cb-pre
      padding .6rem .7rem !important

    /* 「只看我的」与「只看作者」同时出现时，工具栏第二行仍紧凑排在同一行 */
    .cc-toolbar
      gap .24rem

    .cc-toolbar .cc-author-filter
      height 1.72rem
      padding 0 .38rem
      font-size .68rem

    .cc-toolbar .cc-sort
      margin-left auto

    .cc-toolbar .cc-sort-btn
      padding 0 .34rem
      font-size .66rem

    .cc-toolbar .cc-goto-compose
      height 1.72rem
      padding 0 .42rem
      font-size .68rem

/* ===== v11 沟通效率与氛围：@提及补全、点昵称筛人、热评角标、输入框自动增高 ===== */
.community-comments
  .cc-editor-area
    position relative

  .cc-author--filter
    cursor pointer
    transition color .16s ease

    &:hover,
    &:focus
      color #228a5e
      text-decoration underline
      text-underline-offset 3px

    &.is-filtering
      color #1e7d54
      text-decoration underline
      text-underline-offset 3px

  .cc-hot-badge
    flex none
    display inline-flex
    align-items center
    padding .04rem .4rem
    border-radius 6px
    border 1px solid rgba(218, 145, 42, .26)
    background linear-gradient(135deg, #fff7e6, #ffecd0)
    color #ad5d0d
    font-size .63rem
    font-weight 600
    line-height 1.35
    white-space nowrap

  .cc-mention-pop
    margin-top .55rem
    padding .48rem .62rem .55rem
    border 1px solid rgba(45, 110, 80, .14)
    border-radius 12px
    background #f5faf7
    animation cc-mention-in .18s ease

  .cc-mention-head
    display flex
    align-items center
    justify-content space-between
    flex-wrap wrap
    gap .3rem .6rem
    margin-bottom .38rem
    color var(--cc-muted)
    font-size .7rem
    font-weight 600

  .cc-mention-keys
    color var(--cc-faint)
    font-size .65rem
    font-weight 400

  .cc-mention-list
    display flex
    flex-wrap wrap
    gap .36rem

  .cc-mention-item
    display inline-flex
    align-items center
    max-width 100%
    box-sizing border-box
    gap .36rem
    height 1.9rem
    padding 0 .62rem 0 .36rem
    border 1px solid rgba(45, 110, 80, .14)
    border-radius 999px
    background #ffffff
    color var(--cc-ink)
    font-family inherit
    cursor pointer
    transition border-color .15s ease, background-color .15s ease, color .15s ease

    &.is-active
      border-color rgba(53, 157, 119, .42)
      background rgba(53, 157, 119, .13)
      color #1b734e

  .cc-mention-av
    flex none
    display inline-flex
    align-items center
    justify-content center
    width 1.3rem
    height 1.3rem
    border-radius 50%
    background var(--cc-av-bg, #e3f4ea)
    color var(--cc-av-fg, #1f7a52)
    font-size .68rem
    font-weight 700

  .cc-mention-name
    max-width 11rem
    overflow hidden
    text-overflow ellipsis
    white-space nowrap
    font-size .78rem
    font-weight 600

  @keyframes cc-mention-in
    from
      opacity 0
      transform translateY(-3px)
    to
      opacity 1
      transform translateY(0)

:root.dark .community-comments
  .cc-author--filter:hover,
  .cc-author--filter.is-filtering
    color #8fd8c6

  .cc-hot-badge
    border-color rgba(240, 175, 75, .28)
    background linear-gradient(135deg, rgba(240, 175, 75, .16), rgba(240, 175, 75, .09))
    color #f2c477

  .cc-mention-pop
    border-color rgba(173, 204, 191, .12)
    background rgba(255, 255, 255, .03)

  .cc-mention-item
    border-color rgba(173, 204, 191, .14)
    background rgba(255, 255, 255, .04)

    &.is-active
      border-color rgba(119, 216, 181, .38)
      background rgba(119, 216, 181, .15)
      color #9be5cb
</style>
