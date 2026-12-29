<template>
  <div class="comments-wrapper community-comments" :class="displayClass" v-show="isShowComments">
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
            @mouseup="syncSelectionBubble"
          ></textarea>

          <transition name="cc-emoji-fade">
            <div
              v-if="selBubble"
              class="cc-sel-bubble"
              :style="{ left: selBubble.x + 'px', top: selBubble.y + 'px' }"
              role="toolbar"
              aria-label="选中文字快速排版"
              @mousedown.prevent
            >
              <button type="button" class="cc-sb-btn cc-sb-bold" title="加粗 (Ctrl+B)" aria-label="加粗选中文字" @click="applySelFormat('bold')">B</button>
              <button type="button" class="cc-sb-btn cc-sb-italic" title="斜体 (Ctrl+I)" aria-label="斜体选中文字" @click="applySelFormat('italic')">I</button>
              <button type="button" class="cc-sb-btn cc-sb-del" title="删除线" aria-label="删除线选中文字" @click="applySelFormat('del')">S</button>
              <span class="cc-sb-sep" aria-hidden="true"></span>
              <button type="button" class="cc-sb-btn cc-sb-code" title="行内代码" aria-label="转为行内代码" @click="applySelFormat('code')">&lt;/&gt;</button>
              <button type="button" class="cc-sb-btn" title="插入链接 (Ctrl+K)" aria-label="给选中文字加链接" @click="applySelFormat('link')">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M6.5 9.5a2.8 2.8 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.6.6M9.5 6.5a2.8 2.8 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.6-.6"/></svg>
              </button>
              <button type="button" class="cc-sb-btn cc-sb-mark" title="荧光笔高亮" aria-label="荧光笔高亮选中文字" @click="applySelFormat('mark')">A</button>
              <button type="button" class="cc-sb-btn" title="插入图片（选中文本作为描述，选中的网址自动作为图片地址）" aria-label="插入图片" @click="applySelFormat('image')">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M2 2.8h12v10.4H2V2.8Z"/><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" d="m2.5 11.5 3.2-3.2 2.3 2.3 2.5-3 3 3.9"/><path fill="currentColor" d="M10.6 5.4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>
              </button>
              <button type="button" class="cc-sb-btn" title="引用所在行" aria-label="将所在行转为引用" @click="applySelFormat('quote')">&gt;</button>
            </div>
          </transition>

          <div v-if="previewMode" class="cc-preview-pane" aria-label="评论实时预览">
            <p v-if="!content.trim()" class="cc-preview-empty">输入内容后，这里会实时展示排版效果 ✨</p>
            <cc-rich-text v-else :text="content" class="cc-preview-text" :mention-names="mentionNames" @image-click="onImageClick" />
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
                    <button type="button" role="menuitem" @click="wrapSelection('==', '==', '高亮文字'); formatOpen = false">
                      <span class="cc-fmt-ico cc-fmt-mark">A</span><span>荧光笔高亮</span><kbd>==</kbd>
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
                    <button type="button" role="menuitem" @click="insertTable">
                      <span class="cc-fmt-ico">⊞</span><span>表格（3 列）</span><kbd>|</kbd>
                    </button>
                    <button type="button" role="menuitem" @click="insertImage">
                      <span class="cc-fmt-ico">▧</span><span>图片（选中网址可直接贴）</span><kbd>![]</kbd>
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
        ><span class="cc-only-word">只看</span>作者</button>
        <button
          v-if="myCommentIds.length || onlyMine"
          type="button"
          class="cc-author-filter cc-mine-filter"
          :class="{ 'is-active': onlyMine }"
          :aria-pressed="onlyMine ? 'true' : 'false'"
          title="只显示你在本台设备上发表过的评论"
          @click="onlyMine = !onlyMine"
        ><span class="cc-only-word">只看</span>我的</button>
        <button
          v-if="bookmarkedIds.length || onlyBookmark"
          type="button"
          class="cc-author-filter cc-bm-filter"
          :class="{ 'is-active': onlyBookmark }"
          :aria-pressed="onlyBookmark ? 'true' : 'false'"
          title="只显示你收藏的评论（收藏记录保存在本机浏览器）"
          @click="onlyBookmark = !onlyBookmark"
        ><svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 1.8h8c.5 0 .8.3.8.8v11.7l-4.8-3-4.8 3V2.6c0-.5.3-.8.8-.8Z"/></svg><span class="cc-only-word">只看</span>收藏</button>
        <button
          v-if="repliesToMeIds.length || onlyMentionMe"
          type="button"
          class="cc-author-filter cc-mention-me-filter"
          :class="{ 'is-active': onlyMentionMe, 'has-unread': unreadMentionIds.length > 0 }"
          :aria-pressed="onlyMentionMe ? 'true' : 'false'"
          title="只显示回复你或 @ 你的评论；带红点表示有未读互动"
          @click="toggleOnlyMentionMe"
        ><span class="cc-only-word">只看</span>@我的<span v-if="unreadMentionIds.length" class="cc-unread-pill" aria-label="未读互动数">{{ unreadMentionIds.length > 99 ? '99+' : unreadMentionIds.length }}</span></button>
        <button
          v-if="imageCommentIds.length || onlyImage"
          type="button"
          class="cc-author-filter cc-img-filter"
          :class="{ 'is-active': onlyImage }"
          :aria-pressed="onlyImage ? 'true' : 'false'"
          title="只看带图片的评论，并打开本页图片画廊（快捷键 I）"
          @click="toggleOnlyImage"
        ><svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M1.7 3.2h12.6c.4 0 .7.3.7.7v8.2c0 .4-.3.7-.7.7H1.7c-.4 0-.7-.3-.7-.7V3.9c0-.4.3-.7.7-.7Z"/><circle cx="5.2" cy="6.2" r="1.1" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" d="m2 11.2 3.6-3.3 2.6 2.3 2.3-2 3.5 3"/></svg>图片<span v-if="galleryItems.length" class="cc-img-count">{{ galleryItems.length }}</span></button>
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

      <div v-if="searchHistory.length && !searchQuery" class="cc-search-hist">
        <span class="cc-search-hist-label">最近搜索</span>
        <button
          v-for="term in searchHistory"
          :key="'sh-' + term"
          type="button"
          class="cc-search-hist-chip"
          :title="'点击搜索「' + term + '」'"
          @click="applySearchHistory(term)"
        >{{ term }}<span class="cc-search-hist-del" role="button" :aria-label="'删除搜索记录 ' + term" @click.stop="removeSearchHistory(term)">✕</span></button>
        <button type="button" class="cc-search-hist-clear" @click="clearSearchHistory">清空</button>
      </div>

      <p v-if="!loading && hasFilter && comments.length" class="cc-filter-summary">
        <template v-if="filterNick">只看「{{ filterNick }}」 · </template>筛选出 {{ tree.length }} 条主评论<template v-if="visibleReplyCount"> · {{ visibleReplyCount }} 条回复</template>
        <span v-if="searchHighlightQuery" class="cc-hit-note">关键词已高亮</span>
        <button type="button" class="cc-link" @click="clearFilters">清除筛选</button>
      </p>

      <div v-if="!loading && comments.length" class="cc-subbar">
        <span class="cc-subbar-info"><strong>{{ participantCount }}</strong> 人参与 · {{ comments.length }} 条评论 · {{ replyCount }} 条回复<template v-if="hasFilter">（筛选中）</template></span>
        <div class="cc-subbar-right">
          <div class="cc-outline-wrap">
            <button
              type="button"
              class="cc-outline-btn"
              :class="{ 'is-active': outlineOpen }"
              title="评论小地图：浏览所有楼层（快捷键 M）"
              aria-label="评论小地图"
              :aria-expanded="outlineOpen ? 'true' : 'false'"
              @click.stop="toggleOutlinePop"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M1.8 3.2 5.6 2l4.8 1.8L14.2 2.6v10.2l-3.8 1.2-4.8-1.8-3.8 1.2V3.2Z"/><path fill="none" stroke="currentColor" stroke-width="1.3" d="M5.6 2v10.2M10.4 3.8V13.8"/></svg>
              <span>地图</span>
            </button>
            <transition name="cc-emoji-fade">
              <div v-if="outlineOpen" class="cc-outline-pop" role="dialog" aria-label="评论楼层小地图" @click.stop>
                <div class="cc-outline-head"><span>评论小地图</span><span class="cc-outline-total">共 {{ outlineItems.length }} 楼 · 点击直达</span></div>
                <div class="cc-outline-list">
                  <button
                    v-for="o in outlineItems"
                    :key="'ol-' + o.id"
                    type="button"
                    class="cc-outline-item"
                    :class="{ 'is-active': outlineActiveId === o.id, 'is-mine': o.isMine }"
                    @click="jumpOutlineTo(o.id)"
                  >
                    <span class="cc-outline-floor">#{{ o.floor }}</span>
                    <span class="cc-outline-main">
                      <span class="cc-outline-nick">{{ o.nick }}<em v-if="o.isMine">我</em></span>
                      <span class="cc-outline-snip">{{ o.snippet || '（无文字）' }}</span>
                    </span>
                    <span class="cc-outline-stats"><span v-if="o.replies" title="回复数">💬{{ o.replies }}</span><span v-if="o.likes" title="点赞数">👍{{ o.likes }}</span></span>
                  </button>
                </div>
              </div>
            </transition>
          </div>
          <div class="cc-display-wrap">
            <button
              type="button"
              class="cc-display-btn"
              :class="{ 'is-active': displayOpen }"
              title="评论显示设置（快捷键 O）"
              aria-label="评论显示设置"
              :aria-expanded="displayOpen ? 'true' : 'false'"
              @click.stop="toggleDisplayPop"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M2.2 4h11.6M2.2 8h11.6M2.2 12h11.6"/><circle cx="5.4" cy="4" r="1.6" fill="currentColor"/><circle cx="10.4" cy="8" r="1.6" fill="currentColor"/><circle cx="6.4" cy="12" r="1.6" fill="currentColor"/></svg>
            </button>
            <transition name="cc-emoji-fade">
              <div v-if="displayOpen" class="cc-display-pop" role="dialog" aria-label="评论显示设置" @click.stop>
                <div class="cc-display-head">显示设置</div>
                <div class="cc-display-row">
                  <span>正文字号</span>
                  <div class="cc-display-seg" role="group" aria-label="正文字号">
                    <button v-for="f in ['sm', 'md', 'lg']" :key="'fs-' + f" type="button" :class="{ 'is-active': displayPrefs.fontSize === f }" @click="setDisplayPref('fontSize', f)">{{ f === 'sm' ? '小' : f === 'md' ? '标准' : '大' }}</button>
                  </div>
                </div>
                <div class="cc-display-row">
                  <span>列表密度</span>
                  <div class="cc-display-seg" role="group" aria-label="列表密度">
                    <button type="button" :class="{ 'is-active': displayPrefs.density === 'cozy' }" @click="setDisplayPref('density', 'cozy')">舒适</button>
                    <button type="button" :class="{ 'is-active': displayPrefs.density === 'compact' }" @click="setDisplayPref('density', 'compact')">紧凑</button>
                  </div>
                </div>
                <div class="cc-display-row">
                  <span>显示头像</span>
                  <button type="button" class="cc-display-switch" :class="{ 'is-on': displayPrefs.showAvatar }" role="switch" :aria-checked="displayPrefs.showAvatar ? 'true' : 'false'" @click="setDisplayPref('showAvatar', !displayPrefs.showAvatar)"><i></i></button>
                </div>
                <div class="cc-display-row">
                  <span>显示时间 / 归属地 / 设备</span>
                  <button type="button" class="cc-display-switch" :class="{ 'is-on': displayPrefs.showMeta }" role="switch" :aria-checked="displayPrefs.showMeta ? 'true' : 'false'" @click="setDisplayPref('showMeta', !displayPrefs.showMeta)"><i></i></button>
                </div>
                <p class="cc-display-tip">偏好仅保存在本机浏览器</p>
              </div>
            </transition>
          </div>
          <div class="cc-jump-wrap">
            <button
              type="button"
              class="cc-jump-btn"
              :class="{ 'is-active': jumpOpen }"
              title="按楼层号跳转（快捷键 G）"
              aria-label="按楼层号跳转"
              :aria-expanded="jumpOpen ? 'true' : 'false'"
              @click.stop="toggleJumpPop"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6.2 2.5h1.4l-.5 3h3l.5-3H12l-.5 3H14v1.4h-2.8l-.4 2.6H13v1.4h-3.5l-.5 3H7.6l.5-3h-3l-.5 3H3.2l.5-3H2v-1.4h2.4l.4-2.6H2.5V5.5H5l.5-3H6.2Zm.7 4.4-.4 2.6h3l.4-2.6h-3Z" transform="translate(0 -.2)"/></svg>
              <span>楼层</span>
            </button>
            <transition name="cc-emoji-fade">
              <div v-if="jumpOpen" class="cc-jump-pop" role="dialog" aria-label="跳转到指定楼层" @click.stop>
                <div class="cc-jump-head">跳转到楼层 <span>共 {{ rootTotal }} 楼</span></div>
                <div class="cc-jump-row">
                  <input
                    v-model="jumpInput"
                    class="cc-jump-input"
                    type="number"
                    min="1"
                    :max="rootTotal || 1"
                    placeholder="输入楼层号…"
                    aria-label="楼层号"
                    @keydown.enter.prevent="jumpToFloor(jumpInput)"
                  >
                  <button type="button" class="cc-jump-go" @click="jumpToFloor(jumpInput)">跳转</button>
                </div>
                <div class="cc-jump-quick">
                  <button type="button" @click="jumpToFloor(1)">第 1 楼</button>
                  <button type="button" @click="jumpToLastFloor">最新一楼</button>
                  <button type="button" @click="jumpToTopFloor">点赞最多</button>
                </div>
              </div>
            </transition>
          </div>
          <button
            type="button"
            class="cc-export-btn"
            title="导出本页全部评论为 Markdown 文件（.md）"
            aria-label="导出本页评论为 Markdown"
            @click="exportCommentsMarkdown"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M8 2.2v7.6m0 0L5.2 7M8 9.8 10.8 7M2.8 11.2v1.6c0 .6.4 1 1 1h8.4c.6 0 1-.4 1-1v-1.6"/></svg>
          </button>
          <div class="cc-kbd-wrap">
            <button
              type="button"
              class="cc-kbd-btn"
              :class="{ 'is-active': kbdOpen }"
              title="键盘快捷键（按 H 打开）"
              aria-label="键盘快捷键说明"
              :aria-expanded="kbdOpen ? 'true' : 'false'"
              @click.stop="kbdOpen = !kbdOpen"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M1.8 4h12.4c.5 0 .8.3.8.8v6.4c0 .5-.3.8-.8.8H1.8c-.5 0-.8-.3-.8-.8V4.8c0-.5.3-.8.8-.8Z"/><path fill="currentColor" d="M3 6h1.2v1H3V6Zm2.2 0h1.2v1H5.2V6Zm2.2 0h1.2v1H7.4V6Zm2.2 0h1.2v1H9.6V6Zm2.2 0h1.2v1h-1.2V6ZM4 8.4h8v1H4v-1Z"/></svg>
            </button>
            <transition name="cc-emoji-fade">
              <div v-if="kbdOpen" class="cc-kbd-pop" role="dialog" aria-label="键盘快捷键说明" @click.stop>
                <div class="cc-kbd-head">键盘快捷键</div>
                <div class="cc-kbd-row"><span>搜索评论</span><kbd>S</kbd></div>
                <div class="cc-kbd-row"><span>聚焦写评论</span><kbd>C</kbd></div>
                <div class="cc-kbd-row"><span>下一楼 / 上一楼</span><span class="cc-kbd-keys"><kbd>J</kbd><kbd>K</kbd></span></div>
                <div class="cc-kbd-row"><span>跳转楼层</span><kbd>G</kbd></div>
                <div class="cc-kbd-row"><span>选中楼进对话视图</span><kbd>F</kbd></div>
                <div class="cc-kbd-row"><span>只看图片评论</span><kbd>I</kbd></div>
                <div class="cc-kbd-row"><span>评论小地图</span><kbd>M</kbd></div>
                <div class="cc-kbd-row"><span>显示设置</span><kbd>O</kbd></div>
                <div class="cc-kbd-row"><span>打开本面板</span><kbd>H</kbd></div>
                <div class="cc-kbd-row"><span>发送评论</span><kbd>Ctrl + Enter</kbd></div>
                <div class="cc-kbd-row"><span>收起回复框 / 浮层</span><kbd>Esc</kbd></div>
                <p class="cc-kbd-tip">输入框聚焦时单键快捷键不会触发</p>
              </div>
            </transition>
          </div>
          <button
            v-if="replyCount > 0"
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
      </div>

      <div v-if="!loading && (myCommentIds.length || onlyMine) && comments.length" class="cc-footprint-bar">
        <span class="cc-footprint-icon" aria-hidden="true">{{ myFootprintLevel.icon }}</span>
        <span class="cc-footprint-title">我的足迹</span>
        <span class="cc-footprint-level">{{ myFootprintLevel.label }}</span>
        <span class="cc-footprint-stat">发言 <strong>{{ myStats.count }}</strong> 条</span>
        <span class="cc-footprint-stat">收获 <strong>{{ myStats.likes }}</strong> 赞</span>
        <span class="cc-footprint-stat">被回复 <strong>{{ myStats.replies }}</strong> 次</span>
        <button type="button" class="cc-footprint-toggle" :class="{ 'is-active': onlyMine }" @click="toggleOnlyMineFromFootprint">
          {{ onlyMine ? '查看全部' : '看我的' }} →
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

      <transition name="cc-fade">
        <div v-if="threadFocusId && currentFocusRoot" class="cc-thread-banner" role="status">
          <div class="cc-thread-banner-left">
            <span class="cc-thread-badge">#{{ floorMap[threadFocusId] || '?' }}</span>
            <div class="cc-thread-banner-text">
              <strong>正在查看单楼讨论</strong>
              <span>{{ currentFocusRoot.nick }} · {{ visibleReplies(currentFocusRoot).length }} 条回复<template v-if="threadOwnerOnly">（仅楼主）</template></span>
            </div>
            <button
              v-if="currentFocusRoot.replies.some(r => r.nick === currentFocusRoot.nick)"
              type="button"
              class="cc-owner-only-btn"
              :class="{ 'is-active': threadOwnerOnly }"
              :aria-pressed="threadOwnerOnly ? 'true' : 'false'"
              title="只显示楼主本人在本楼的发言"
              @click="threadOwnerOnly = !threadOwnerOnly"
            >只看楼主</button>
          </div>
          <div class="cc-thread-banner-actions">
            <button type="button" class="cc-thread-reply-btn" @click="replyToFocusRoot">回复本楼</button>
            <button type="button" class="cc-thread-exit" title="退出单楼讨论（快捷键 Esc）" @click="exitThreadFocus">退出 ✕</button>
          </div>
        </div>
      </transition>

      <transition name="cc-fade">
        <div v-if="lastReadHint && !threadFocusId" class="cc-resume-bar" role="status">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 1.8h8c.5 0 .8.3.8.8v11.7l-4.8-3-4.8 3V2.6c0-.5.3-.8.8-.8Z"/></svg>
          <span class="cc-resume-text">上次读到 <strong>#{{ lastReadHint.floor }} 楼</strong><template v-if="lastReadHint.freshCount"> · 此后新增 {{ lastReadHint.freshCount }} 条发言</template></span>
          <button type="button" class="cc-resume-go" @click="resumeLastRead">继续阅读 →</button>
          <button type="button" class="cc-resume-close" aria-label="关闭阅读位置提示" @click="lastReadHint = null">✕</button>
        </div>
      </transition>

      <div v-if="onlyImage && galleryItems.length" class="cc-gallery-wall" aria-label="本页评论图片画廊">
        <div class="cc-gallery-head">
          <span class="cc-gallery-title">本页图片画廊 <span class="cc-gallery-count">{{ galleryItems.length }} 张</span></span>
          <span class="cc-gallery-tip">点击图片进入大图浏览，左右可切换</span>
        </div>
        <div class="cc-gallery-grid">
          <button
            v-for="(img, gi) in galleryItems"
            :key="'gw-' + gi + '-' + img.url"
            type="button"
            class="cc-gallery-tile"
            :title="(img.alt || '评论图片') + ' · ' + img.nick + '（#' + img.floor + ' 楼）'"
            @click="openGalleryAt(gi)"
          >
            <img :src="img.url" :alt="img.alt || '评论图片'" loading="lazy" referrerpolicy="no-referrer">
            <span class="cc-gallery-tile-meta">#{{ img.floor }} · {{ img.nick }}<template v-if="img.isReply"> · 回复</template></span>
          </button>
        </div>
      </div>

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
          <template v-for="entry in displayEntries">
            <div v-if="entry.type === 'date'" :key="entry.key" class="cc-date-divider">
              <span class="cc-date-label">{{ entry.label }}</span>
              <span class="cc-date-line" aria-hidden="true"></span>
              <span class="cc-date-count">{{ entry.count }} 条</span>
            </div>
            <article
              v-else
              :id="'cc-' + entry.item.id"
              :key="entry.item.id"
              class="cc-item"
              :class="{ 'is-new': entry.item.id === newId, 'is-anchor': anchorId === entry.item.id, 'is-fresh': newCommentIds.includes(entry.item.id), 'is-kbd-focus': kbdFocusId === entry.item.id }"
              :style="{ '--cc-delay': Math.min(entry.idx * 45, 270) + 'ms' }"
            >
            <template v-for="item in [entry.item]">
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
                <span v-if="hotThreadIds.includes(item.id)" class="cc-buzz-badge" title="热议讨论（楼中楼回复 ≥3 条的前 2 个主楼）">💬 热议</span>
                <span v-if="unreadHighlightIds.includes(item.id)" class="cc-unread-badge" title="与你有关的未读互动">新互动</span>
                <span v-if="isBookmarked(item.id)" class="cc-bm-flag" title="已收藏（本机可见）">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 1.8h8c.5 0 .8.3.8.8v11.7l-4.8-3-4.8 3V2.6c0-.5.3-.8.8-.8Z"/></svg>
                </span>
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
                        <button type="button" role="menuitem" @click="copyMarkdownQuote(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 3h5v5H2V3Zm1.5 1.5V6.5H5.5V4.5H3.5ZM9 3h5v5H9V3Zm1.5 1.5V6.5H12.5V4.5H10.5ZM3 10h10v1.3H3V10Zm0 2.5h7v1.3H3v-1.3Z"/></svg>
                          复制 Markdown 引用
                        </button>
                        <button type="button" role="menuitem" :class="{ 'cc-menu-bm-on': isBookmarked(item.id) }" @click="toggleBookmark(item.id)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path :fill="isBookmarked(item.id) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M4.2 2.2h7.6c.3 0 .5.2.5.5v11l-4.3-2.7-4.3 2.7v-11c0-.3.2-.5.5-.5Z"/></svg>
                          {{ isBookmarked(item.id) ? '取消收藏' : '收藏本楼' }}
                        </button>
                        <button type="button" role="menuitem" @click="enterThreadFocus(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d="M2.5 5.5V3h2.5M11 3h2.5v2.5M13.5 10.5V13H11M5 13H2.5v-2.5"/><circle cx="8" cy="8" r="2.2" fill="currentColor"/></svg>
                          只看本楼讨论
                        </button>
                        <button type="button" role="menuitem" @click="markReadPosition(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.2 2h7.6c.4 0 .7.3.7.7V14L8 11.4 3.5 14V2.7c0-.4.3-.7.7-.7Z" opacity=".85"/></svg>
                          标记阅读进度
                        </button>
                        <button type="button" role="menuitem" @click="openShareCard(item)">
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M2.2 2.5h11.6v8.2H9.4l-2.6 2.8V10.7H2.2V2.5Z"/><path fill="currentColor" d="M4.4 5h7.2v1H4.4V5Zm0 2.6h4.6v1H4.4v-1Z"/></svg>
                          生成分享卡片
                        </button>
                      </div>
                    </transition>
                  </div>
                </div>
              </div>
              <cc-rich-text
                :text="item.content"
                :mention-names="mentionNames"
                :highlight="searchHighlightQuery"
                class="cc-text"
                :class="textClampClass(item)"
                @mention-click="onMentionChipClick"
                @image-click="onImageClick"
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

              <transition name="cc-emoji-fade">
                <div v-if="inlineReplyFor && inlineReplyFor.id === item.id" class="cc-inline-box" :data-inline-for="item.id" @click.stop>
                  <div class="cc-inline-head">
                    <span class="cc-inline-title"><span class="cc-inline-arrow" aria-hidden="true">↩</span> 回复 <strong>@{{ inlineReplyFor.nick }}</strong></span>
                    <div class="cc-inline-head-actions">
                      <button type="button" class="cc-inline-full" title="把草稿搬到上方完整编辑器，支持代码块、排版与预览" @click="expandInlineToMain">完整编辑器 ↗</button>
                      <button type="button" class="cc-inline-close" aria-label="收起回复框" @click="cancelInlineReply">✕</button>
                    </div>
                  </div>
                  <textarea
                    v-model="inlineContent"
                    class="cc-inline-textarea"
                    rows="2"
                    maxlength="2100"
                    :placeholder="'回复 @' + inlineReplyFor.nick + '…（Ctrl + Enter 发送，@ 可提及）'"
                    @input="onInlineInput"
                    @keydown="onInlineKeydown"
                  ></textarea>
                  <div v-if="inlineMentionOpen && inlineMentionCandidates.length" class="cc-mention-pop cc-mention-pop--inline" role="listbox" aria-label="就地回复提及用户" @click.stop>
                    <div class="cc-mention-head">
                      <span>提及评论里的人</span>
                      <span class="cc-mention-keys">↑↓ 选择 · Enter 插入 · Esc 关闭</span>
                    </div>
                    <div class="cc-mention-list">
                      <button
                        v-for="(name, mi) in inlineMentionCandidates"
                        :key="'im-' + name"
                        type="button"
                        class="cc-mention-item"
                        :class="{ 'is-active': mi === inlineMentionIndex }"
                        role="option"
                        :aria-selected="mi === inlineMentionIndex ? 'true' : 'false'"
                        @mouseenter="inlineMentionIndex = mi"
                        @click="selectInlineMention(name)"
                      >
                        <span class="cc-mention-av" :style="avatarStyle(name)" aria-hidden="true">{{ avatar(name) }}</span>
                        <span class="cc-mention-name">{{ name }}</span>
                      </button>
                    </div>
                  </div>
                  <div class="cc-inline-foot">
                    <div class="cc-inline-quick">
                      <input v-model="nick" type="text" class="cc-inline-nick" maxlength="30" placeholder="昵称" aria-label="回复昵称">
                      <button v-for="em in inlineQuickEmojis" :key="'iq-' + em" type="button" class="cc-inline-em" :aria-label="'插入表情 ' + em" @click="insertInlineEmoji(em)">{{ em }}</button>
                    </div>
                    <div class="cc-inline-actions">
                      <span class="cc-inline-count" :class="{ 'is-over': inlineContent.length > 2000 }">{{ inlineContent.length }}/2000</span>
                      <button type="button" class="cc-inline-cancel" @click="cancelInlineReply">取消</button>
                      <button type="button" class="cc-inline-submit" :disabled="inlineSubmitting || !nick.trim() || !inlineContent.trim() || inlineContent.length > 2000" @click="submitInlineReply">{{ inlineSubmitting ? '发表中…' : '发表回复' }}</button>
                    </div>
                  </div>
                  <p v-if="inlineError" class="cc-inline-error" role="alert">{{ inlineError }}</p>
                </div>
              </transition>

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
                      <span v-if="unreadHighlightIds.includes(reply.id)" class="cc-unread-badge" title="回复你或 @ 你的新互动">新互动</span>
                      <span v-if="isBookmarked(reply.id)" class="cc-bm-flag" title="已收藏（本机可见）">
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 1.8h8c.5 0 .8.3.8.8v11.7l-4.8-3-4.8 3V2.6c0-.5.3-.8.8-.8Z"/></svg>
                      </span>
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
                              <button type="button" role="menuitem" @click="copyMarkdownQuote(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 3h5v5H2V3Zm1.5 1.5V6.5H5.5V4.5H3.5ZM9 3h5v5H9V3Zm1.5 1.5V6.5H12.5V4.5H10.5ZM3 10h10v1.3H3V10Zm0 2.5h7v1.3H3v-1.3Z"/></svg>
                                复制 Markdown 引用
                              </button>
                              <button type="button" role="menuitem" :class="{ 'cc-menu-bm-on': isBookmarked(reply.id) }" @click="toggleBookmark(reply.id)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path :fill="isBookmarked(reply.id) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M4.2 2.2h7.6c.3 0 .5.2.5.5v11l-4.3-2.7-4.3 2.7v-11c0-.3.2-.5.5-.5Z"/></svg>
                                {{ isBookmarked(reply.id) ? '取消收藏' : '收藏评论' }}
                              </button>
                              <button type="button" role="menuitem" @click="enterThreadFocus(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d="M2.5 5.5V3h2.5M11 3h2.5v2.5M13.5 10.5V13H11M5 13H2.5v-2.5"/><circle cx="8" cy="8" r="2.2" fill="currentColor"/></svg>
                                只看所在楼讨论
                              </button>
                              <button type="button" role="menuitem" @click="markReadPosition(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.2 2h7.6c.4 0 .7.3.7.7V14L8 11.4 3.5 14V2.7c0-.4.3-.7.7-.7Z" opacity=".85"/></svg>
                                标记阅读进度
                              </button>
                              <button type="button" role="menuitem" @click="openShareCard(reply)">
                                <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M2.2 2.5h11.6v8.2H9.4l-2.6 2.8V10.7H2.2V2.5Z"/><path fill="currentColor" d="M4.4 5h7.2v1H4.4V5Zm0 2.6h4.6v1H4.4v-1Z"/></svg>
                                生成分享卡片
                              </button>
                            </div>
                          </transition>
                        </div>
                      </div>
                    </div>
                    <cc-rich-text
                      :text="reply.content"
                      :mention-names="mentionNames"
                      :highlight="searchHighlightQuery"
                      class="cc-text"
                      :class="textClampClass(reply)"
                      @mention-click="onMentionChipClick"
                      @image-click="onImageClick"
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

                    <transition name="cc-emoji-fade">
                      <div v-if="inlineReplyFor && inlineReplyFor.id === reply.id" class="cc-inline-box cc-inline-box--nested" :data-inline-for="reply.id" @click.stop>
                        <div class="cc-inline-head">
                          <span class="cc-inline-title"><span class="cc-inline-arrow" aria-hidden="true">↩</span> 回复 <strong>@{{ inlineReplyFor.nick }}</strong></span>
                          <div class="cc-inline-head-actions">
                            <button type="button" class="cc-inline-full" title="把草稿搬到上方完整编辑器，支持代码块、排版与预览" @click="expandInlineToMain">完整编辑器 ↗</button>
                            <button type="button" class="cc-inline-close" aria-label="收起回复框" @click="cancelInlineReply">✕</button>
                          </div>
                        </div>
                        <textarea
                          v-model="inlineContent"
                          class="cc-inline-textarea"
                          rows="2"
                          maxlength="2100"
                          :placeholder="'回复 @' + inlineReplyFor.nick + '…（Ctrl + Enter 发送，@ 可提及）'"
                          @input="onInlineInput"
                          @keydown="onInlineKeydown"
                        ></textarea>
                        <div v-if="inlineMentionOpen && inlineMentionCandidates.length" class="cc-mention-pop cc-mention-pop--inline" role="listbox" aria-label="就地回复提及用户" @click.stop>
                          <div class="cc-mention-head">
                            <span>提及评论里的人</span>
                            <span class="cc-mention-keys">↑↓ 选择 · Enter 插入 · Esc 关闭</span>
                          </div>
                          <div class="cc-mention-list">
                            <button
                              v-for="(name, mi) in inlineMentionCandidates"
                              :key="'imr-' + name"
                              type="button"
                              class="cc-mention-item"
                              :class="{ 'is-active': mi === inlineMentionIndex }"
                              role="option"
                              :aria-selected="mi === inlineMentionIndex ? 'true' : 'false'"
                              @mouseenter="inlineMentionIndex = mi"
                              @click="selectInlineMention(name)"
                            >
                              <span class="cc-mention-av" :style="avatarStyle(name)" aria-hidden="true">{{ avatar(name) }}</span>
                              <span class="cc-mention-name">{{ name }}</span>
                            </button>
                          </div>
                        </div>
                        <div class="cc-inline-foot">
                          <div class="cc-inline-quick">
                            <input v-model="nick" type="text" class="cc-inline-nick" maxlength="30" placeholder="昵称" aria-label="回复昵称">
                            <button v-for="em in inlineQuickEmojis" :key="'in-' + em" type="button" class="cc-inline-em" :aria-label="'插入表情 ' + em" @click="insertInlineEmoji(em)">{{ em }}</button>
                          </div>
                          <div class="cc-inline-actions">
                            <span class="cc-inline-count" :class="{ 'is-over': inlineContent.length > 2000 }">{{ inlineContent.length }}/2000</span>
                            <button type="button" class="cc-inline-cancel" @click="cancelInlineReply">取消</button>
                            <button type="button" class="cc-inline-submit" :disabled="inlineSubmitting || !nick.trim() || !inlineContent.trim() || inlineContent.length > 2000" @click="submitInlineReply">{{ inlineSubmitting ? '发表中…' : '发表回复' }}</button>
                          </div>
                        </div>
                        <p v-if="inlineError" class="cc-inline-error" role="alert">{{ inlineError }}</p>
                      </div>
                    </transition>
                  </div>
                </article>
                <button
                  v-if="!isThreadClosed(item) && item.replies.length > 3 && threadFocusId !== item.id"
                  type="button"
                  class="cc-thread-toggle"
                  @click="toggleThread(item.id)"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true" :style="{ transform: isThreadOpen(item) ? 'rotate(180deg)' : 'none' }"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M4 6l4 4 4-4"/></svg>
                  {{ isThreadOpen(item) ? '收起回复' : ('展开其余 ' + (item.replies.length - 3) + ' 条回复') }}
                </button>
              </div>
            </div>
            </template>
            </article>
          </template>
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

    <transition name="cc-lb-fade">
      <div v-if="lightbox" ref="lightboxEl" class="cc-lightbox" role="dialog" aria-modal="true" aria-label="图片大图预览" @click.self="closeLightbox">
        <div class="cc-lb-top">
          <div class="cc-lb-title">
            <span class="cc-lb-name">{{ currentLightboxItem ? (currentLightboxItem.alt || '图片预览') : '图片预览' }}</span>
            <span v-if="lightbox.items.length > 1" class="cc-lb-counter">{{ lightbox.index + 1 }} / {{ lightbox.items.length }}</span>
          </div>
          <div class="cc-lb-top-actions">
            <button type="button" class="cc-lb-tool" :class="{ 'is-on': lightbox.zoom }" @click="lightbox.zoom = !lightbox.zoom">{{ lightbox.zoom ? '适应屏幕' : '放大查看' }}</button>
            <a v-if="currentLightboxItem" class="cc-lb-link" :href="currentLightboxItem.url" target="_blank" rel="noopener noreferrer" @click.stop>原图 ↗</a>
            <button type="button" class="cc-lb-close" aria-label="关闭图片预览" @click="closeLightbox">✕</button>
          </div>
        </div>
        <div class="cc-lb-stage" @click.self="closeLightbox">
          <button v-if="lightbox.items.length > 1" type="button" class="cc-lb-nav cc-lb-prev" aria-label="上一张图片" @click.stop="stepLightbox(-1)">‹</button>
          <div v-if="currentLightboxItem" class="cc-lb-img-box" :class="{ 'is-zoomed': lightbox.zoom }" title="点击切换放大 / 适应屏幕" @click="lightbox.zoom = !lightbox.zoom">
            <img class="cc-lb-img" :src="currentLightboxItem.url" :alt="currentLightboxItem.alt || '评论图片'">
          </div>
          <button v-if="lightbox.items.length > 1" type="button" class="cc-lb-nav cc-lb-next" aria-label="下一张图片" @click.stop="stepLightbox(1)">›</button>
        </div>
        <p class="cc-lb-foot">点击图片可切换放大 · ← → 切换 · Esc 或点击空白处关闭</p>
      </div>
    </transition>

    <transition name="cc-fade">
      <div v-if="toast" class="cc-toast" :class="{ 'cc-toast--action': toastUndo }" role="status">
        <span>{{ toast }}</span>
        <button v-if="toastUndo" type="button" class="cc-toast-undo" @click="undoClearContent">撤销</button>
      </div>
    </transition>

    <transition name="cc-lb-fade">
      <div v-if="shareCard" ref="shareEl" class="cc-share-modal" role="dialog" aria-modal="true" aria-label="评论分享卡片" @click.self="closeShareCard">
        <div class="cc-share-sheet">
          <div class="cc-share-head">
            <span class="cc-share-title">分享卡片 · #{{ shareCard.floor }} 楼</span>
            <button type="button" class="cc-share-close" aria-label="关闭分享卡片" @click="closeShareCard">✕</button>
          </div>
          <div class="cc-share-preview">
            <img :src="shareCard.dataUrl" :alt="'第 ' + shareCard.floor + ' 楼评论分享卡片'">
          </div>
          <div class="cc-share-actions">
            <div class="cc-share-theme" role="group" aria-label="卡片风格">
              <button type="button" :class="{ 'is-active': shareCard.theme === 'light' }" @click="setShareTheme('light')">浅色</button>
              <button type="button" :class="{ 'is-active': shareCard.theme === 'dark' }" @click="setShareTheme('dark')">暗色</button>
            </div>
            <button type="button" class="cc-share-primary" @click="downloadShareCard">下载 PNG</button>
            <button type="button" class="cc-share-btn" @click="copyShareCardImage">复制图片</button>
            <button type="button" class="cc-share-btn" @click="copyShareCardLink">复制链接</button>
          </div>
          <p class="cc-share-tip">可保存图片分享到聊天或社交平台 · Esc 关闭</p>
        </div>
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
import CcRichText, { isEmojiOnly, extractCommentImages } from '@theme/components/CcRichText.js'
import { renderShareCard } from '@theme/helpers/commentShareCard.js'

const NICK_KEY = 'pxdks-blog-nick'
const RECENT_EMOJI_KEY = 'pxdks-cc-recent-emojis'
const DEFAULT_RECENT_EMOJIS = ['😄', '👍', '❤️', '🎉', '😂', '🔥', '✨', '🤔', '🙏', '🥰', '💡', '🚀']
const QUICK_EMOJIS = ['😄', '👍', '🎉']
const DRAFT_PREFIX = 'pxdks-blog-draft:'
const MY_COMMENTS_KEY = 'pxdks-cc-my-comments'
const BOOKMARKS_KEY = 'pxdks-cc-bookmarks'
const SEEN_KEY_PREFIX = 'pxdks-cc-seen:'
const READ_POS_PREFIX = 'pxdks-cc-lastread:'
const SEARCH_HISTORY_PREFIX = 'pxdks-cc-search-history:'
const DISPLAY_KEY = 'pxdks-cc-display'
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
      bookmarkedIds: [],
      onlyBookmark: false,
      onlyMentionMe: false,
      onlyImage: false,
      searchHistory: [],
      unreadMentionIds: [],
      unreadHighlightIds: [],
      inlineMentionOpen: false,
      inlineMentionQuery: '',
      inlineMentionIndex: 0,
      inlineMentionStart: -1,
      jumpOpen: false,
      jumpInput: '',
      selBubble: null,
      nickError: false,
      filterNick: '',
      mentionOpen: false,
      mentionQuery: '',
      mentionIndex: 0,
      mentionStart: -1,
      inlineReplyFor: null,
      inlineContent: '',
      inlineError: '',
      inlineSubmitting: false,
      inlineDrafts: {},
      inlineQuickEmojis: ['😄', '👍', '❤️', '🔥', '🎉'],
      kbdOpen: false,
      kbdFocusId: '',
      threadFocusId: '',
      threadOwnerOnly: false,
      lastReadHint: null,
      lastReadWriteId: '',
      lightbox: null,
      displayOpen: false,
      displayPrefs: { fontSize: 'md', density: 'cozy', showMeta: true, showAvatar: true },
      outlineOpen: false,
      outlineActiveId: '',
      shareCard: null,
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
    displayClass () {
      const p = this.displayPrefs || {}
      return [
        'cc-fs-' + (p.fontSize === 'sm' || p.fontSize === 'lg' ? p.fontSize : 'md'),
        'cc-density-' + (p.density === 'compact' ? 'compact' : 'cozy'),
        ...(p.showMeta === false ? ['cc-hide-meta'] : []),
        ...(p.showAvatar === false ? ['cc-hide-avatar'] : [])
      ]
    },
    outlineItems () {
      return this.displayTree.map((item, idx) => ({
        id: item.id,
        nick: item.nick,
        floor: this.floorMap[item.id] || idx + 1,
        snippet: this.outlineSnippet(item.content),
        replies: (item.replies || []).length,
        likes: Number(item.likes) || 0,
        isMine: this.isMine(item.id)
      }))
    },
    hasFilter () {
      return !!this.searchQuery.trim() || this.onlyAuthor || this.onlyMine || !!this.filterNick || this.onlyBookmark || this.onlyMentionMe || this.onlyImage
    },
    imageCommentIds () {
      const out = []
      this.comments.forEach(c => {
        if (extractCommentImages(this.displayContent(c.content)).length) out.push(c.id)
      })
      return out
    },
    galleryItems () {
      const items = []
      const seenUrl = new Set()
      const push = (text, meta) => {
        const list = extractCommentImages(this.displayContent(text))
        list.forEach(img => {
          if (seenUrl.has(img.url)) return
          seenUrl.add(img.url)
          items.push(Object.assign({ url: img.url, alt: img.alt }, meta))
        })
      }
      this.displayTree.forEach(root => {
        push(root.content, { nick: root.nick, floor: this.floorMap[root.id] || '?', id: root.id, isReply: false })
        ;(root.replies || []).forEach(r => push(r.content, { nick: r.nick, floor: this.floorMap[root.id] || '?', id: r.id, isReply: true }))
      })
      return items
    },
    showDateDividers () {
      return this.sortOrder !== 'hot' && !this.threadFocusId && this.displayTree.length > 1
    },
    displayEntries () {
      const list = this.displayTree
      if (!this.showDateDividers) return list.map((item, idx) => ({ type: 'item', item, idx }))
      const dayKey = ts => {
        const d = new Date(ts)
        return isNaN(d.getTime()) ? '' : d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
      }
      const counts = {}
      list.forEach(item => { const k = dayKey(item.createdAt); counts[k] = (counts[k] || 0) + 1 })
      const out = []
      let prev = ''
      list.forEach((item, idx) => {
        const k = dayKey(item.createdAt)
        if (k !== prev) {
          out.push({ type: 'date', key: 'd-' + k + '-' + idx, label: this.dateGroupLabel(item.createdAt), count: counts[k] || 1 })
          prev = k
        }
        out.push({ type: 'item', item, idx })
      })
      return out
    },
    myStats () {
      const mySet = new Set(this.myCommentIds)
      const byId = {}
      this.comments.forEach(c => { byId[c.id] = c })
      let likes = 0
      let replies = 0
      this.comments.forEach(c => {
        if (mySet.has(c.id)) likes += Number(c.likes) || 0
        if (c.parentId && !mySet.has(c.id)) {
          const p = byId[c.parentId]
          if (mySet.has(c.parentId) || (p && p.parentId && mySet.has(p.parentId))) replies++
        }
      })
      return { count: this.myCommentIds.length, likes, replies }
    },
    myFootprintLevel () {
      const n = this.myStats.count
      if (n >= 10) return { icon: '🏆', label: '话痨' }
      if (n >= 5) return { icon: '🔥', label: '活跃' }
      if (n >= 2) return { icon: '🌿', label: '常客' }
      return { icon: '🌱', label: '初来乍到' }
    },
    repliesToMeIds () {
      const mySet = new Set(this.myCommentIds)
      const myNick = (this.nick || '').trim()
      const byId = {}
      this.comments.forEach(c => { byId[c.id] = c })
      const out = []
      this.comments.forEach(c => {
        if (!c || mySet.has(c.id)) return
        let hitParent = false
        if (c.parentId) {
          if (mySet.has(c.parentId)) hitParent = true
          else {
            const p = byId[c.parentId]
            if (p && p.parentId && mySet.has(p.parentId)) hitParent = true
          }
        }
        const hitAt = myNick.length >= 2 && String(c.content || '').indexOf('@' + myNick) !== -1
        if (hitParent || hitAt) out.push(c.id)
      })
      return out
    },
    repliesToMeSet () {
      return new Set(this.repliesToMeIds)
    },
    inlineMentionCandidates () {
      return this.computeMentionList(this.inlineMentionQuery)
    },
    rootTotal () {
      return buildTree(this.comments).length
    },
    participantCount () {
      const set = new Set()
      this.comments.forEach(c => { const n = String(c.nick || '').trim(); if (n) set.add(n) })
      return set.size
    },
    hotThreadIds () {
      return buildTree(this.comments)
        .filter(r => r.replies.length >= 3)
        .sort((a, b) => b.replies.length - a.replies.length)
        .slice(0, 2)
        .map(r => r.id)
    },
    hotCommentIds () {
      return buildTree(this.comments)
        .filter(r => (Number(r.likes) || 0) >= 5)
        .sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0))
        .slice(0, 3)
        .map(r => r.id)
    },
    mentionCandidates () {
      return this.computeMentionList(this.mentionQuery)
    },
    emojiTabs () {
      return [{ key: 'recent', icon: '🕒', label: '最近', list: this.recentEmojis }].concat(this.emojiGroups)
    },
    tree () {
      const roots = buildTree(this.comments)
      const q = this.searchQuery.trim().toLowerCase()
      let out = roots
      if (q || this.onlyAuthor || this.onlyMine || this.filterNick || this.onlyBookmark || this.onlyMentionMe || this.onlyImage) {
        out = roots
          .map(root => {
            const rootMatch = this.matchesItem(root, q)
            const replies = rootMatch ? root.replies : root.replies.filter(r => this.matchesItem(r, q))
            return Object.assign({}, root, { replies })
          })
          .filter(root => this.matchesItem(root, q) || root.replies.length > 0)
      }
      if (this.threadFocusId) {
        out = out.filter(r => r.id === this.threadFocusId)
        if (this.threadOwnerOnly) {
          out = out.map(r => Object.assign({}, r, { replies: r.replies.filter(x => x.nick === r.nick) }))
        }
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
    mentionNames () {
      const seen = new Set()
      this.comments.forEach(c => {
        const n = String(c.nick || '').trim()
        if (n) seen.add(n)
      })
      return Array.from(seen)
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
    },
    searchHighlightQuery () {
      const q = this.searchQuery.trim()
      if (!q) return ''
      // 纯字母数字至少 2 个字符才高亮，避免单字母满屏误标；含中文则 1 字即可
      return q.length >= 2 || /[一-龥]/.test(q) ? q : ''
    },
    currentFocusRoot () {
      if (!this.threadFocusId) return null
      return buildTree(this.comments).find(r => r.id === this.threadFocusId) || null
    },
    currentLightboxItem () {
      if (!this.lightbox || !this.lightbox.items.length) return null
      return this.lightbox.items[this.lightbox.index] || null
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
        this.loadSearchHistory()
        if (this.isShowComments) this.resetAndLoad()
      }
    },
    searchQuery (val) {
      clearTimeout(this._searchHistTimer)
      const q = String(val || '').trim()
      if (!q) return
      this._searchHistTimer = setTimeout(() => this.saveSearchHistory(q), 500)
    },
    content () {
      this.$nextTick(() => this.autoGrowEditor())
      if (this.suppressDraft) return
      this.draftNotice = false
      this.draftSaved = false
      clearTimeout(this.draftTimer)
    clearTimeout(this._selTimer)
      this.draftTimer = setTimeout(() => this.saveDraftNow(), 350)
    },
    previewMode (val) {
      if (val) this.selBubble = null
      if (!val) this.$nextTick(() => this.autoGrowEditor())
    },
    inlineContent (val) {
      if (this.inlineReplyFor && this.inlineReplyFor.id) {
        this.inlineDrafts[this.inlineReplyFor.id] = val
      }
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
      const savedBm = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]')
      if (Array.isArray(savedBm)) this.bookmarkedIds = savedBm.filter(id => typeof id === 'string' && id)
    } catch (error) {
      this.nick = this.nick || ''
    }
    this.loadDisplayPrefs()
    this.loadSearchHistory()
    this.restoreDraft()
    this.$nextTick(() => this.autoGrowEditor())
    document.addEventListener('click', this.handleDocClick)
    document.addEventListener('keydown', this.handleDocKeydown)
    window.addEventListener('hashchange', this.checkHashAnchor)
    window.addEventListener('scroll', this.onWindowScroll, { passive: true })
    window.addEventListener('resize', this.onWindowResize)
    document.addEventListener('selectionchange', this.onSelectionChange)
    this.readTrackReady = false
    this._readTrackTimer = setTimeout(() => { this.readTrackReady = true }, 4000)
    if (this.isShowComments) this.loadComments()
  },
  beforeDestroy () {
    document.removeEventListener('click', this.handleDocClick)
    document.removeEventListener('keydown', this.handleDocKeydown)
    window.removeEventListener('hashchange', this.checkHashAnchor)
    window.removeEventListener('scroll', this.onWindowScroll)
    window.removeEventListener('resize', this.onWindowScroll)
    window.removeEventListener('resize', this.onWindowResize)
    document.removeEventListener('selectionchange', this.onSelectionChange)
    if (this._bodyOverflowBeforeLb !== undefined && typeof document !== 'undefined') {
      document.body.style.overflow = this._bodyOverflowBeforeLb
      this._bodyOverflowBeforeLb = undefined
    }
    if (this._lightboxDomEl && this._lightboxDomEl.parentNode === document.body) {
      this.lightbox = null
      document.body.removeChild(this._lightboxDomEl)
    }
    this._lightboxDomEl = null
    if (this._shareDomEl && this._shareDomEl.parentNode === document.body) {
      this.shareCard = null
      document.body.removeChild(this._shareDomEl)
    }
    this._shareDomEl = null
    if (this._shareOverflowBefore !== undefined) {
      document.body.style.overflow = this._shareOverflowBefore
      this._shareOverflowBefore = undefined
    }
    clearTimeout(this._readTrackTimer)
    clearTimeout(this.readSaveTimer)
    clearTimeout(this.draftTimer)
    clearTimeout(this._searchHistTimer)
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
        if (!target.closest('.cc-kbd-wrap')) this.kbdOpen = false
        if (!target.closest('.cc-mention-pop') && !target.closest('.cc-inline-textarea')) this.inlineMentionOpen = false
        if (!target.closest('.cc-jump-wrap')) this.jumpOpen = false
        if (!target.closest('.cc-display-wrap')) this.displayOpen = false
        if (!target.closest('.cc-outline-wrap')) this.outlineOpen = false
      }
    },
    handleDocKeydown (e) {
      if (this.shareCard) {
        if (e.key === 'Escape') { e.preventDefault(); this.closeShareCard(); return }
        return
      }
      if (this.lightbox) {
        if (e.key === 'Escape') { e.preventDefault(); this.closeLightbox(); return }
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.stepLightbox(-1); return }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.stepLightbox(1); return }
        return
      }
      if (e.key === 'Escape') {
        this.mentionOpen = false
        this.inlineMentionOpen = false
        this.emojiOpen = false
        this.formatOpen = false
        this.menuFor = ''
        this.refPreview = null
        this.kbdOpen = false
        this.jumpOpen = false
        this.displayOpen = false
        this.outlineOpen = false
        this.selBubble = null
        this.kbdFocusId = ''
        if (this.inlineReplyFor) this.cancelInlineReply()
        else if (this.threadFocusId) this.exitThreadFocus()
        return
      }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target
      const tag = target && target.tagName ? String(target.tagName).toUpperCase() : ''
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)
      if (isTyping) return
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault()
        this.focusSearchInput()
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault()
        this.focusComposer()
      } else if (e.key === 'j' || e.key === 'J') {
        e.preventDefault()
        this.stepFloor(1)
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault()
        this.stepFloor(-1)
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault()
        this.kbdOpen = !this.kbdOpen
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault()
        this.toggleJumpPop()
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        const target = this.kbdFocusId ? this.comments.find(c => c.id === this.kbdFocusId) : null
        if (target) this.enterThreadFocus(target)
        else this.showToast('先用 J / K 选中一楼，再按 F 只看该楼讨论')
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault()
        this.toggleOnlyImage()
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        this.toggleOutlinePop()
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault()
        this.toggleDisplayPop()
      }
    },
    onWindowResize () {
      this.hideSelBubble()
      this.onWindowScroll()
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
      if (this.threadFocusId && this.threadFocusId !== rootId) {
        this.threadFocusId = ''
        this.threadOwnerOnly = false
      }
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
      if (this.onlyBookmark && !this.isBookmarked(item.id)) return false
      if (this.onlyMentionMe && !this.repliesToMeSet.has(item.id)) return false
      if (this.onlyImage && !this.imageCommentIds.includes(item.id)) return false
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
      this.onlyBookmark = false
      this.onlyMentionMe = false
      this.onlyImage = false
      this.filterNick = ''
      this.threadFocusId = ''
      this.threadOwnerOnly = false
    },
    dateGroupLabel (createdAt) {
      const d = new Date(createdAt)
      if (isNaN(d.getTime())) return '日期未知'
      const day = val => {
        const x = new Date(val)
        return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate()
      }
      const today = day(new Date())
      const yesterday = day(Date.now() - 86400000)
      const key = day(d)
      const md = (d.getMonth() + 1) + '月' + d.getDate() + '日'
      const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]
      if (key === today) return '今天 · ' + md
      if (key === yesterday) return '昨天 · ' + md
      return md + ' · ' + week
    },
    loadDisplayPrefs () {
      try {
        const saved = JSON.parse(localStorage.getItem(DISPLAY_KEY) || 'null')
        if (saved && typeof saved === 'object') {
          this.displayPrefs = Object.assign({}, this.displayPrefs, {
            fontSize: ['sm', 'md', 'lg'].indexOf(saved.fontSize) !== -1 ? saved.fontSize : 'md',
            density: saved.density === 'compact' ? 'compact' : 'cozy',
            showMeta: saved.showMeta !== false,
            showAvatar: saved.showAvatar !== false
          })
        }
      } catch (e) { /* 忽略损坏的本地偏好 */ }
    },
    setDisplayPref (key, val) {
      this.$set(this.displayPrefs, key, val)
      try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(this.displayPrefs)) } catch (e) { /* ignore */ }
    },
    toggleDisplayPop () {
      this.displayOpen = !this.displayOpen
      if (this.displayOpen) this.outlineOpen = false
    },
    toggleOutlinePop () {
      this.outlineOpen = !this.outlineOpen
      if (this.outlineOpen) {
        this.displayOpen = false
        this.updateOutlineActive()
      }
    },
    outlineSnippet (text) {
      return String(this.displayContent(text) || '').replace(/\s+/g, ' ').trim().slice(0, 46)
    },
    updateOutlineActive () {
      if (!this.outlineOpen || !this.$el || !this.$el.querySelector) return
      const listEl = this.$el.querySelector('.cc-list')
      if (!listEl) return
      const line = window.innerHeight * 0.34
      const items = listEl.querySelectorAll(':scope > .cc-item')
      let id = ''
      for (let i = 0; i < items.length; i++) {
        const r = items[i].getBoundingClientRect()
        if (r.bottom > line) { id = items[i].id.replace(/^cc-/, ''); break }
      }
      if (id) this.outlineActiveId = id
    },
    jumpOutlineTo (id) {
      this.outlineOpen = false
      this.outlineActiveId = id
      this.$nextTick(() => this.jumpToComment(id))
    },
    isDarkTheme () {
      if (typeof document === 'undefined') return false
      if (document.documentElement.classList.contains('dark')) return true
      try {
        const tc = getComputedStyle(document.documentElement).getPropertyValue('--text-color') || ''
        const rgb = tc.match(/\d+/g)
        return !!(rgb && rgb.length >= 3 && (Number(rgb[0]) + Number(rgb[1]) + Number(rgb[2])) / 3 > 150)
      } catch (e) { return false }
    },
    openShareCard (item) {
      this.menuFor = ''
      if (!item) return
      const url = window.location.origin + window.location.pathname + '#cc-' + item.id
      const theme = this.isDarkTheme() ? 'dark' : 'light'
      const opts = {
        nick: item.nick,
        content: this.displayContent(item.content),
        floor: this.floorMap[item.id] || '1',
        time: this.fullTime(item.createdAt),
        location: this.hasLocation(item.location) ? this.locationText(item.location) : '',
        device: this.deviceText(item.device),
        url,
        avatarChar: this.avatar(item.nick),
        isAuthor: this.isAuthor(item.nick),
        theme
      }
      const dataUrl = renderShareCard(opts)
      if (!dataUrl) { this.showToast('当前浏览器不支持生成图片卡片'); return }
      this.shareCard = Object.assign({ item, url }, opts, { dataUrl })
      if (this._shareOverflowBefore === undefined) {
        this._shareOverflowBefore = document.body.style.overflow
        document.body.style.overflow = 'hidden'
      }
      this.$nextTick(() => {
        const el = this.$refs.shareEl
        if (el && el.parentNode !== document.body) {
          document.body.appendChild(el)
          this._shareDomEl = el
        }
      })
    },
    setShareTheme (theme) {
      if (!this.shareCard || this.shareCard.theme === theme) return
      const dataUrl = renderShareCard(Object.assign({}, this.shareCard, { theme }))
      if (dataUrl) this.$set(this.shareCard, 'dataUrl', dataUrl)
      this.$set(this.shareCard, 'theme', theme)
    },
    closeShareCard () {
      this.shareCard = null
      if (this._shareOverflowBefore !== undefined) {
        document.body.style.overflow = this._shareOverflowBefore
        this._shareOverflowBefore = undefined
      }
    },
    downloadShareCard () {
      if (!this.shareCard) return
      const a = document.createElement('a')
      a.href = this.shareCard.dataUrl
      a.download = '评论卡片-#' + this.shareCard.floor + '-' + String(this.shareCard.item.nick || '访客').replace(/[\\/:*?"<>|]/g, '_') + '.png'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      this.showToast('分享卡片已下载')
    },
    async copyShareCardImage () {
      if (!this.shareCard) return
      try {
        const blob = await (await fetch(this.shareCard.dataUrl)).blob()
        if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          this.showToast('图片已复制到剪贴板')
          return
        }
      } catch (e) { /* 退回到提示下载 */ }
      this.showToast('复制图片失败，可点「下载 PNG」保存')
    },
    async copyShareCardLink () {
      if (!this.shareCard) return
      const ok = await this.copyText(this.shareCard.url)
      this.showToast(ok ? '已复制本楼直达链接' : '复制失败，请手动复制地址栏链接')
    },
    toggleOnlyImage () {
      this.onlyImage = !this.onlyImage
      if (this.onlyImage && !this.galleryItems.length) this.showToast('当前筛选结果里还没有图片')
    },
    loadSearchHistory () {
      try {
        const saved = JSON.parse(localStorage.getItem(SEARCH_HISTORY_PREFIX + this.pagePath) || '[]')
        this.searchHistory = Array.isArray(saved) ? saved.filter(x => typeof x === 'string' && x.trim()).slice(0, 5) : []
      } catch (e) { this.searchHistory = [] }
    },
    saveSearchHistory (q) {
      const val = String(q || '').trim()
      if (!val) return
      const next = [val].concat(this.searchHistory.filter(x => x !== val)).slice(0, 5)
      this.searchHistory = next
      try { localStorage.setItem(SEARCH_HISTORY_PREFIX + this.pagePath, JSON.stringify(next)) } catch (e) {}
    },
    applySearchHistory (q) {
      this.searchQuery = this.searchQuery === q ? '' : q
      this.$nextTick(() => this.focusSearchInput())
    },
    removeSearchHistory (q) {
      this.searchHistory = this.searchHistory.filter(x => x !== q)
      try { localStorage.setItem(SEARCH_HISTORY_PREFIX + this.pagePath, JSON.stringify(this.searchHistory)) } catch (e) {}
    },
    clearSearchHistory () {
      this.searchHistory = []
      try { localStorage.removeItem(SEARCH_HISTORY_PREFIX + this.pagePath) } catch (e) {}
    },
    toggleOnlyMineFromFootprint () {
      this.onlyMine = !this.onlyMine
    },
    toggleOnlyMentionMe () {
      this.onlyMentionMe = !this.onlyMentionMe
      if (this.onlyMentionMe) {
        this.unreadMentionIds = []
        this.menuFor = ''
        this.formatOpen = false
      } else {
        this.unreadHighlightIds = []
      }
    },
    computeMentionList (query) {
      const q = String(query || '').trim().toLowerCase()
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
    trackSeenComments (list, isRefresh) {
      if (!this.pagePath) return
      const key = SEEN_KEY_PREFIX + this.pagePath
      const ids = (Array.isArray(list) ? list : []).map(c => c.id).filter(Boolean)
      let prev = null
      try { prev = JSON.parse(localStorage.getItem(key) || 'null') } catch (e) { prev = null }
      if (!Array.isArray(prev)) {
        try { localStorage.setItem(key, JSON.stringify(ids.slice(-600))) } catch (e) {}
        return
      }
      const prevSet = new Set(prev)
      const newIds = ids.filter(id => !prevSet.has(id))
      const nextStored = prev.concat(newIds).slice(-600)
      try { localStorage.setItem(key, JSON.stringify(nextStored)) } catch (e) {}
      if (!newIds.length) return
      const newSet = new Set(newIds)
      const related = this.repliesToMeIds.filter(id => newSet.has(id))
      if (!related.length) return
      this.unreadHighlightIds = Array.from(new Set(this.unreadHighlightIds.concat(related)))
      if (!this.onlyMentionMe) {
        this.unreadMentionIds = Array.from(new Set(this.unreadMentionIds.concat(related)))
      }
    },
    isBookmarked (id) {
      return !!id && this.bookmarkedIds.includes(id)
    },
    toggleBookmark (id) {
      if (!id) return
      this.menuFor = ''
      if (this.isBookmarked(id)) {
        this.bookmarkedIds = this.bookmarkedIds.filter(bid => bid !== id)
        this.showToast('已取消收藏')
      } else {
        this.bookmarkedIds = [id].concat(this.bookmarkedIds).slice(0, 300)
        this.showToast('已收藏本楼（仅保存在本机浏览器）')
      }
      try { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(this.bookmarkedIds)) } catch (e) {}
    },
    async copyMarkdownQuote (item) {
      this.menuFor = ''
      const url = window.location.origin + window.location.pathname + '#cc-' + item.id
      const floor = this.floorMap[item.id]
      const label = item.nick + (floor ? ' 的第 ' + floor + ' 楼' : '')
      const body = String(this.displayContent(item.content) || '').split('\n').map(l => '> ' + l).join('\n')
      const md = '> **' + label + '**\n>\n' + body + '\n\n[' + label + '的原评论](' + url + ')'
      const ok = await this.copyText(md)
      this.showToast(ok ? '已复制 Markdown 引用格式' : '复制失败，请手动复制')
    },
    toggleJumpPop () {
      this.jumpOpen = !this.jumpOpen
      this.kbdOpen = false
      this.menuFor = ''
      if (this.jumpOpen) {
        this.$nextTick(() => {
          const inp = this.$el && this.$el.querySelector('.cc-jump-input')
          if (inp) inp.focus()
        })
      }
    },
    jumpToFloor (val) {
      const total = this.rootTotal
      const n = parseInt(String(val || '').trim(), 10)
      if (!n || n < 1 || n > total) {
        this.showToast('本帖共 ' + total + ' 楼，请输入 1–' + total + ' 之间的楼层号')
        return
      }
      const roots = buildTree(this.comments)
      const target = roots[n - 1]
      if (!target) return
      this.jumpOpen = false
      this.jumpInput = ''
      this.clearFilters()
      this.jumpToComment(target.id)
    },
    jumpToLastFloor () {
      if (this.rootTotal) this.jumpToFloor(this.rootTotal)
    },
    jumpToTopFloor () {
      const roots = buildTree(this.comments).slice().sort((a, b) =>
        (Number(b.likes) || 0) - (Number(a.likes) || 0) || b.replies.length - a.replies.length
      )
      if (!roots.length) return
      const id = roots[0].id
      const floor = this.floorMap[id] || 1
      this.jumpOpen = false
      this.jumpInput = ''
      this.clearFilters()
      this.jumpToComment(id)
      this.showToast('已跳到点赞最多的第 ' + floor + ' 楼')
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
        this.trackReadPosition()
        this.updateOutlineActive()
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
      let list = item.replies || []
      if (this.threadFocusId === item.id && this.threadOwnerOnly) {
        list = list.filter(r => r.nick === item.nick)
      }
      if (this.isThreadClosed(item)) return []
      if (this.hasFilter || this.isThreadOpen(item)) return list
      return list.slice(0, 3)
    },
    isThreadOpen (item) {
      return this.openThreads.includes(item.id) || this.hasFilter || this.threadFocusId === item.id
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
      const plain = this.displayContent(item.content).replace(/\s+/g, ' ').trim()
      const snippet = plain.length > 72 ? plain.slice(0, 72) + '…' : plain
      const quote = '> @' + item.nick + '：' + snippet + '\n'
      const current = this.inlineReplyFor && this.inlineReplyFor.id === item.id ? this.inlineContent : (this.inlineDrafts[item.id] || '')
      this.openInlineReply(item, true)
      if (!current.includes(quote.trim())) {
        this.inlineContent = quote + current
      }
      this.$nextTick(() => {
        const ta = this.$el && this.$el.querySelector('.cc-inline-textarea')
        if (ta && ta.setSelectionRange) {
          try { ta.setSelectionRange(quote.length, quote.length) } catch (e) {}
        }
      })
    },
    focusSearchInput () {
      const input = this.$el && this.$el.querySelector('.cc-search-input')
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' })
        input.focus()
      }
    },
    stepFloor (dir) {
      const ids = this.displayTree.map(r => r.id)
      if (!ids.length) return
      let idx = ids.indexOf(this.kbdFocusId)
      if (idx === -1) idx = dir > 0 ? -1 : 0
      const next = Math.max(0, Math.min(ids.length - 1, idx + dir))
      const id = ids[next]
      this.kbdFocusId = id
      this.$nextTick(() => {
        const el = document.getElementById('cc-' + id)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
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
    insertImage () {
      this.formatOpen = false
      if (this.previewMode) this.previewMode = false
      const editor = this.$refs.editor
      const content = this.content || ''
      const start = editor && typeof editor.selectionStart === 'number' ? Math.min(editor.selectionStart, content.length) : content.length
      const end = editor && typeof editor.selectionEnd === 'number' ? Math.min(editor.selectionEnd, content.length) : content.length
      const selected = content.slice(start, end).trim()
      let alt = '图片描述'
      let url = 'https://'
      if (/^https?:\/\//i.test(selected)) {
        alt = '图片'
        url = selected
      } else if (selected) {
        alt = selected.replace(/[\[\]\n]/g, '').slice(0, 40) || '图片描述'
      }
      const insert = '![' + alt + '](' + url + ')'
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
          // 光标落在括号内的地址处并选中默认 https://，用户粘贴图片链接即可直接替换
          const urlStart = start + alt.length + 4
          editor.setSelectionRange(urlStart, urlStart + url.length)
        } catch (e) {}
      })
    },
    openLightboxItems (items, index) {
      if (!items || !items.length) return
      if (this._bodyOverflowBeforeLb === undefined) {
        this._bodyOverflowBeforeLb = document.body.style.overflow
        document.body.style.overflow = 'hidden'
      }
      this.selBubble = null
      this.lightbox = { items, index: Math.max(0, Math.min(index || 0, items.length - 1)), zoom: false }
      // 挂到 body 顶层，避免被文章容器的层叠上下文或看板娘压住
      this.$nextTick(() => {
        const el = this.$refs.lightboxEl
        if (el && el.parentNode !== document.body) {
          document.body.appendChild(el)
          this._lightboxDomEl = el
        }
      })
    },
    onImageClick (payload) {
      if (!payload || !payload.url) return
      const items = this.galleryItems.slice()
      if (!items.some(it => it.url === payload.url)) {
        items.push({ url: payload.url, alt: payload.alt || '' })
      }
      const index = items.findIndex(it => it.url === payload.url)
      this.openLightboxItems(items, index < 0 ? 0 : index)
    },
    openGalleryAt (index) {
      this.openLightboxItems(this.galleryItems, index)
    },
    closeLightbox () {
      this.lightbox = null
      this._lightboxDomEl = null
      if (this._bodyOverflowBeforeLb !== undefined) {
        document.body.style.overflow = this._bodyOverflowBeforeLb
        this._bodyOverflowBeforeLb = undefined
      }
    },
    stepLightbox (dir) {
      if (!this.lightbox || !this.lightbox.items.length) return
      const len = this.lightbox.items.length
      this.lightbox.index = (this.lightbox.index + dir + len) % len
      this.lightbox.zoom = false
    },
    enterThreadFocus (itemOrId) {
      const comment = typeof itemOrId === 'string' ? this.comments.find(c => c.id === itemOrId) : itemOrId
      if (!comment) return
      this.menuFor = ''
      const rootId = this.revealComment(comment) || comment.id
      this.clearFilters()
      this.threadFocusId = rootId
      this.threadOwnerOnly = false
      this.sortOrder = 'asc'
      this.ensureThreadOpen(Object.assign({}, comment, { parentId: rootId }))
      this.closedThreads = this.closedThreads.filter(id => id !== rootId)
      this.openThreads = Array.from(new Set(this.openThreads.concat(rootId)))
      this.$nextTick(() => {
        const list = this.$el && this.$el.querySelector('.cc-list')
        if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      this.showToast('已进入第 ' + (this.floorMap[rootId] || '') + ' 楼单楼讨论，按 Esc 退出')
    },
    exitThreadFocus () {
      this.threadFocusId = ''
      this.threadOwnerOnly = false
    },
    replyToFocusRoot () {
      if (!this.currentFocusRoot) return
      const root = this.currentFocusRoot
      const id = root.id
      this.openInlineReply(root, true)
      this.$nextTick(() => {
        const el = document.getElementById('cc-' + id)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    },
    rootIdOf (comment) {
      if (!comment) return ''
      const byId = new Map(this.comments.map(c => [c.id, c]))
      let cur = comment
      const seen = new Set()
      while (cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
        seen.add(cur.id)
        cur = byId.get(cur.parentId)
      }
      return cur.id
    },
    writeReadPosition (comment, silent) {
      const rootId = this.rootIdOf(comment)
      if (!rootId) return
      this.lastReadWriteId = rootId
      try { localStorage.setItem(READ_POS_PREFIX + this.pagePath, JSON.stringify({ id: rootId, at: Date.now() })) } catch (e) {}
      if (!silent) this.showToast('已记住阅读位置：第 ' + (this.floorMap[rootId] || '') + ' 楼')
    },
    markReadPosition (item) {
      this.menuFor = ''
      this.writeReadPosition(item, false)
    },
    checkLastReadHint () {
      if (!this.comments.length || typeof window === 'undefined') return
      let entry = null
      try { entry = JSON.parse(localStorage.getItem(READ_POS_PREFIX + this.pagePath) || 'null') } catch (e) {}
      if (!entry || !entry.id) return
      this.lastReadWriteId = entry.id
      if (Date.now() - Number(entry.at || 0) > 30 * 24 * 3600 * 1000) return
      const target = this.comments.find(c => c.id === entry.id)
      if (!target) return
      const roots = buildTree(this.comments)
      const rootIdx = roots.findIndex(r => r.id === target.id)
      // 第一楼本身就在顶部，没必要弹出续读提示
      if (rootIdx <= 0) return
      const freshCount = this.comments.filter(c => String(c.createdAt || '') > String(target.createdAt || '')).length
      this.lastReadHint = { id: target.id, floor: this.floorMap[target.id] || rootIdx + 1, freshCount }
    },
    resumeLastRead () {
      if (!this.lastReadHint) return
      const id = this.lastReadHint.id
      this.lastReadHint = null
      this.jumpToComment(id)
    },
    trackReadPosition () {
      if (!this.readTrackReady || this.loading || this.fallback || this.hasFilter || this.threadFocusId || !this.$el) return
      const now = Date.now()
      if (now - (this._lastReadSaveTs || 0) < 900) return
      const listEl = this.$el.querySelector('.cc-list')
      if (!listEl) return
      const line = window.innerHeight * 0.38
      const listRect = listEl.getBoundingClientRect()
      if (listRect.top > line || listRect.bottom < line) return
      const items = listEl.querySelectorAll(':scope > .cc-item')
      if (!items.length) return
      let currentId = ''
      for (let i = 0; i < items.length; i++) {
        const r = items[i].getBoundingClientRect()
        if (r.bottom > line) { currentId = items[i].id.replace(/^cc-/, ''); break }
      }
      if (!currentId || currentId === this.lastReadWriteId) return
      const target = this.comments.find(c => c.id === currentId)
      if (!target) return
      this._lastReadSaveTs = now
      this.writeReadPosition(target, true)
    },
    insertTable () {
      this.formatOpen = false
      if (this.previewMode) this.previewMode = false
      const template = '| 项目 | 优点 | 适合场景 |\n| --- | --- | --- |\n| 方案 A | 上手快 | 日常记录 |\n| 方案 B | 自定义强 | 深度折腾 |'
      const editor = this.$refs.editor
      const content = this.content || ''
      const start = editor && typeof editor.selectionStart === 'number' ? Math.min(editor.selectionStart, content.length) : content.length
      const end = editor && typeof editor.selectionEnd === 'number' ? Math.min(editor.selectionEnd, content.length) : content.length
      const beforePad = start > 0 && !content.slice(0, start).endsWith('\n') ? '\n\n' : ''
      const afterPad = end < content.length && !content.slice(end).startsWith('\n') ? '\n\n' : '\n'
      const insert = beforePad + template + afterPad
      if (content.length - (end - start) + insert.length > 2000) {
        this.formError = '评论内容请控制在 2000 字以内'
        return
      }
      this.formError = ''
      this.selBubble = null
      this.content = content.slice(0, start) + insert + content.slice(end)
      this.$nextTick(() => {
        if (!editor) return
        editor.focus()
        const cellStart = start + beforePad.length + 2
        try { editor.setSelectionRange(cellStart, cellStart + 2) } catch (e) {}
      })
    },
    onSelectionChange () {
      clearTimeout(this._selTimer)
      this._selTimer = setTimeout(() => this.syncSelectionBubble(), 30)
    },
    syncSelectionBubble () {
      if (this.previewMode || this.submitting) { this.selBubble = null; return }
      const ed = this.$refs.editor
      if (!ed || document.activeElement !== ed) { this.selBubble = null; return }
      const start = ed.selectionStart
      const end = ed.selectionEnd
      if (typeof start !== 'number' || typeof end !== 'number' || end - start < 1) {
        this.selBubble = null
        return
      }
      const area = this.$refs.emojiArea
      if (!area) { this.selBubble = null; return }
      try {
        const style = window.getComputedStyle(ed)
        const mirror = document.createElement('div')
        const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textTransform', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderLeftWidth', 'borderRightWidth']
        mirror.style.position = 'absolute'
        mirror.style.left = '-9999px'
        mirror.style.top = '0'
        mirror.style.height = 'auto'
        mirror.style.boxSizing = 'border-box'
        mirror.style.width = ed.offsetWidth + 'px'
        mirror.style.whiteSpace = 'pre-wrap'
        mirror.style.wordWrap = 'break-word'
        mirror.style.visibility = 'hidden'
        props.forEach(p => { mirror.style[p] = style[p] })
        mirror.textContent = ed.value.slice(0, start)
        const marker = document.createElement('span')
        marker.textContent = '​'
        mirror.appendChild(marker)
        document.body.appendChild(mirror)
        const cx = marker.offsetLeft
        const cy = marker.offsetTop
        document.body.removeChild(mirror)

        const areaRect = area.getBoundingClientRect()
        const edRect = ed.getBoundingClientRect()
        const lineH = parseFloat(style.lineHeight) || 24
        const localY = cy - ed.scrollTop
        if (localY < -4 || localY + lineH > ed.clientHeight + 4) {
          this.selBubble = null
          return
        }
        const caretX = (edRect.left - areaRect.left) + cx - ed.scrollLeft
        const caretTop = (edRect.top - areaRect.top) + localY
        const bubbleW = 284
        const maxX = Math.max(8, area.clientWidth - bubbleW - 8)
        const x = Math.round(Math.max(8, Math.min(maxX, caretX - 10)))
        let y = Math.round(caretTop - 40)
        if (y < 2) y = Math.round(caretTop + lineH + 8)
        this._selRange = [start, end]
        this.selBubble = { x, y }
        this.$nextTick(() => {
          if (!this.selBubble || !area) return
          const el = area.querySelector('.cc-sel-bubble')
          if (!el) return
          const realW = el.offsetWidth || bubbleW
          const maxRealX = Math.max(8, area.clientWidth - realW - 8)
          const clampedX = Math.round(Math.max(8, Math.min(maxRealX, caretX - 10)))
          if (clampedX !== this.selBubble.x) this.selBubble = { x: clampedX, y: this.selBubble.y }
        })
      } catch (e) {
        this.selBubble = null
      }
    },
    hideSelBubble () {
      this.selBubble = null
    },
    applySelFormat (kind) {
      const ed = this.$refs.editor
      const range = this._selRange
      this.selBubble = null
      if (!ed || !range) return
      this.previewMode = false
      ed.focus()
      try { ed.setSelectionRange(range[0], range[1]) } catch (e) {}
      if (kind === 'bold') this.wrapSelection('**', '**', '加粗文字')
      else if (kind === 'italic') this.wrapSelection('*', '*', '斜体文字')
      else if (kind === 'del') this.wrapSelection('~~', '~~', '删除线文字')
      else if (kind === 'code') this.wrapSelection('`', '`', 'code')
      else if (kind === 'link') this.wrapSelection('[', '](https://)', '链接文字')
      else if (kind === 'mark') this.wrapSelection('==', '==', '高亮文字')
      else if (kind === 'quote') this.prefixLines('> ')
      else if (kind === 'image') { this.insertImage(); return }
      this.$nextTick(() => { this.selBubble = null })
    },
    handleTabIndent () {
      const ed = this.$refs.editor
      if (!ed) return false
      const content = this.content || ''
      const start = ed.selectionStart
      const end = ed.selectionEnd
      if (start === end) {
        if (content.length + 2 > 2000) return true
        this.content = content.slice(0, start) + '  ' + content.slice(end)
        this.$nextTick(() => { try { ed.setSelectionRange(start + 2, start + 2) } catch (e) {} })
        return true
      }
      const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1
      const nl = content.indexOf('\n', end)
      const lineEnd = nl === -1 ? content.length : nl
      const block = content.slice(lineStart, lineEnd)
      const lines = block.split('\n')
      const next = lines.map(l => '  ' + l).join('\n')
      if (content.length - block.length + next.length > 2000) return true
      this.content = content.slice(0, lineStart) + next + content.slice(lineEnd)
      this.$nextTick(() => { try { ed.setSelectionRange(start + 2, end + lines.length * 2) } catch (e) {} })
      return true
    },
    handleSmartEnter () {
      const ed = this.$refs.editor
      if (!ed || ed.selectionStart !== ed.selectionEnd) return false
      const pos = ed.selectionStart
      const content = this.content || ''
      const beforeAll = content.slice(0, pos)
      const fences = (beforeAll.match(/^```/gm) || []).length
      if (fences % 2 === 1) return false
      const lineStart = content.lastIndexOf('\n', Math.max(0, pos - 1)) + 1
      const lineBefore = content.slice(lineStart, pos)
      const m = /^(\s*(?:[-*]|\d+\.)\s+)(.*)$/.exec(lineBefore) || /^(\s*>\s?)(.*)$/.exec(lineBefore)
      if (!m) return false
      if (!m[2].trim()) {
        if (content.length - (pos - lineStart) < 0) return true
        this.content = content.slice(0, lineStart) + content.slice(pos)
        this.$nextTick(() => { try { ed.setSelectionRange(lineStart, lineStart) } catch (e) {} })
        return true
      }
      const marker = m[1]
      if (content.length + marker.length + 1 > 2000) return true
      this.content = content.slice(0, pos) + '\n' + marker + content.slice(pos)
      this.$nextTick(() => { try { ed.setSelectionRange(pos + 1 + marker.length, pos + 1 + marker.length) } catch (e) {} })
      return true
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
      if (!mod && e.key === 'Tab') {
        if (this.handleTabIndent()) e.preventDefault()
        return
      }
      if (!mod && e.key === 'Enter') {
        if (this.handleSmartEnter()) e.preventDefault()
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
    textClampClass (item) {
      const text = item && item.content ? item.content : ''
      const collapsed = !!item && this.needsFold(text) && !this.expandedIds.includes(item.id)
      // 含代码块 / 图片 / 表格的评论不能用 -webkit-line-clamp（块级子元素会被挤压重叠），改用高度渐隐
      const rich = /```|!\[|^\s*\|/m.test(text)
      return {
        'is-collapsed': collapsed && !rich,
        'is-block-collapsed': collapsed && rich,
        'cc-text--emoji-only': this.isEmojiOnlyContent(text)
      }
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
      this.inlineMentionOpen = false
      this.unreadMentionIds = []
      this.unreadHighlightIds = []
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
      this.lastReadHint = null
      if (this.lightbox) this.closeLightbox()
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
        this.$nextTick(() => {
          this.trackSeenComments(this.comments, false)
          this.checkLastReadHint()
        })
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
            this.$nextTick(() => {
              this.trackSeenComments(this.comments, false)
              this.checkLastReadHint()
            })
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
        this.trackSeenComments(nextList, true)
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
      if (!comment) return
      if (this.inlineReplyFor && this.inlineReplyFor.id === comment.id) {
        this.cancelInlineReply()
        return
      }
      this.openInlineReply(comment, false)
    },
    openInlineReply (comment, force) {
      if (!comment) return
      if (!force && this.inlineReplyFor && this.inlineReplyFor.id === comment.id) return
      this.menuFor = ''
      this.formatOpen = false
      this.emojiOpen = false
      this.refPreview = null
      const nextDraft = this.inlineDrafts[comment.id] !== undefined ? this.inlineDrafts[comment.id] : ''
      if (this.inlineReplyFor && this.inlineReplyFor.id !== comment.id) {
        this.inlineDrafts[this.inlineReplyFor.id] = this.inlineContent
      }
      this.inlineReplyFor = { id: comment.id, nick: comment.nick }
      this.inlineContent = nextDraft
      this.inlineError = ''
      // 确保所在楼展开、回复列表未被折叠或截断
      this.revealComment(comment)
      const byId = new Map(this.comments.map(c => [c.id, c]))
      let root = byId.get(comment.id) || comment
      const seen = new Set()
      while (root && root.parentId && byId.has(root.parentId) && !seen.has(root.id)) {
        seen.add(root.id)
        root = byId.get(root.parentId)
      }
      const rootId = root ? root.id : comment.id
      const ci = this.closedThreads.indexOf(rootId)
      if (ci >= 0) this.closedThreads.splice(ci, 1)
      if (comment.parentId && !this.openThreads.includes(rootId)) this.openThreads.push(rootId)
      this.$nextTick(() => {
        const box = this.$el && this.$el.querySelector('.cc-inline-box[data-inline-for="' + comment.id + '"]')
        if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        const ta = box && box.querySelector('.cc-inline-textarea')
        if (ta && ta.focus) ta.focus({ preventScroll: true })
      })
    },
    cancelInlineReply () {
      if (this.inlineReplyFor && this.inlineReplyFor.id && this.inlineContent.trim()) {
        this.inlineDrafts[this.inlineReplyFor.id] = this.inlineContent
      }
      this.inlineReplyFor = null
      this.inlineError = ''
      this.inlineMentionOpen = false
    },
    exportCommentsMarkdown () {
      if (!this.comments.length) {
        this.showToast('当前还没有可导出的评论')
        return
      }
      const pad = n => String(n).padStart(2, '0')
      const fmtFull = iso => {
        const d = new Date(iso)
        if (isNaN(d.getTime())) return String(iso || '')
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
      }
      const roots = buildTree(this.comments)
      const ordered = roots.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      const title = (document.title || '博客文章').split(' - ')[0].split('|')[0].trim()
      const lines = [
        '# ' + title + ' · 评论区存档',
        '',
        '> 来源：' + location.href.split('#')[0],
        '> 导出时间：' + fmtFull(new Date().toISOString()) + ' · 共 ' + this.comments.length + ' 条评论（' + ordered.length + ' 楼主楼）',
        ''
      ]
      const renderOne = (c, headingPrefix, floorTag) => {
        const tags = [floorTag, this.isAuthor(c.nick) ? '作者' : '', this.isMine(c.id) ? '我' : ''].filter(Boolean)
        lines.push(headingPrefix + ' ' + (c.nick || '匿名') + (tags.length ? '（' + tags.join(' · ') + '）' : ''))
        lines.push('')
        lines.push('- 时间：' + fmtFull(c.createdAt))
        lines.push('- 归属地：' + this.locationText(c.location) + ' ｜ 设备：' + this.deviceText(c.device) + ' ｜ 点赞：' + (Number(c.likes) || 0))
        lines.push('')
        lines.push(String(c.content || '').trim())
        lines.push('')
      }
      ordered.forEach((root, idx) => {
        renderOne(root, '##', '#' + (idx + 1) + ' 楼')
        root.replies.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))).forEach((r, ri) => {
          renderOne(r, '###', '#' + (idx + 1) + '.' + (ri + 1))
        })
        lines.push('---')
        lines.push('')
      })
      try {
        const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = '评论存档-' + this.pagePath.split('/').filter(Boolean).pop().replace(/\.html$/, '') + '-' + new Date().toISOString().slice(0, 10) + '.md'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        setTimeout(() => URL.revokeObjectURL(url), 3000)
        this.showToast('已导出 ' + this.comments.length + ' 条评论为 Markdown')
      } catch (e) {
        this.showToast('导出失败，请重试')
      }
    },
    insertInlineEmoji (em) {
      const ta = this.$el && this.$el.querySelector('.cc-inline-textarea')
      const cur = this.inlineContent || ''
      const pos = ta && typeof ta.selectionStart === 'number' ? ta.selectionStart : cur.length
      this.inlineContent = cur.slice(0, pos) + em + cur.slice(pos)
      this.$nextTick(() => {
        if (!ta) return
        ta.focus({ preventScroll: true })
        const p = pos + em.length
        try { ta.setSelectionRange(p, p) } catch (e) {}
      })
    },
    onInlineInput (e) {
      const ta = e && e.target
      if (!ta || typeof ta.selectionStart !== 'number') return
      const before = (this.inlineContent || '').slice(0, ta.selectionStart)
      const atIdx = before.lastIndexOf('@')
      if (atIdx < 0 || (atIdx > 0 && /[a-zA-Z0-9_.-]/.test(before[atIdx - 1]))) {
        this.inlineMentionOpen = false
        return
      }
      const partial = before.slice(atIdx + 1)
      if (/\s/.test(partial) || partial.length > 16) {
        this.inlineMentionOpen = false
        return
      }
      this.inlineMentionStart = atIdx
      this.inlineMentionQuery = partial
      if (!this.inlineMentionOpen || this.inlineMentionIndex >= this.inlineMentionCandidates.length) this.inlineMentionIndex = 0
      this.inlineMentionOpen = true
    },
    selectInlineMention (name) {
      if (!name) return
      const ta = this.$el && this.$el.querySelector('.cc-inline-textarea')
      const cur = this.inlineContent || ''
      const end = ta && typeof ta.selectionStart === 'number' ? ta.selectionStart : cur.length
      const start = this.inlineMentionStart >= 0 && this.inlineMentionStart < end ? this.inlineMentionStart : Math.max(0, end - 1)
      const insert = '@' + name + ' '
      this.inlineContent = cur.slice(0, start) + insert + cur.slice(end)
      this.inlineMentionOpen = false
      this.inlineMentionQuery = ''
      this.inlineMentionStart = -1
      this.$nextTick(() => {
        if (!ta) return
        ta.focus({ preventScroll: true })
        const pos = start + insert.length
        try { ta.setSelectionRange(pos, pos) } catch (e) {}
      })
    },
    onInlineKeydown (e) {
      if (this.inlineMentionOpen && this.inlineMentionCandidates.length) {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          this.inlineMentionIndex = (this.inlineMentionIndex + 1) % this.inlineMentionCandidates.length
          return
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          this.inlineMentionIndex = (this.inlineMentionIndex - 1 + this.inlineMentionCandidates.length) % this.inlineMentionCandidates.length
          return
        }
        if ((e.key === 'Enter' && !(e.ctrlKey || e.metaKey)) || e.key === 'Tab') {
          e.preventDefault()
          this.selectInlineMention(this.inlineMentionCandidates[this.inlineMentionIndex] || this.inlineMentionCandidates[0])
          return
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          this.inlineMentionOpen = false
          return
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        this.submitInlineReply()
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        this.cancelInlineReply()
      }
    },
    expandInlineToMain () {
      if (!this.inlineReplyFor) return
      const target = this.comments.find(c => c.id === this.inlineReplyFor.id) || this.inlineReplyFor
      const text = this.inlineContent
      this.cancelInlineReply()
      this.replyTo = {
        id: target.id,
        nick: target.nick,
        snippet: (target.content || '').replace(/\s+/g, ' ').trim().slice(0, 56)
      }
      this.content = text
      this.previewMode = false
      this.$nextTick(() => {
        const editor = this.$refs.editor
        if (editor && editor.focus) {
          editor.focus()
          editor.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      })
    },
    onMentionChipClick (name) {
      this.filterByNick(name)
      this.showToast(this.filterNick ? '只看「' + this.filterNick + '」的发言，点「清除筛选」恢复' : '已取消用户筛选')
    },
    async submitInlineReply () {
      if (!this.inlineReplyFor || this.inlineSubmitting) return
      const nick = this.nick.trim()
      const content = (this.inlineContent || '').trim()
      if (!nick) {
        this.inlineError = '请先填写昵称（左侧输入框）'
        const nickInput = this.$el && this.$el.querySelector('.cc-inline-nick')
        if (nickInput) nickInput.focus()
        return
      }
      if (!content) {
        this.inlineError = '回复内容不能为空'
        return
      }
      if (content.length > 2000) {
        this.inlineError = '回复请控制在 2000 字以内'
        return
      }
      this.inlineSubmitting = true
      this.inlineError = ''
      try {
        const data = await postComment(this.baseUrl, this.pagePath, {
          nick,
          content,
          parentId: this.inlineReplyFor.id
        })
        if (!data || !data.comment) throw new Error('服务返回数据异常')
        const saved = Object.assign({}, data.comment, {
          likes: Number(data.comment.likes) || 0,
          liked: !!data.comment.liked
        })
        this.comments = this.comments.concat(saved)
        this.myCommentIds = [saved.id].concat(this.myCommentIds.filter(id => id !== saved.id)).slice(0, 300)
        try {
          localStorage.setItem(MY_COMMENTS_KEY, JSON.stringify(this.myCommentIds))
          localStorage.setItem(NICK_KEY, nick)
        } catch (e) {}
        delete this.inlineDrafts[this.inlineReplyFor.id]
        this.inlineReplyFor = null
        this.inlineContent = ''
        this.newId = saved.id
        this.newCommentIds = this.newCommentIds.filter(id => id !== saved.id)
        this.revealComment(saved)
        this.$nextTick(() => {
          const el = document.getElementById('cc-' + saved.id)
          if (el && el.scrollIntoView) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            this.anchorId = saved.id
            clearTimeout(this.anchorTimer)
            this.anchorTimer = setTimeout(() => { if (this.anchorId === saved.id) this.anchorId = '' }, 3000)
          }
        })
      } catch (err) {
        this.inlineError = err && err.message ? err.message : '提交失败，请检查网络后重试'
      } finally {
        this.inlineSubmitting = false
      }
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

/* ================= v12：语法高亮 / 行号 / @胶囊 / 就地回复 / 快捷键 ================= */
.community-comments
  .cc-subbar-right
    display flex
    align-items center
    gap .4rem

  .cc-kbd-wrap
    position relative

  .cc-kbd-btn
    display inline-flex
    align-items center
    justify-content center
    width 1.9rem
    height 1.9rem
    padding 0
    border 1px solid var(--cc-line)
    border-radius 9px
    background transparent
    color var(--cc-muted)
    cursor pointer
    transition background-color .16s ease, color .16s ease, border-color .16s ease

    svg
      width 1rem
      height 1rem

    &:hover, &.is-active
      border-color rgba(53, 157, 119, .35)
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-kbd-pop
    position absolute
    right 0
    top calc(100% + .5rem)
    z-index 60
    width 244px
    box-sizing border-box
    padding .5rem .7rem .55rem
    border 1px solid var(--cc-line)
    border-radius 14px
    background #ffffff
    color var(--cc-ink)
    box-shadow 0 18px 40px -16px rgba(18, 52, 35, .28), 0 4px 12px -6px rgba(18, 52, 35, .12)

  .cc-kbd-head
    padding .05rem 0 .35rem
    color var(--cc-ink)
    font-size .8rem
    font-weight 700

  .cc-kbd-row
    display flex
    align-items center
    justify-content space-between
    padding .22rem 0
    color var(--cc-muted)
    font-size .75rem

    kbd
      padding .08rem .4rem
      border 1px solid var(--cc-line)
      border-bottom-width 2px
      border-radius 6px
      background var(--cc-soft)
      color var(--cc-ink)
      font-family ui-monospace, SFMono-Regular, Consolas, monospace
      font-size .7rem

  .cc-kbd-keys
    display inline-flex
    gap .2rem

  .cc-kbd-tip
    margin .35rem 0 0
    padding-top .35rem
    border-top 1px solid var(--cc-line)
    color var(--cc-faint)
    font-size .66rem

  .cc-md-mention
    display inline-flex
    align-items center
    margin 0 .05em
    padding 0 .38rem
    border 1px solid rgba(53, 157, 119, .2)
    border-radius 999px
    background rgba(53, 157, 119, .1)
    color #238660
    font-family inherit
    font-size .86em
    font-weight 600
    line-height 1.5
    vertical-align baseline
    cursor pointer
    transition background-color .15s ease, border-color .15s ease

    &:hover
      border-color rgba(53, 157, 119, .42)
      background rgba(53, 157, 119, .18)

  .cc-md-codeblock
    .cc-md-cb-left
      display inline-flex
      align-items center
      gap .5rem
      min-width 0

    .cc-md-cb-dots
      display inline-flex
      gap 5px
      padding-left 2px

      i
        display block
        width 8px
        height 8px
        border-radius 50%
        opacity .85

        &:nth-child(1)
          background #e59aa4
        &:nth-child(2)
          background #e5c07b
        &:nth-child(3)
          background #7cc9a8

    .cc-md-cb-bar
      justify-content space-between

    .cc-md-cb-tools
      display inline-flex
      align-items center
      gap .35rem

    .cc-md-cb-ln-btn
      padding .14rem .5rem
      border 1px solid transparent
      border-radius 6px
      background transparent
      color var(--cc-faint)
      font-family inherit
      font-size .7rem
      line-height 1.4
      cursor pointer

      &.is-on
        border-color rgba(53, 157, 119, .24)
        background rgba(53, 157, 119, .1)
        color #238660

    .cc-md-cb-pre
      margin 0 !important
      padding .72rem .85rem !important
      border none !important
      border-radius 0 0 12px 12px !important
      background #f4f9f6 !important
      overflow-x auto !important
      font-family ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important
      line-height 1.68 !important

    .cc-md-cb-code
      display block
      padding 0 !important
      border none !important
      background transparent !important
      color #1f2d26 !important
      font-family inherit !important
      font-size .8rem !important
      font-weight 400 !important
      line-height inherit !important
      white-space pre !important
      text-shadow none !important

      &.has-ln
        counter-reset cc-ln
        padding-left 2.3rem !important

    .cc-md-cb-line
      position relative
      display block
      min-height 1.68em

    .cc-md-cb-code.has-ln .cc-md-cb-line::before
      counter-increment cc-ln
      content counter(cc-ln)
      position absolute
      left -2.2rem
      width 1.65rem
      text-align right
      color #9bb0a5
      font-size .72rem
      user-select none
      pointer-events none

  .cc-md-cb-code .tok-kw
    color #7c3aed !important
    font-weight 600 !important

  .cc-md-cb-code .tok-str
    color #15803d !important

  .cc-md-cb-code .tok-num
    color #b45309 !important

  .cc-md-cb-code .tok-com
    color #7c8f85 !important
    font-style italic !important

  .cc-item.is-kbd-focus
    border-color rgba(53, 157, 119, .55) !important
    box-shadow 0 0 0 3px rgba(53, 157, 119, .16), 0 12px 28px -20px rgba(22, 78, 50, .25) !important

  .cc-inline-box
    box-sizing border-box
    margin .55rem 0 .7rem
    padding .6rem .75rem .65rem
    border 1px solid rgba(53, 157, 119, .26)
    border-radius 14px
    background linear-gradient(180deg, rgba(53, 157, 119, .07), rgba(53, 157, 119, .03))
    box-shadow 0 8px 22px -18px rgba(22, 78, 50, .35)

  .cc-inline-box--nested
    margin .5rem 0 .15rem
    padding .55rem .68rem .6rem
    background #ffffff

  .cc-inline-head
    display flex
    align-items center
    justify-content space-between
    gap .5rem
    margin-bottom .4rem

  .cc-inline-title
    color var(--cc-muted)
    font-size .78rem
    font-weight 500

    strong
      color var(--cc-accent-text)
      font-weight 600

  .cc-inline-arrow
    color var(--cc-accent-text)
    font-weight 700

  .cc-inline-head-actions
    display flex
    align-items center
    gap .3rem

  .cc-inline-full, .cc-inline-close
    border none
    background transparent
    color var(--cc-muted)
    font-family inherit
    font-size .7rem
    line-height 1.4
    cursor pointer

  .cc-inline-full
    padding .1rem .42rem
    border-radius 6px

    &:hover
      background var(--cc-accent-soft)
      color var(--cc-accent-text)

  .cc-inline-close
    width 1.4rem
    height 1.4rem
    padding 0
    border-radius 50%

    &:hover
      background rgba(0, 0, 0, .06)
      color var(--cc-ink)

  .cc-inline-textarea
    display block
    box-sizing border-box
    width 100%
    min-height 3.2rem
    max-height 240px
    padding .5rem .68rem
    border 1px solid rgba(45, 110, 80, .16)
    border-radius 10px
    background #ffffff
    color var(--cc-ink)
    font-family inherit
    font-size .86rem
    line-height 1.6
    resize vertical
    outline none
    transition border-color .16s ease, box-shadow .16s ease

    &:focus
      border-color rgba(53, 157, 119, .55)
      box-shadow 0 0 0 3px rgba(53, 157, 119, .1)

  .cc-inline-foot
    display flex
    flex-wrap wrap
    align-items center
    justify-content space-between
    gap .4rem .6rem
    margin-top .45rem

  .cc-inline-quick
    display flex
    align-items center
    flex-wrap wrap
    gap .22rem

  .cc-inline-nick
    width 5.6rem
    height 1.7rem
    box-sizing border-box
    margin-right .25rem
    padding 0 .52rem
    border 1px solid rgba(45, 110, 80, .16)
    border-radius 999px
    background #ffffff
    color var(--cc-ink)
    font-family inherit
    font-size .74rem
    outline none

    &:focus
      border-color rgba(53, 157, 119, .55)

  .cc-inline-em
    display inline-flex
    align-items center
    justify-content center
    width 1.72rem
    height 1.72rem
    padding 0
    border none
    border-radius 8px
    background transparent
    font-size 1rem
    line-height 1
    cursor pointer
    transition background-color .15s ease, transform .15s ease

    &:hover
      background var(--cc-accent-soft)
      transform scale(1.14)

  .cc-inline-actions
    display flex
    align-items center
    margin-left auto
    gap .38rem

  .cc-inline-count
    color var(--cc-faint)
    font-size .68rem
    font-variant-numeric tabular-nums

    &.is-over
      color #dc2626
      font-weight 700

  .cc-inline-cancel
    height 1.75rem
    padding 0 .65rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background #ffffff
    color var(--cc-muted)
    font-family inherit
    font-size .73rem
    cursor pointer

    &:hover
      color var(--cc-ink)

  .cc-inline-submit
    height 1.75rem
    padding 0 .85rem
    border none
    border-radius 999px
    background linear-gradient(135deg, #38b183, #239669)
    color #ffffff
    font-family inherit
    font-size .74rem
    font-weight 600
    cursor pointer
    box-shadow 0 6px 14px -8px rgba(35, 150, 105, .65)
    transition transform .15s ease, box-shadow .15s ease

    &:hover:not(:disabled)
      transform translateY(-1px)
      box-shadow 0 8px 16px -8px rgba(35, 150, 105, .8)

    &:disabled
      opacity .5
      cursor not-allowed
      box-shadow none

  .cc-inline-error
    margin .35rem 0 0
    color #dc2626
    font-size .73rem

:root.dark .community-comments
  .cc-kbd-pop
    border-color rgba(173, 204, 191, .16)
    background #1d2c25
    box-shadow 0 18px 40px -14px rgba(0, 0, 0, .6)

  .cc-kbd-head
    color #e2f1ea

  .cc-md-mention
    border-color rgba(119, 216, 181, .26)
    background rgba(119, 216, 181, .12)
    color #86dfc1

    &:hover
      background rgba(119, 216, 181, .2)

  .cc-md-codeblock
    .cc-md-cb-ln-btn
      &.is-on
        border-color rgba(119, 216, 181, .28)
        background rgba(119, 216, 181, .12)
        color #86dfc1

    .cc-md-cb-pre
      background #121f19 !important

    .cc-md-cb-code
      color #d6ebe2 !important

    .cc-md-cb-code.has-ln .cc-md-cb-line::before
      color #577165

  .cc-md-cb-code .tok-kw
    color #c9a0ff !important

  .cc-md-cb-code .tok-str
    color #8ce0b0 !important

  .cc-md-cb-code .tok-num
    color #f2b86e !important

  .cc-md-cb-code .tok-com
    color #789184 !important

  .cc-inline-box
    border-color rgba(119, 216, 181, .24)
    background linear-gradient(180deg, rgba(119, 216, 181, .08), rgba(119, 216, 181, .03))

  .cc-inline-box--nested
    background #182720

  .cc-inline-textarea, .cc-inline-nick, .cc-inline-cancel
    border-color rgba(173, 204, 191, .18)
    background #122019
    color #d6ebe2

  .cc-inline-submit
    background linear-gradient(135deg, #43c493, #2aa477)
    color #0e2118

  .cc-inline-close:hover
    background rgba(255, 255, 255, .08)
    color #d6ebe2

  .cc-inline-cancel:hover
    color #d6ebe2

@media (max-width: 600px)
  .community-comments
    .cc-subbar
      flex-wrap wrap
      row-gap .4rem

    .cc-inline-box
      padding .52rem .58rem .58rem

    .cc-inline-foot
      gap .38rem

    .cc-inline-actions
      width 100%
      justify-content flex-end

    .cc-inline-nick
      width 5.2rem

    .cc-kbd-pop
      right -3.4rem
      width 224px

/* ================= v13：表格、选中气泡、楼层跳转、收藏书签、热议与统计 ================= */
.community-comments
  .cc-only-word
    display inline

  .cc-bm-filter
    display inline-flex
    align-items center
    gap .24rem

    svg
      width .78rem
      height .78rem

  .cc-bm-filter.is-active
    border-color rgba(217, 145, 43, .38) !important
    background rgba(245, 179, 66, .13) !important
    color #a86810 !important

  .cc-subbar-info strong
    color var(--cc-green-strong, #23875d)
    font-weight 700

  .cc-jump-wrap
    position relative

  .cc-jump-btn
    display inline-flex
    align-items center
    gap .28rem
    height 1.95rem
    box-sizing border-box
    padding 0 .62rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background rgba(53, 157, 119, .05)
    color var(--cc-muted)
    font-family inherit
    font-size .73rem
    font-weight 600
    cursor pointer
    transition border-color .18s ease, background .18s ease, color .18s ease, transform .18s ease

    svg
      width .85rem
      height .85rem

    &:hover
      border-color rgba(53, 157, 119, .32)
      color var(--cc-ink)

    &.is-active
      border-color rgba(53, 157, 119, .38)
      background rgba(53, 157, 119, .12)
      color #23875d

  .cc-jump-pop
    position absolute
    right 0
    top calc(100% + .5rem)
    z-index 60
    width 256px
    box-sizing border-box
    padding .62rem .72rem .65rem
    border 1px solid var(--cc-line)
    border-radius 14px
    background #ffffff
    color var(--cc-ink)
    box-shadow 0 18px 40px -16px rgba(18, 52, 35, .26), 0 4px 12px -6px rgba(18, 52, 35, .1)

  .cc-jump-head
    display flex
    align-items baseline
    justify-content space-between
    margin-bottom .5rem
    font-size .79rem
    font-weight 700

    span
      color var(--cc-faint)
      font-size .68rem
      font-weight 500

  .cc-jump-row
    display flex
    gap .4rem

  .cc-jump-input
    flex 1
    min-width 0
    height 2rem
    box-sizing border-box
    padding 0 .55rem
    border 1px solid rgba(45, 110, 80, .2)
    border-radius 9px
    background rgba(53, 157, 119, .04)
    color var(--cc-ink)
    font-family inherit
    font-size .82rem
    outline none

    &:focus
      border-color rgba(53, 157, 119, .55)
      box-shadow 0 0 0 3px rgba(53, 157, 119, .12)

  .cc-jump-go
    flex none
    height 2rem
    padding 0 .78rem
    border none
    border-radius 9px
    background linear-gradient(135deg, #39ad7b, #238c60)
    color #ffffff
    font-family inherit
    font-size .78rem
    font-weight 600
    cursor pointer
    transition filter .18s ease, transform .18s ease

    &:hover
      filter brightness(1.05)
      transform translateY(-1px)

  .cc-jump-quick
    display flex
    gap .32rem
    margin-top .5rem

    button
      flex 1
      padding .28rem .2rem
      border 1px solid rgba(45, 110, 80, .13)
      border-radius 8px
      background rgba(53, 157, 119, .045)
      color var(--cc-muted)
      font-family inherit
      font-size .69rem
      cursor pointer
      transition background .16s ease, color .16s ease

      &:hover
        background rgba(53, 157, 119, .12)
        color #23875d

  .cc-buzz-badge
    display inline-flex
    align-items center
    padding .1rem .45rem
    border 1px solid rgba(30, 155, 166, .22)
    border-radius 999px
    background linear-gradient(135deg, rgba(56, 189, 198, .14), rgba(42, 162, 155, .08))
    color #157d86
    font-size .66rem
    font-weight 700
    line-height 1.3
    white-space nowrap

  .cc-bm-flag
    display inline-flex
    align-items center
    justify-content center
    width 1.2rem
    height 1.2rem
    border-radius 50%
    background rgba(245, 179, 66, .15)
    color #d1881b

    svg
      width .72rem
      height .72rem

  .cc-menu-pop .cc-menu-bm-on
    color #c27c12 !important
    background rgba(245, 179, 66, .11) !important

  .cc-sel-bubble
    position absolute
    z-index 48
    display inline-flex
    align-items center
    gap 2px
    padding .24rem .32rem
    border 1px solid rgba(38, 96, 68, .18)
    border-radius 11px
    background rgba(255, 255, 255, .96)
    box-shadow 0 12px 28px -10px rgba(16, 52, 34, .26), 0 2px 8px -3px rgba(16, 52, 34, .12)
    backdrop-filter blur(8px)
    -webkit-backdrop-filter blur(8px)

  .cc-sb-btn
    display inline-flex
    align-items center
    justify-content center
    width 1.9rem
    height 1.85rem
    padding 0
    border none
    border-radius 7px
    background transparent
    color #244b39
    font-family inherit
    font-size .8rem
    cursor pointer
    transition background .14s ease, color .14s ease, transform .14s ease

    svg
      width .95rem
      height .95rem

    &:hover
      background rgba(53, 157, 119, .13)
      color #1c7d54
      transform translateY(-1px)

  .cc-sb-bold
    font-weight 800

  .cc-sb-italic
    font-family Georgia, serif
    font-style italic
    font-weight 700

  .cc-sb-del
    text-decoration line-through
    font-weight 700

  .cc-sb-code
    font-family Consolas, monospace
    font-size .68rem
    font-weight 700

  .cc-sb-sep
    width 1px
    height 1.1rem
    margin 0 .15rem
    background rgba(38, 96, 68, .14)

  .cc-md-table-wrap
    margin .5rem 0 .65rem
    border 1px solid rgba(45, 110, 80, .16)
    border-radius 12px
    overflow-x auto
    -webkit-overflow-scrolling touch

  .cc-md-table
    display table
    width 100%
    margin 0
    border-collapse collapse
    border-spacing 0
    font-size .8rem
    line-height 1.55

    tr
      border-top none
      background-color transparent

    th,
    td
      padding .5rem .72rem
      border none
      border-bottom 1px solid rgba(45, 110, 80, .1)
      text-align left
      vertical-align top
      word-break break-word

    th
      background linear-gradient(135deg, rgba(53, 157, 119, .13), rgba(53, 157, 119, .07))
      color #1f6e4c !important
      font-weight 700
      white-space nowrap

    tbody tr:nth-child(even),
    tbody tr:nth-child(2n)
      background-color rgba(53, 157, 119, .045) !important
      background rgba(53, 157, 119, .045)

    tbody tr:nth-child(odd)
      background-color transparent !important
      background transparent

    tbody tr
      transition background .15s ease

    tbody tr:hover
      background rgba(53, 157, 119, .085)

    tbody tr:last-child td
      border-bottom none

@media (prefers-reduced-motion: reduce)
  .community-comments
    .cc-sb-btn,
    .cc-jump-btn,
    .cc-jump-go
      transition none !important

:root.dark .community-comments
  .cc-bm-filter.is-active
    border-color rgba(240, 185, 85, .36) !important
    background rgba(240, 185, 85, .14) !important
    color #f3c673 !important

  .cc-jump-btn.is-active
    border-color rgba(119, 216, 181, .32)
    background rgba(119, 216, 181, .12)
    color #8fd8c6

  .cc-jump-pop
    border-color rgba(173, 204, 191, .16)
    background #1d2c25
    color #e4efeb
    box-shadow 0 18px 40px -16px rgba(0, 0, 0, .6)

  .cc-jump-input
    border-color rgba(173, 204, 191, .2)
    background rgba(255, 255, 255, .04)
    color #e4efeb

  .cc-jump-quick button
    border-color rgba(173, 204, 191, .13)
    background rgba(119, 216, 181, .06)
    color #b9d3c8

  .cc-buzz-badge
    border-color rgba(94, 205, 214, .24)
    background rgba(56, 189, 198, .12)
    color #7fdde4

  .cc-bm-flag
    background rgba(240, 185, 85, .16)
    color #f2c169

  .cc-menu-pop .cc-menu-bm-on
    color #f2c169 !important
    background rgba(240, 185, 85, .13) !important

  .cc-sel-bubble
    border-color rgba(173, 204, 191, .2)
    background rgba(29, 44, 37, .97)
    box-shadow 0 14px 32px -10px rgba(0, 0, 0, .6)

  .cc-sb-btn
    color #d9eee5

    &:hover
      background rgba(119, 216, 181, .16)
      color #9be5cb

  .cc-sb-sep
    background rgba(173, 204, 191, .18)

  .cc-md-table-wrap
    border-color rgba(173, 204, 191, .16)

  .cc-md-table
    th,
    td
      border-bottom-color rgba(173, 204, 191, .1)

    th
      background rgba(119, 216, 181, .12)
      color #9be5cb !important

    tbody tr:nth-child(even),
    tbody tr:nth-child(2n)
      background-color rgba(119, 216, 181, .045) !important
      background rgba(119, 216, 181, .045)

    tbody tr:hover
      background rgba(119, 216, 181, .08)

@media (max-width: 600px)
  .community-comments
    .cc-only-word
      display none

    .cc-bm-filter svg
      display none

    .cc-subbar-info
      font-size .71rem

    .cc-jump-btn
      height 1.85rem
      padding 0 .52rem
      font-size .7rem

    .cc-jump-pop
      right -2.4rem
      width 248px

    .cc-buzz-badge
      font-size .62rem
      padding .08rem .36rem

    .cc-sel-bubble
      max-width calc(100% - 16px)


/* ================= v14：荧光笔高亮、裸链接胶囊、@我的未读互动、导出存档、就地@提及 ================= */
.community-comments
  .cc-toolbar .cc-author-filter
    gap 0

  .cc-toolbar .cc-author-filter > svg
    margin-right .26rem

  .cc-fmt-ico.cc-fmt-mark
    background linear-gradient(135deg, #fff1a8, #d9f7be)
    color #5a6b12
    font-weight 800
    font-size .74rem

  .cc-md-mark
    display inline
    padding .04em .26em
    border-radius .32em
    background linear-gradient(120deg, rgba(255, 232, 122, .72), rgba(198, 242, 171, .72))
    color #2e3a12
    box-decoration-break clone
    -webkit-box-decoration-break clone

  .cc-md-bare-link
    display inline
    max-width 100%
    overflow-wrap anywhere
    text-decoration none
    border-bottom 1px dashed rgba(38, 145, 99, .42)
    padding-bottom 1px

    &::after
      content '↗'
      display inline-block
      margin-left .16em
      font-size .76em
      opacity .72
      text-decoration none

  .cc-mention-me-filter
    position relative
    display inline-flex
    align-items center
    gap .22rem

    &.is-active
      border-color rgba(37, 149, 110, .4) !important
      background linear-gradient(135deg, rgba(53, 157, 119, .16), rgba(53, 157, 119, .08)) !important
      color #1e7d57 !important

    &.has-unread
      border-color rgba(235, 102, 82, .38)

  .cc-unread-pill
    display inline-flex
    align-items center
    justify-content center
    min-width 1.12rem
    height 1.12rem
    box-sizing border-box
    padding 0 .28rem
    margin-left .08rem
    border-radius 999px
    background linear-gradient(135deg, #f36c56, #e0493b)
    color #ffffff
    font-size .63rem
    font-weight 700
    line-height 1
    box-shadow 0 2px 5px -2px rgba(224, 73, 59, .5)

  .cc-unread-badge
    display inline-flex
    align-items center
    padding .08rem .42rem
    border 1px solid rgba(240, 112, 88, .3)
    border-radius 999px
    background linear-gradient(135deg, rgba(255, 128, 100, .14), rgba(255, 170, 110, .12))
    color #cf4f38
    font-size .64rem
    font-weight 700
    line-height 1.3
    white-space nowrap

  .cc-export-btn
    display inline-flex
    align-items center
    justify-content center
    width 1.95rem
    height 1.95rem
    box-sizing border-box
    padding 0
    border 1px solid var(--cc-line)
    border-radius 999px
    background rgba(53, 157, 119, .05)
    color var(--cc-muted)
    cursor pointer
    transition border-color .18s ease, background .18s ease, color .18s ease, transform .18s ease

    svg
      width .9rem
      height .9rem

    &:hover
      border-color rgba(53, 157, 119, .35)
      background rgba(53, 157, 119, .11)
      color #23875d
      transform translateY(-1px)

  .cc-mention-pop--inline
    margin .35rem .2rem 0
    box-shadow 0 8px 22px -14px rgba(18, 52, 35, .18)

  .cc-sb-mark
    background linear-gradient(135deg, rgba(255, 230, 115, .55), rgba(196, 240, 170, .5))
    color #556b16
    font-weight 800
    font-family Georgia, serif

    &:hover
      background linear-gradient(135deg, rgba(255, 224, 88, .85), rgba(180, 236, 150, .8))
      color #3d520c

:root.dark .community-comments
  .cc-fmt-ico.cc-fmt-mark
    background linear-gradient(135deg, rgba(238, 205, 98, .24), rgba(140, 212, 128, .2))
    color #f0d67c

  .cc-md-mark
    background linear-gradient(120deg, rgba(214, 176, 64, .32), rgba(126, 190, 92, .3))
    color #f7e7a6

  .cc-md-bare-link
    border-bottom-color rgba(119, 216, 181, .38)

  .cc-mention-me-filter.is-active
    border-color rgba(119, 216, 181, .32) !important
    background rgba(119, 216, 181, .14) !important
    color #9be5cb !important

  .cc-unread-badge
    border-color rgba(242, 128, 104, .28)
    background rgba(242, 112, 92, .14)
    color #ff9d88

  .cc-export-btn:hover
    border-color rgba(119, 216, 181, .3)
    background rgba(119, 216, 181, .12)
    color #9be5cb

  .cc-sb-mark
    background rgba(238, 205, 98, .2)
    color #f5da7c

    &:hover
      background rgba(238, 205, 98, .34)
      color #ffe699

@media (max-width: 600px)
  .community-comments
    /* 4 个筛选胶囊同时出现时：第一行搜索+排序，第二行筛选胶囊+写评论，整齐两行 */
    .cc-toolbar
      gap .36rem

    .cc-toolbar .cc-search
      flex 1 1 0
      min-width 0
      width auto !important

    .cc-toolbar .cc-sort
      flex none
      margin-left 0

    .cc-toolbar .cc-sort-btn
      padding 0 .36rem
      font-size .66rem

    .cc-toolbar .cc-author-filter
      flex none
      height 1.68rem
      padding 0 .44rem
      font-size .68rem
      white-space nowrap

    .cc-toolbar .cc-mention-me-filter
      padding 0 .44rem

    .cc-toolbar .cc-goto-compose
      margin-left auto
      height 1.68rem
      padding 0 .48rem
      font-size .69rem
      white-space nowrap

    .cc-subbar-right
      gap .34rem

    .cc-export-btn
      width 1.8rem
      height 1.8rem

    .cc-mention-pop--inline .cc-mention-keys
      display none

/* ===== v15：图片与灯箱 / 搜索高亮 / 单楼对话 / 阅读进度 / 代码块换行 ===== */
.community-comments
  .cc-text.is-block-collapsed
    display block !important
    max-height 270px !important
    overflow hidden !important
    position relative
    -webkit-mask-image linear-gradient(180deg, #000 62%, transparent 100%)
    mask-image linear-gradient(180deg, #000 62%, transparent 100%)

  .cc-text .cc-md-img
    position relative
    display block
    max-width 520px
    margin .5rem 0
    border 1px solid var(--cc-line)
    border-radius 14px
    overflow hidden
    background var(--cc-soft)
    cursor zoom-in
    transition border-color .2s ease, box-shadow .2s ease

    &:hover
      border-color rgba(53, 157, 119, .42)
      box-shadow 0 12px 28px -20px rgba(22, 78, 50, .35)

  .cc-md-img-el
    display block !important
    width 100% !important
    max-width 100% !important
    max-height 320px !important
    margin 0 !important
    padding 0 !important
    border none !important
    border-radius 0 !important
    object-fit cover
    background #e8f0eb

    &.is-broken
      min-height 80px
      opacity .5

  .cc-md-img-cap
    display flex
    align-items center
    justify-content space-between
    gap .6rem
    padding .38rem .7rem
    border-top 1px solid var(--cc-line)
    background var(--cc-soft)
    color var(--cc-muted)
    font-size .74rem
    line-height 1.45

  .cc-md-img-cap-text
    overflow hidden
    text-overflow ellipsis
    white-space nowrap

  .cc-md-img-zoom
    flex none
    color var(--cc-accent-text)
    font-weight 700

  .cc-text .cc-md-hit
    padding 0 .14em
    border-radius 4px
    background linear-gradient(180deg, #fff2ad, #ffe066)
    color #5b4100 !important
    box-shadow 0 0 0 1px rgba(235, 188, 24, .35)

  .cc-filter-summary .cc-hit-note
    display inline-flex
    align-items center
    margin-left .45rem
    padding .05rem .48rem
    border-radius 999px
    background rgba(250, 204, 21, .2)
    color #946200
    font-size .7rem

  .cc-md-cb-lines
    margin-left .42rem
    color #8ca197
    font-size .68rem

  .cc-md-cb-pre.is-wrap
    overflow-x hidden !important

  .cc-md-cb-pre.is-wrap .cc-md-cb-code
    white-space pre-wrap !important
    word-break break-word

  .cc-md-cb-pre.is-wrap .cc-md-cb-line
    white-space pre-wrap !important
    word-break break-word
    overflow-wrap anywhere

  .cc-md-cb-wrap-btn.is-on
    background rgba(53, 157, 119, .18)
    color #1f7a52 !important

  .cc-thread-banner
    display flex
    align-items center
    justify-content space-between
    flex-wrap wrap
    gap .5rem .8rem
    margin .5rem 0 .15rem
    padding .55rem .75rem
    border 1px solid rgba(53, 157, 119, .3)
    border-radius 13px
    background linear-gradient(90deg, rgba(53, 157, 119, .11), rgba(53, 157, 119, .035))

  .cc-thread-banner-left
    display flex
    align-items center
    flex-wrap wrap
    gap .5rem

  .cc-thread-badge
    display inline-flex
    align-items center
    justify-content center
    min-width 2.1rem
    height 1.85rem
    padding 0 .45rem
    border-radius 8px
    background linear-gradient(135deg, #2c9b71, #35a977)
    color #ffffff
    font-size .8rem
    font-weight 700

  .cc-thread-banner-text
    display flex
    flex-direction column
    line-height 1.3

    strong
      font-size .8rem
      color var(--cc-ink)

    span
      font-size .7rem
      color var(--cc-muted)

  .cc-owner-only-btn
    height 1.6rem
    padding 0 .58rem
    border 1px solid rgba(53, 157, 119, .3)
    border-radius 999px
    background rgba(255, 255, 255, .6)
    color var(--cc-accent-text)
    font-size .7rem
    cursor pointer

    &.is-active
      border-color #2f9d71
      background #2f9d71
      color #ffffff

  .cc-thread-banner-actions
    display flex
    align-items center
    gap .4rem

  .cc-thread-reply-btn
    height 1.75rem
    padding 0 .7rem
    border none
    border-radius 999px
    background rgba(53, 157, 119, .15)
    color var(--cc-accent-text)
    font-size .73rem
    font-weight 600
    cursor pointer

    &:hover
      background rgba(53, 157, 119, .25)

  .cc-thread-exit
    height 1.75rem
    padding 0 .62rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background var(--cc-surface)
    color var(--cc-muted)
    font-size .72rem
    cursor pointer

    &:hover
      color var(--cc-ink)

  .cc-resume-bar
    display flex
    align-items center
    flex-wrap wrap
    gap .35rem .55rem
    margin .5rem 0 .2rem
    padding .46rem .68rem
    border 1px dashed rgba(196, 146, 38, .4)
    border-radius 12px
    background linear-gradient(90deg, rgba(250, 204, 21, .11), rgba(250, 204, 21, .025))
    color var(--cc-ink)
    font-size .78rem

    > svg
      flex none
      width .95rem
      height .95rem
      color #c28a1a

  .cc-resume-text
    flex 1 1 auto

  .cc-resume-go
    padding .22rem .68rem
    border none
    border-radius 999px
    background rgba(214, 158, 38, .18)
    color #8a5d00
    font-size .73rem
    font-weight 600
    cursor pointer

    &:hover
      background rgba(214, 158, 38, .28)

  .cc-resume-close
    width 1.4rem
    height 1.4rem
    padding 0
    border none
    border-radius 50%
    background transparent
    color var(--cc-muted)
    font-size .78rem
    cursor pointer

/* v15 灯箱挂在 document.body 顶层，以下选择器必须在顶层以 .cc-lightbox 为根，不能嵌在 .community-comments 内 */
.cc-lightbox
  position fixed
  top 0
  left 0
  right 0
  bottom 0
  z-index 99999
  display flex
  flex-direction column
  line-height 1.5
  background rgba(10, 18, 14, .9)
  backdrop-filter blur(8px)
  -webkit-backdrop-filter blur(8px)
  color #eef7f2

  .cc-lb-top
    display flex
    align-items center
    justify-content space-between
    gap 1rem
    padding .85rem 1.25rem .4rem

  .cc-lb-title
    display flex
    align-items center
    gap .6rem
    min-width 0

  .cc-lb-name
    overflow hidden
    text-overflow ellipsis
    white-space nowrap
    max-width 56vw
    font-size .9rem
    font-weight 600

  .cc-lb-counter
    flex none
    padding .1rem .5rem
    border-radius 999px
    background rgba(255, 255, 255, .12)
    font-size .74rem
    color #d5e6dd

  .cc-lb-top-actions
    display flex
    align-items center
    gap .45rem
    flex none

  .cc-lb-tool,
  .cc-lb-link
    display inline-flex
    align-items center
    height 2rem
    padding 0 .75rem
    border 1px solid rgba(255, 255, 255, .2)
    border-radius 999px
    background rgba(255, 255, 255, .09)
    color #eef7f2 !important
    font-size .76rem
    text-decoration none !important
    cursor pointer

    &.is-on,
    &:hover
      background rgba(53, 169, 119, .32)
      border-color rgba(119, 216, 181, .5)

  .cc-lb-close
    width 2.1rem
    height 2.1rem
    padding 0
    border 1px solid rgba(255, 255, 255, .2)
    border-radius 50%
    background rgba(255, 255, 255, .1)
    color #ffffff
    font-size .95rem
    cursor pointer

    &:hover
      background rgba(255, 255, 255, .22)

  .cc-lb-stage
    position relative
    flex 1
    min-height 0
    display flex
    align-items center
    justify-content center
    overflow auto
    padding .4rem 4.5rem

  .cc-lb-img-box
    display flex
    align-items center
    justify-content center
    transition transform .2s ease

  .cc-lb-img
    display block
    width auto !important
    height auto !important
    max-width calc(100vw - 10rem) !important
    max-height calc(100vh - 9.5rem) !important
    margin 0 !important
    padding 0 !important
    border none !important
    border-radius 10px !important
    object-fit contain
    background rgba(255, 255, 255, .04)
    box-shadow 0 24px 80px rgba(0, 0, 0, .45)
    cursor zoom-in

  .cc-lb-img-box.is-zoomed
    transform scale(1.6)

    .cc-lb-img
      cursor zoom-out

  .cc-lb-nav
    position absolute
    top 50%
    transform translateY(-50%)
    z-index 2
    width 2.6rem
    height 2.6rem
    padding 0 0 .2rem
    border 1px solid rgba(255, 255, 255, .2)
    border-radius 50%
    background rgba(20, 32, 26, .65)
    color #ffffff
    font-size 1.7rem
    line-height 1
    cursor pointer

    &:hover
      background rgba(53, 169, 119, .55)

  .cc-lb-prev
    left 1.1rem

  .cc-lb-next
    right 1.1rem

  .cc-lb-foot
    margin .3rem 0 .85rem
    text-align center
    font-size .74rem
    color rgba(238, 247, 242, .62)

.cc-lb-fade-enter-active,
.cc-lb-fade-leave-active
  transition opacity .2s ease

.cc-lb-fade-enter,
.cc-lb-fade-leave-to
  opacity 0

:root.dark .community-comments
  .cc-md-img-el
    background #1c2925

  .cc-md-img-cap
    background rgba(255, 255, 255, .035)
    color #94afa3

  .cc-text .cc-md-hit
    background rgba(250, 204, 21, .28)
    color #ffe484 !important
    box-shadow 0 0 0 1px rgba(250, 204, 21, .32)

  .cc-filter-summary .cc-hit-note
    background rgba(250, 204, 21, .15)
    color #f3cf6b

  .cc-md-cb-lines
    color rgba(190, 214, 203, .42)

  .cc-md-cb-wrap-btn.is-on
    background rgba(119, 216, 181, .18)
    color #9be5cb !important

  .cc-thread-banner
    border-color rgba(119, 216, 181, .24)
    background linear-gradient(90deg, rgba(119, 216, 181, .12), rgba(119, 216, 181, .04))

  .cc-owner-only-btn
    background rgba(255, 255, 255, .04)
    border-color rgba(119, 216, 181, .26)
    color #8fd8c6

    &.is-active
      background #2f8d6d
      border-color #2f8d6d
      color #ffffff

  .cc-thread-exit
    background rgba(255, 255, 255, .04)

  .cc-resume-bar
    border-color rgba(240, 192, 80, .3)
    background linear-gradient(90deg, rgba(240, 192, 80, .11), rgba(240, 192, 80, .02))

    > svg
      color #e8b954

  .cc-resume-go
    background rgba(240, 192, 80, .16)
    color #f3cf6b

@media (max-width: 600px)
  .community-comments
    .cc-thread-banner
      padding .48rem .6rem
      gap .4rem

    .cc-thread-banner-left
      gap .4rem

    .cc-owner-only-btn
      height 1.45rem
      padding 0 .48rem
      font-size .66rem

    .cc-thread-reply-btn
      height 1.6rem
      padding 0 .58rem
      font-size .7rem

    .cc-thread-exit
      height 1.6rem
      padding 0 .52rem
      font-size .69rem

@media (max-width: 600px)
  .cc-lightbox
    .cc-lb-top
      padding .65rem .7rem .3rem
      gap .5rem

    .cc-lb-name
      max-width 38vw
      font-size .8rem

    .cc-lb-tool,
    .cc-lb-link
      height 1.8rem
      padding 0 .55rem
      font-size .7rem

    .cc-lb-close
      width 1.85rem
      height 1.85rem

    .cc-lb-stage
      padding .3rem 1.6rem

    .cc-lb-img
      max-width calc(100vw - 1.4rem) !important
      max-height calc(100vh - 8.5rem) !important

    .cc-lb-nav
      width 2.2rem
      height 2.2rem
      background rgba(20, 32, 26, .5)

    .cc-lb-prev
      left .3rem

    .cc-lb-next
      right .3rem

    .cc-lb-foot
      font-size .68rem

/* ================= v16：图片画廊、日期分组、我的足迹、搜索历史 ================= */
.community-comments
  .cc-img-filter
    display inline-flex
    align-items center
    gap .24rem

    svg
      width .82rem
      height .82rem

    &.is-active
      border-color rgba(53, 157, 119, .38) !important
      background rgba(53, 157, 119, .13) !important
      color #1e7d57 !important

  .cc-img-count
    display inline-flex
    align-items center
    justify-content center
    min-width 1.05rem
    height 1.05rem
    padding 0 .24rem
    border-radius 999px
    background rgba(53, 157, 119, .13)
    color #1e7d57
    font-size .62rem
    font-weight 700
    line-height 1

  .cc-search-hist
    display flex
    align-items center
    flex-wrap wrap
    gap .32rem
    margin .45rem 0 0

  .cc-search-hist-label
    font-size .72rem
    color var(--cc-muted)
    margin-right .1rem

  .cc-search-hist-chip
    display inline-flex
    align-items center
    height 1.6rem
    padding 0 .5rem
    border 1px solid rgba(40, 90, 64, .1)
    border-radius 999px
    background var(--cc-field)
    color var(--cc-ink)
    font-size .71rem
    cursor pointer

    &:hover
      border-color rgba(53, 157, 119, .34)
      background rgba(53, 157, 119, .08)

  .cc-search-hist-del
    margin-left .34rem
    font-size .64rem
    color var(--cc-muted)
    opacity .65

    &:hover
      opacity 1
      color #cf4f38

  .cc-search-hist-clear
    height 1.6rem
    padding 0 .4rem
    border none
    background transparent
    color var(--cc-muted)
    font-size .7rem
    cursor pointer

    &:hover
      color var(--cc-ink)

  .cc-footprint-bar
    display flex
    align-items center
    flex-wrap wrap
    gap .35rem .6rem
    margin .55rem 0 .2rem
    padding .46rem .72rem
    border 1px solid rgba(53, 157, 119, .22)
    border-radius 12px
    background linear-gradient(90deg, rgba(53, 157, 119, .095), rgba(53, 157, 119, .025))
    color var(--cc-ink)
    font-size .76rem

  .cc-footprint-icon
    font-size .95rem

  .cc-footprint-title
    font-weight 700

  .cc-footprint-level
    padding .07rem .44rem
    border-radius 999px
    background rgba(53, 157, 119, .14)
    color #1e7d57
    font-size .68rem
    font-weight 700

  .cc-footprint-stat
    color var(--cc-muted)

    strong
      color var(--cc-ink)
      font-weight 700

  .cc-footprint-toggle
    margin-left auto
    height 1.6rem
    padding 0 .65rem
    border 1px solid rgba(53, 157, 119, .26)
    border-radius 999px
    background rgba(255, 255, 255, .72)
    color #1e7d57
    font-size .71rem
    font-weight 600
    cursor pointer

    &:hover
      background rgba(53, 157, 119, .14)

    &.is-active
      border-color #2f9d71
      background #2f9d71
      color #ffffff

  .cc-gallery-wall
    margin .55rem 0 .7rem
    padding .65rem .75rem .78rem
    border 1px solid rgba(53, 157, 119, .22)
    border-radius 14px
    background linear-gradient(135deg, rgba(53, 157, 119, .07), rgba(53, 157, 119, .02))

  .cc-gallery-head
    display flex
    align-items center
    flex-wrap wrap
    gap .3rem .7rem
    margin-bottom .6rem

  .cc-gallery-title
    font-size .8rem
    font-weight 700
    color var(--cc-ink)

  .cc-gallery-count
    margin-left .3rem
    padding .07rem .44rem
    border-radius 999px
    background rgba(53, 157, 119, .14)
    color #1e7d57
    font-size .68rem
    font-weight 700

  .cc-gallery-tip
    font-size .7rem
    color var(--cc-muted)

  .cc-gallery-grid
    display grid
    grid-template-columns repeat(auto-fill, minmax(118px, 1fr))
    gap .55rem

  .cc-gallery-tile
    position relative
    display block
    padding 0
    overflow hidden
    border 1px solid var(--cc-line)
    border-radius 10px
    background var(--cc-field)
    aspect-ratio 4 / 3
    cursor pointer

    img
      display block
      width 100% !important
      height 100% !important
      max-width none !important
      margin 0 !important
      padding 0 !important
      border none !important
      border-radius 0 !important
      object-fit cover
      transition transform .28s ease

    &:hover img
      transform scale(1.06)

  .cc-gallery-tile-meta
    position absolute
    left 0
    right 0
    bottom 0
    padding .36rem .45rem
    background linear-gradient(transparent, rgba(8, 20, 14, .74))
    color #eef7f2
    font-size .67rem
    text-align left
    white-space nowrap
    overflow hidden
    text-overflow ellipsis

  .cc-date-divider
    display flex
    align-items center
    gap .6rem
    margin 1.05rem 0 .6rem

    &:first-child
      margin-top .35rem

  .cc-date-label
    flex none
    padding .16rem .62rem
    border-radius 999px
    background var(--cc-accent-soft)
    color var(--cc-accent-text)
    font-size .74rem
    font-weight 700

  .cc-date-line
    flex 1
    height 1px
    background linear-gradient(90deg, rgba(53, 157, 119, .3), transparent)

  .cc-date-count
    flex none
    color var(--cc-muted)
    font-size .68rem

:root.dark .community-comments
  .cc-img-filter.is-active
    border-color rgba(119, 216, 181, .32) !important
    background rgba(119, 216, 181, .14) !important
    color #9be5cb !important

  .cc-img-count
    background rgba(119, 216, 181, .14)
    color #9be5cb

  .cc-footprint-bar
    border-color rgba(119, 216, 181, .24)
    background linear-gradient(90deg, rgba(119, 216, 181, .11), rgba(119, 216, 181, .025))

  .cc-footprint-level
    background rgba(119, 216, 181, .14)
    color #9be5cb

  .cc-footprint-toggle
    background rgba(255, 255, 255, .045)
    color #9be5cb

    &:hover
      background rgba(119, 216, 181, .13)

    &.is-active
      background #2f8d6d
      color #ffffff

  .cc-gallery-wall
    border-color rgba(119, 216, 181, .24)
    background linear-gradient(135deg, rgba(119, 216, 181, .075), rgba(119, 216, 181, .02))

  .cc-gallery-count
    background rgba(119, 216, 181, .14)
    color #9be5cb

  .cc-date-line
    background linear-gradient(90deg, rgba(119, 216, 181, .35), transparent)

@media (max-width: 600px)
  .community-comments
    .cc-toolbar .cc-img-filter
      height 1.68rem
      padding 0 .44rem
      font-size .68rem
      gap .16rem

    .cc-toolbar .cc-img-filter > svg
      width .74rem
      height .74rem
      margin-right 0

    .cc-toolbar .cc-img-count
      min-width .94rem
      height .94rem
      font-size .58rem

    .cc-search-hist
      margin .38rem 0 0
      gap .26rem

    .cc-search-hist-label
      font-size .68rem

    .cc-search-hist-chip
      height 1.48rem
      padding 0 .42rem
      font-size .67rem

    .cc-footprint-bar
      gap .25rem .45rem
      padding .42rem .58rem
      font-size .71rem

    .cc-footprint-toggle
      margin-left 0
      height 1.5rem
      padding 0 .52rem
      font-size .68rem

    .cc-gallery-wall
      padding .55rem .58rem .62rem

    .cc-gallery-grid
      grid-template-columns repeat(auto-fill, minmax(92px, 1fr))
      gap .4rem

    .cc-gallery-tip
      font-size .66rem

    .cc-date-divider
      gap .45rem
      margin .85rem 0 .48rem

    .cc-date-label
      font-size .7rem
      padding .13rem .5rem

/* ===== v17：评论小地图、显示设置、阅读偏好 ===== */
.community-comments
  .cc-outline-wrap,
  .cc-display-wrap
    position relative

  .cc-outline-btn,
  .cc-display-btn
    display inline-flex
    align-items center
    justify-content center
    gap .3rem
    height 1.78rem
    padding 0 .58rem
    border 1px solid var(--cc-line)
    border-radius 999px
    background transparent
    color var(--cc-ink)
    font-size .74rem
    cursor pointer
    transition border-color .18s ease, background-color .18s ease, color .18s ease

    svg
      width .82rem
      height .82rem
      flex none

    &:hover,
    &.is-active
      background var(--cc-accent-soft)
      border-color var(--cc-accent-text)
      color var(--cc-accent-text)

  .cc-outline-pop,
  .cc-display-pop
    position absolute
    top calc(100% + .45rem)
    right 0
    z-index 120
    border 1px solid var(--cc-line)
    border-radius 12px
    background var(--cc-surface)
    box-shadow 0 16px 44px -12px rgba(18, 40, 30, .28)
    color var(--cc-ink)

  .cc-outline-pop
    width 310px
    max-width calc(100vw - 1.6rem)
    padding .62rem

  .cc-outline-head
    display flex
    align-items center
    justify-content space-between
    gap .5rem
    padding .12rem .35rem .55rem
    border-bottom 1px solid var(--cc-line)
    font-size .82rem
    font-weight 700

  .cc-outline-total
    font-size .68rem
    font-weight 400
    color var(--cc-muted)

  .cc-outline-list
    display flex
    flex-direction column
    gap .18rem
    max-height 320px
    overflow-y auto
    margin-top .35rem

  .cc-outline-item
    display flex
    align-items center
    gap .5rem
    width 100%
    padding .4rem .48rem
    border 1px solid transparent
    border-radius 8px
    background transparent
    color inherit
    text-align left
    cursor pointer
    transition background-color .15s ease, border-color .15s ease

    &:hover,
    &.is-active
      background var(--cc-accent-soft)
      border-color var(--cc-line)

    &.is-active .cc-outline-floor
      background var(--cc-accent-text)
      color #ffffff

  .cc-outline-floor
    flex none
    min-width 2.1rem
    padding .12rem .3rem
    border-radius 6px
    background var(--cc-accent-soft)
    color var(--cc-accent-text)
    font-size .68rem
    font-weight 700
    text-align center

  .cc-outline-main
    flex 1
    min-width 0
    display flex
    flex-direction column
    gap .1rem

  .cc-outline-nick
    font-size .74rem
    font-weight 600
    overflow hidden
    text-overflow ellipsis
    white-space nowrap

    em
      display inline-block
      margin-left .28rem
      padding 0 .28rem
      border-radius 4px
      background var(--cc-accent-text)
      color #ffffff
      font-size .58rem
      font-style normal
      font-weight 600

  .cc-outline-snip
    font-size .69rem
    color var(--cc-muted)
    overflow hidden
    text-overflow ellipsis
    white-space nowrap

  .cc-outline-stats
    flex none
    display flex
    flex-direction column
    align-items flex-end
    gap .1rem
    font-size .62rem
    color var(--cc-muted)

  .cc-display-pop
    width 252px
    padding .68rem .75rem

  .cc-display-head
    padding-bottom .5rem
    margin-bottom .3rem
    border-bottom 1px solid var(--cc-line)
    font-size .82rem
    font-weight 700

  .cc-display-row
    display flex
    align-items center
    justify-content space-between
    gap .6rem
    padding .34rem 0
    font-size .76rem

  .cc-display-seg
    display inline-flex
    padding 2px
    border-radius 999px
    background var(--cc-accent-soft)

    button
      padding .18rem .52rem
      border none
      border-radius 999px
      background transparent
      color var(--cc-muted)
      font-size .7rem
      cursor pointer

      &.is-active
        background var(--cc-accent-text)
        color #ffffff
        font-weight 600

  .cc-display-switch
    position relative
    flex none
    width 2.1rem
    height 1.16rem
    padding 0
    border 1px solid var(--cc-line)
    border-radius 999px
    background rgba(120, 140, 130, .28)
    cursor pointer
    transition background-color .18s ease

    i
      position absolute
      top .1rem
      left .1rem
      width .9rem
      height .9rem
      border-radius 50%
      background #ffffff
      box-shadow 0 1px 3px rgba(0, 0, 0, .22)
      transition transform .18s ease

    &.is-on
      background var(--cc-accent-text)
      border-color var(--cc-accent-text)

      i
        transform translateX(.92rem)

  .cc-display-tip
    margin .45rem 0 0
    font-size .66rem
    color var(--cc-muted)

  &.cc-fs-sm .cc-text
    font-size .84rem !important

  &.cc-fs-lg .cc-text
    font-size 1.02rem !important

  &.cc-density-compact
    .cc-list > .cc-item
      padding .62rem .85rem

      & + .cc-item
        margin-top .45rem

  &.cc-hide-meta .cc-tags
    display none !important

  &.cc-hide-avatar .cc-avatar:not(.cc-avatar--preview)
    display none !important

/* v17 分享弹窗挂在 document.body 顶层，须保持顶层选择器 */
.cc-share-modal
  position fixed
  top 0
  left 0
  right 0
  bottom 0
  z-index 99999
  display flex
  align-items center
  justify-content center
  padding 1rem
  background rgba(8, 18, 13, .72)
  backdrop-filter blur(6px)
  -webkit-backdrop-filter blur(6px)

.cc-share-sheet
  width 440px
  max-width 100%
  max-height calc(100vh - 2rem)
  overflow-y auto
  padding 1rem
  border 1px solid rgba(53, 157, 119, .22)
  border-radius 16px
  background #fbfdfb
  box-shadow 0 24px 70px rgba(0, 0, 0, .38)
  color #243b31

.cc-share-head
  display flex
  align-items center
  justify-content space-between
  margin-bottom .7rem

.cc-share-title
  font-size .92rem
  font-weight 700

.cc-share-close
  width 1.9rem
  height 1.9rem
  padding 0
  border 1px solid rgba(40, 70, 54, .14)
  border-radius 50%
  background rgba(40, 70, 54, .05)
  color #243b31
  font-size .85rem
  cursor pointer

  &:hover
    background rgba(40, 70, 54, .12)

.cc-share-preview
  display flex
  justify-content center
  padding .55rem
  border-radius 12px
  background #eef5f1

  img
    display block
    width 100%
    height auto
    border-radius 8px
    box-shadow 0 6px 20px rgba(17, 48, 36, .12)

.cc-share-actions
  display flex
  flex-wrap wrap
  align-items center
  justify-content flex-end
  gap .42rem
  margin-top .8rem

.cc-share-theme
  display inline-flex
  padding 2px
  margin-right auto
  border-radius 999px
  background rgba(47, 156, 114, .12)

  button
    padding .2rem .58rem
    border none
    border-radius 999px
    background transparent
    color #6b8579
    font-size .72rem
    cursor pointer

    &.is-active
      background #2f9c72
      color #ffffff
      font-weight 600

.cc-share-primary,
.cc-share-btn
  height 1.85rem
  padding 0 .75rem
  border-radius 999px
  font-size .75rem
  cursor pointer

.cc-share-primary
  border 1px solid #2f9c72
  background #2f9c72
  color #ffffff
  font-weight 600

  &:hover
    background #25825d

.cc-share-btn
  border 1px solid rgba(40, 70, 54, .18)
  background transparent
  color #243b31

  &:hover
    background rgba(47, 156, 114, .1)

.cc-share-tip
  margin .65rem 0 0
  text-align center
  font-size .68rem
  color #7c9488

@media (max-width: 600px)
  .community-comments
    .cc-subbar
      flex-wrap wrap
      gap .35rem

    .cc-subbar-info
      width 100%

    .cc-subbar-right
      width 100%
      justify-content flex-end
      flex-wrap wrap
      gap .34rem

    .cc-outline-btn
      padding 0 .44rem

      span
        display none

    .cc-display-btn
      width 1.8rem
      height 1.8rem
      padding 0

    .cc-outline-pop,
    .cc-display-pop
      position fixed
      top auto
      bottom 4.2rem
      left .8rem
      right .8rem
      width auto
      max-width none
      z-index 99999

    .cc-outline-list
      max-height 45vh

  .cc-share-sheet
    padding .75rem

  .cc-share-actions
    justify-content center

  .cc-share-theme
    margin-right 0

</style>
