<template>
  <div class="home-blog">
    <div class="scroll-progress" aria-hidden="true"></div>
    <div
      class="hero"
      :class="{ 'wallpaper-focus': wallpaperFocus }"
      @mousemove="handleHeroPointerMove"
      @mouseleave="handleHeroPointerLeave"
    >
      <transition name="hero-background">
        <div
          :key="heroImageUrl"
          class="hero-background"
          :style="{ backgroundImage: 'url(' + heroImageUrl + ')' }"
          aria-hidden="true"
        ></div>
      </transition>
      <div class="hero-spotlight" aria-hidden="true"></div>
      <div class="hero-content">
        <ModuleTransition delay="0.02">
          <p v-if="recoShowModule" class="hero-kicker">
            <span class="hero-kicker-dot"></span> 技术 · 灵感 · 日常
          </p>
        </ModuleTransition>
        <ModuleTransition>
          <img
            class="hero-img"
            v-if="recoShowModule && $frontmatter.heroImage"
            :style="heroImageStyle || {}"
            :src="$withBase($frontmatter.heroImage)"
            alt="hero"
          />
        </ModuleTransition>

        <ModuleTransition delay="0.04">
          <h1 v-if="recoShowModule && $frontmatter.heroText !== null">
            {{ $frontmatter.heroText || $title || "vuePress-theme-reco" }}
          </h1>
        </ModuleTransition>

        <ModuleTransition delay="0.08">
          <p
            v-if="recoShowModule && $frontmatter.tagline !== null"
            class="description"
          >
            {{
              $frontmatter.tagline ||
              $description ||
              "Welcome to your vuePress-theme-reco site"
            }}
          </p>
        </ModuleTransition>
        <ModuleTransition delay="0.12">
          <div v-if="recoShowModule" class="hero-actions">
            <a class="hero-action hero-action-primary" href="#latest-posts" @click.prevent="scrollToPosts">
              浏览文章 <span aria-hidden="true">↓</span>
            </a>
            <router-link class="hero-action hero-action-secondary" to="/timeline/">
              查看归档 <span aria-hidden="true">→</span>
            </router-link>
          </div>
        </ModuleTransition>
        <ModuleTransition delay="0.16">
          <ul v-if="recoShowModule" class="hero-stats">
            <li v-for="stat in heroStats" :key="stat.key">
              <strong>{{ stat.value }}</strong>
              <span>{{ stat.label }}</span>
            </li>
          </ul>
        </ModuleTransition>
        <ModuleTransition delay="0.01">
          <a class="scroll-down" href="#latest-posts" aria-label="向下浏览文章" @click.prevent="scrollToPosts"></a>
        </ModuleTransition>
      </div>
      <div
        v-if="recoShowModule"
        class="hero-carousel"
        role="group"
        aria-label="首页背景轮播"
        @mouseenter="pauseHeroForHover"
        @mouseleave="resumeHeroForHover"
        @focusin="pauseHeroForFocus"
        @focusout="handleHeroFocusOut"
      >
        <div class="hero-carousel-status" aria-live="polite">
          <span class="hero-carousel-label">TODAY'S VIEW</span>
          <span class="hero-carousel-count">{{ heroCounter }}</span>
        </div>
        <button
          class="hero-carousel-arrow"
          type="button"
          aria-label="上一张背景图"
          title="上一张"
          @click="changeHeroImage(-1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <button
          class="hero-carousel-arrow"
          type="button"
          aria-label="下一张背景图"
          title="下一张"
          @click="changeHeroImage(1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
        <button
          class="hero-carousel-autoplay"
          type="button"
          :disabled="reducedMotion"
          :aria-pressed="heroAutoplay ? 'true' : 'false'"
          :aria-label="reducedMotion ? '系统已减少动态效果，自动轮播已停用' : (heroAutoplay ? '暂停背景自动轮播' : '开启背景自动轮播')"
          :title="reducedMotion ? '系统偏好减少动态效果，自动轮播已停用' : (heroAutoplay ? '暂停自动播放' : '自动播放')"
          @click="toggleHeroAutoplay"
        >
          <span aria-hidden="true">{{ heroAutoplay ? 'Ⅱ' : '▶' }}</span>
        </button>
        <button
          class="hero-carousel-shuffle"
          type="button"
          aria-label="随机换一张背景图"
          @click="shuffleHeroImage"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h3c4 0 6 10 10 10h3m-3-3 3 3-3 3M4 17h3c1.5 0 2.6-1.3 3.6-3M14 9c1-1.3 1.8-2 3-2h3m-3-3 3 3-3 3" />
          </svg>
          <span>换一张</span>
        </button>
      </div>
      <button
        v-if="recoShowModule"
        class="wallpaper-focus-toggle"
        type="button"
        :aria-pressed="wallpaperFocus ? 'true' : 'false'"
        :aria-label="wallpaperFocus ? '退出沉浸看壁纸' : '沉浸看壁纸'"
        :title="wallpaperFocus ? '显示首页内容' : '沉浸看壁纸'"
        @click="wallpaperFocus = !wallpaperFocus"
      >
        <svg v-if="!wallpaperFocus" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.7M6.2 6.4C3.8 8 2.5 12 2.5 12s3.4 6 9.5 6c1.2 0 2.3-.2 3.2-.6" />
        </svg>
        <span>{{ wallpaperFocus ? '退出观图' : '沉浸观图' }}</span>
      </button>
    </div>

    <ModuleTransition delay="0.16">
      <div v-show="recoShowModule" class="home-blog-wrapper">
        <div
          id="latest-posts"
          class="blog-list"
          @mousemove="handleListPointerMove"
          @mouseleave="handleListPointerLeave"
          @click="handleCardClick"
          @keydown="handleListKeydown"
        >
          <div class="post-explorer" aria-label="文章筛选">
            <div class="explorer-heading">
              <div>
                <span class="explorer-eyebrow">EXPLORE THE ARCHIVE</span>
                <h2>想看点什么？</h2>
              </div>
              <div class="explorer-actions">
                <span class="result-count" aria-live="polite">找到 <strong>{{ filteredPosts.length }}</strong> 篇</span>
                <button
                  v-if="postQuery || selectedCategory || savedOnly"
                  class="clear-all-filters"
                  type="button"
                  @click="resetPostFilters"
                >清除筛选</button>
                <button
                  class="post-density"
                  type="button"
                  :aria-pressed="compactPosts ? 'true' : 'false'"
                  @click="togglePostDensity"
                >
                  <span aria-hidden="true">{{ compactPosts ? '▣' : '▤' }}</span>
                  {{ compactPosts ? '舒展卡片' : '紧凑列表' }}
                </button>
                <button
                  class="shuffle-post"
                  type="button"
                  :disabled="!filteredPosts.length"
                  @click="openRandomPost"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h3c4 0 6 10 10 10h3M17 14l3 3-3 3M4 17h3c1.5 0 2.6-1.3 3.6-3M14 9c1-1.3 1.8-2 3-2h3m-3-3 3 3-3 3" />
                  </svg>
                  随机逛一篇
                </button>
              </div>
            </div>
            <label class="post-search">
              <span aria-hidden="true" class="search-symbol">⌕</span>
              <input
                v-model="postQuery"
                type="search"
                placeholder="搜索标题、摘要或标签…"
                aria-label="搜索文章标题、摘要或标签，按斜杠键可快速聚焦"
                title="按 / 聚焦，按回车跳到结果"
                @keydown.enter="jumpToFirstResult"
              />
              <kbd v-if="!postQuery" class="search-shortcut" aria-hidden="true">/</kbd>
              <button
                v-if="postQuery"
                class="clear-search"
                type="button"
                aria-label="清空搜索"
                @click="postQuery = ''"
              >×</button>
            </label>
            <div class="category-filters-wrap" :class="{ 'has-overflow': categoryHasMore }">
              <div
                class="category-filters"
                role="group"
                aria-label="按分类筛选文章"
                @scroll.passive="syncCategoryFade"
              >
                <button
                  type="button"
                  :class="{ active: selectedCategory === '' }"
                  :aria-pressed="selectedCategory === '' ? 'true' : 'false'"
                  :aria-label="`全部文章，${$recoPosts.length} 篇`"
                  @click="selectedCategory = ''"
                >全部文章 <span class="filter-count">{{ $recoPosts.length }}</span></button>
                <button
                  v-for="category in categoryOptions"
                  :key="category.name"
                  type="button"
                  :class="{ active: selectedCategory === category.name }"
                  :aria-pressed="selectedCategory === category.name ? 'true' : 'false'"
                  :aria-label="`${category.name}，${category.pages.length} 篇`"
                  @click="selectedCategory = category.name"
                >{{ category.name }} <span class="filter-count">{{ category.pages.length }}</span></button>
                <button
                  class="favorite-filter"
                  type="button"
                  :class="{ active: savedOnly }"
                  :aria-pressed="savedOnly ? 'true' : 'false'"
                  @click="savedOnly = !savedOnly"
                >
                  我的收藏 <span>{{ savedPostPaths.length }}</span>
                </button>
              </div>
              <button
                class="category-fade-cue"
                type="button"
                aria-label="向右查看更多分类"
                @click="scrollCategoryFilters"
              >›</button>
            </div>
          </div>
          <note-abstract
            v-if="filteredPosts.length"
            :class="{ 'compact-list': compactPosts }"
            :data="filteredPosts"
            @paginationChange="paginationChange"
            @favorite-change="handleFavoriteChange"
          />
          <div v-else class="empty-results" role="status">
            <span class="empty-icon" aria-hidden="true">✦</span>
            <strong>{{ savedOnly ? '还没有收藏文章' : '暂时没有找到相关文章' }}</strong>
            <span>{{ savedOnly ? '点文章右上角的星标，喜欢的内容就会收在这里。' : '试试别的关键词，或者看看全部文章。' }}</span>
            <button type="button" @click="resetPostFilters">清除筛选</button>
          </div>
        </div>
        <div class="info-wrapper">
          <PersonalInfo />
          <h4>
            <reco-icon icon="reco-category" /> {{ $recoLocales.category }}
          </h4>
          <ul class="category-wrapper">
            <li
              class="category-item"
              v-for="(item, index) in this.$categories.list"
              :key="index"
            >
              <router-link :to="item.path">
                <span class="category-name">{{ item.name }}</span>
                <span
                  class="post-num"
                  :style="{ backgroundColor: getOneColor() }"
                  >{{ item.pages.length }}</span
                >
              </router-link>
            </li>
          </ul>
          <hr />
          <h4 v-if="$tags.list.length !== 0">
            <reco-icon icon="reco-tag" /> {{ $recoLocales.tag }}
          </h4>
          <TagList @getCurrentTag="getPagesByTags" />
          <h4
            v-if="
              $themeConfig.friendLink && $themeConfig.friendLink.length !== 0
            "
          >
            <reco-icon icon="reco-friend" /> {{ $recoLocales.friendLink }}
          </h4>
          <FriendLink />
        </div>
      </div>
    </ModuleTransition>

    <ModuleTransition delay="0.24">
      <Content v-show="recoShowModule" class="home-center" custom />
    </ModuleTransition>

    <button
      v-show="showBackToTop"
      class="back-to-top-fab"
      type="button"
      aria-label="回到页面顶部"
      title="回到顶部"
      @click="scrollToPageTop"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 19V5m0 0-6 6m6-6 6 6" />
      </svg>
    </button>
  </div>
</template>

<script>
import {
  defineComponent,
  toRefs,
  reactive,
  computed,
  onMounted,
  onBeforeUnmount,
} from "vue-demi";
import TagList from "@theme/components/TagList";
import FriendLink from "@theme/components/FriendLink";
import NoteAbstract from "@theme/components/NoteAbstract";
import { ModuleTransition, RecoIcon } from "@vuepress-reco/core/lib/components";
import PersonalInfo from "@theme/components/PersonalInfo";
import { getOneColor } from "@theme/helpers/other";
import { useInstance } from "@theme/helpers/composable";

const HERO_IMAGES = Array.from({ length: 28 }, (_, index) => {
  const imageNumber = String(index + 1).padStart(2, "0");
  return `/images/wallpapers/wallpaper-${imageNumber}.jpg`;
});
const getTodayKey = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
};
const saveHeroSelection = (date, index) => {
  try {
    window.localStorage.setItem(
      "farewell:home-hero",
      JSON.stringify({ date, index })
    );
  } catch (error) {
    // The current selection still works when browser storage is unavailable.
  }
};

export default defineComponent({
  components: {
    NoteAbstract,
    TagList,
    FriendLink,
    ModuleTransition,
    PersonalInfo,
    RecoIcon,
  },
  setup(props, ctx) {
    const instance = useInstance();

    const state = reactive({
      recoShow: false,
      heroHeight: 0,
      heroIndex: 3,
      postQuery: "",
      selectedCategory: "",
      compactPosts: false,
      savedOnly: false,
      categoryHasMore: false,
      showBackToTop: false,
      savedPostPaths: [],
      heroAutoplay: false,
      reducedMotion: false,
      wallpaperFocus: false,
    });

    let heroAutoplayTimer = null;
    let heroHoverPaused = false;
    let heroFocusPaused = false;

    // 鼠标视差：把指针位置写进 CSS 变量，真正的位置更新交给 rAF，避免每次移动都触发布局
    let pointerFrame = null;
    let pointerTarget = null;
    // 概览数字滚动
    let statFrame = null;

    const stopHeroAutoplay = () => {
      if (heroAutoplayTimer) {
        window.clearInterval(heroAutoplayTimer);
        heroAutoplayTimer = null;
      }
    };

    const startHeroAutoplay = () => {
      if (
        heroAutoplayTimer || !state.heroAutoplay || heroHoverPaused ||
        heroFocusPaused || document.hidden ||
        state.reducedMotion
      ) return;

      heroAutoplayTimer = window.setInterval(() => {
        const nextIndex = (state.heroIndex + 1) % HERO_IMAGES.length;
        state.heroIndex = nextIndex;
        saveHeroSelection(getTodayKey(), nextIndex);
        const image = new window.Image();
        image.src = instance.$withBase(HERO_IMAGES[(nextIndex + 1) % HERO_IMAGES.length]);
      }, 8000);
    };

    const pauseHeroForHover = () => {
      heroHoverPaused = true;
      stopHeroAutoplay();
    };

    const resumeHeroForHover = () => {
      heroHoverPaused = false;
      startHeroAutoplay();
    };

    const pauseHeroForFocus = () => {
      heroFocusPaused = true;
      stopHeroAutoplay();
    };

    const handleHeroFocusOut = (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        heroFocusPaused = false;
        startHeroAutoplay();
      }
    };

    const handleHeroVisibility = () => {
      if (document.hidden) stopHeroAutoplay();
      else startHeroAutoplay();
    };

    const toggleHeroAutoplay = () => {
      if (state.reducedMotion) return;
      state.heroAutoplay = !state.heroAutoplay;
      try {
        window.localStorage.setItem("farewell:hero-autoplay", state.heroAutoplay ? "on" : "off");
      } catch (error) {
        // The setting still applies for this visit when browser storage is unavailable.
      }
      if (state.heroAutoplay) {
        // Starting from the carousel control should take effect immediately;
        // the click itself has already placed the pointer and focus inside it.
        heroHoverPaused = false;
        heroFocusPaused = false;
        startHeroAutoplay();
      } else {
        stopHeroAutoplay();
      }
    };

    const recoShowModule = computed(
      () => instance && instance.$parent.recoShowModule
    );

    const heroImageStyle = computed(
      () => instance.$frontmatter.heroImageStyle || {}
    );

    const heroImageUrl = computed(() =>
      instance.$withBase(HERO_IMAGES[state.heroIndex])
    );
    const heroCounter = computed(() => {
      const current = String(state.heroIndex + 1).padStart(2, "0");
      const total = String(HERO_IMAGES.length).padStart(2, "0");
      return `${current} / ${total}`;
    });

    // ---------- 概览数字 ----------
    const statDisplay = reactive({ posts: 0, categories: 0, tags: 0, saved: 0 });

    const readStatTargets = () => ({
      posts: (instance.$recoPosts || []).length,
      categories: (instance.$categories && instance.$categories.list
        ? instance.$categories.list
        : []).length,
      tags: instance.$tags && instance.$tags.list ? instance.$tags.list.length : 0,
      saved: state.savedPostPaths.length,
    });

    const heroStats = computed(() => [
      { key: "posts", label: "篇文章", value: statDisplay.posts },
      { key: "categories", label: "个分类", value: statDisplay.categories },
      { key: "tags", label: "个标签", value: statDisplay.tags },
      { key: "saved", label: "篇收藏", value: statDisplay.saved },
    ]);

    const syncStats = () => {
      const targets = readStatTargets();
      statDisplay.posts = targets.posts;
      statDisplay.categories = targets.categories;
      statDisplay.tags = targets.tags;
      statDisplay.saved = targets.saved;
    };

    const animateStats = () => {
      const targets = readStatTargets();
      if (state.reducedMotion) {
        syncStats();
        return;
      }
      const startedAt = Date.now();
      const duration = 900;
      const tick = () => {
        const progress = Math.min(1, (Date.now() - startedAt) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        statDisplay.posts = Math.round(targets.posts * eased);
        statDisplay.categories = Math.round(targets.categories * eased);
        statDisplay.tags = Math.round(targets.tags * eased);
        statDisplay.saved = Math.round(targets.saved * eased);
        statFrame = progress < 1 ? window.requestAnimationFrame(tick) : null;
      };
      statFrame = window.requestAnimationFrame(tick);
    };

    // ---------- Hero 鼠标视差 ----------
    const applyHeroPointer = () => {
      pointerFrame = null;
      if (!pointerTarget) return;
      const { el, nx, ny, px, py } = pointerTarget;
      el.style.setProperty("--hero-mx", nx.toFixed(4));
      el.style.setProperty("--hero-my", ny.toFixed(4));
      el.style.setProperty("--hero-px", px);
      el.style.setProperty("--hero-py", py);
      el.style.setProperty("--hero-active", "1");
    };

    const handleHeroPointerMove = (event) => {
      const el = event.currentTarget;
      if (state.reducedMotion || !el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratioX = (event.clientX - rect.left) / rect.width;
      const ratioY = (event.clientY - rect.top) / rect.height;
      pointerTarget = {
        el,
        nx: ratioX - 0.5,
        ny: ratioY - 0.5,
        px: `${(ratioX * 100).toFixed(2)}%`,
        py: `${(ratioY * 100).toFixed(2)}%`,
      };
      if (pointerFrame === null) {
        pointerFrame = window.requestAnimationFrame(applyHeroPointer);
      }
    };

    const handleHeroPointerLeave = (event) => {
      const el = event.currentTarget;
      if (pointerFrame !== null) {
        window.cancelAnimationFrame(pointerFrame);
        pointerFrame = null;
      }
      pointerTarget = null;
      if (!el) return;
      el.style.setProperty("--hero-active", "0");
      el.style.setProperty("--hero-mx", "0");
      el.style.setProperty("--hero-my", "0");
    };

    // ---------- 卡片 3D 倾斜 ----------
    // 事件委托到列表容器，单张卡片不必各自绑定监听
    const TILT_RANGE = 10; // 指针从中心到边缘，对应 ±5deg
    let tiltFrame = null;
    let tiltPayload = null;
    let tiltedItem = null;

    const resetCardTilt = (item) => {
      if (!item) return;
      item.style.setProperty("--tilt-x", "0deg");
      item.style.setProperty("--tilt-y", "0deg");
    };

    const applyCardTilt = () => {
      tiltFrame = null;
      if (!tiltPayload) return;
      const { item, tiltX, tiltY } = tiltPayload;
      item.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
      item.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
    };

    const handleListPointerMove = (event) => {
      // 紧凑列表卡片很矮，倾斜反而显得抖；减少动态效果时一律关闭
      if (state.reducedMotion || state.compactPosts) return;
      const target = event.target;
      const item = target && target.closest ? target.closest(".abstract-item") : null;

      if (tiltedItem && tiltedItem !== item) {
        resetCardTilt(tiltedItem);
        tiltedItem = null;
      }
      if (!item) return;

      const rect = item.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratioX = (event.clientX - rect.left) / rect.width - 0.5;
      const ratioY = (event.clientY - rect.top) / rect.height - 0.5;
      tiltPayload = {
        item,
        tiltX: -ratioY * TILT_RANGE,
        tiltY: ratioX * TILT_RANGE,
      };
      tiltedItem = item;
      if (tiltFrame === null) {
        tiltFrame = window.requestAnimationFrame(applyCardTilt);
      }
    };

    const handleListPointerLeave = () => {
      resetCardTilt(tiltedItem);
      tiltedItem = null;
      tiltPayload = null;
      if (tiltFrame !== null) {
        window.cancelAnimationFrame(tiltFrame);
        tiltFrame = null;
      }
    };

    const categoryOptions = computed(() => instance.$categories.list || []);
    const filteredPosts = computed(() => {
      const query = state.postQuery.trim().toLocaleLowerCase();
      return (instance.$recoPosts || []).filter((post) => {
        const categories = post.frontmatter.categories || [];
        const tags = post.frontmatter.tags || [];
        const categoryList = Array.isArray(categories) ? categories : [categories];
        const tagList = Array.isArray(tags) ? tags : [tags];
        const hasCategory =
          !state.selectedCategory || categoryList.includes(state.selectedCategory);
        const isSaved =
          !state.savedOnly || state.savedPostPaths.includes(post.path);
        const searchableText = [
          post.title,
          post.excerpt,
          ...tagList,
          ...categoryList,
        ]
          .join(" ")
          .replace(/<[^>]*>/g, " ")
          .toLocaleLowerCase();
        return hasCategory && isSaved && (!query || searchableText.includes(query));
      });
    });

    const handleSearchShortcut = (event) => {
      const target = event.target;
      const isEditing = target && (
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable
      );
      if (event.key === "/" && !isEditing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const search = document.querySelector(".home-blog .post-search input");
        if (search) {
          event.preventDefault();
          search.focus();
        }
      } else if (
        event.key === "Escape" &&
        (state.postQuery || state.selectedCategory || state.savedOnly)
      ) {
        state.postQuery = "";
        state.selectedCategory = "";
        state.savedOnly = false;
      }
    };

    const updateCoverNavbar = () => {
      document.body.classList.toggle("home-nav-scrolled", window.pageYOffset > 72);
      // 顶部阅读进度：驱动 .scroll-progress 的 scaleX
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? window.pageYOffset / scrollable : 0;
      document.documentElement.style.setProperty(
        "--scroll-progress",
        Math.min(1, Math.max(0, progress)).toFixed(4)
      );
      state.showBackToTop = window.pageYOffset > 600;
    };

    // 分页控件是 <span>，默认键盘到不了；补上语义与焦点，
    // 页码切换后 DOM 会重建，所以每次都重新增强一次。
    const enhancePagination = () => {
      const items = document.querySelectorAll(".pagation-list .jump");
      items.forEach((el) => {
        if (el.classList.contains("bgprimary") || getComputedStyle(el).display === "none") {
          el.removeAttribute("tabindex");
          el.removeAttribute("role");
          return;
        }
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
      });
    };

    // 移动端分类条是横向滚动的：右侧还有内容时给一条渐隐 + 箭头，
    // 划到底就自动收起，避免把最后一个分类误显示成"被禁用"。
    const syncCategoryFade = () => {
      const el = document.querySelector(".category-filters");
      if (!el) return;
      state.categoryHasMore =
        el.scrollWidth - el.clientWidth - el.scrollLeft > 12;
    };

    onMounted(() => {
      document.addEventListener("keydown", handleSearchShortcut);
      document.body.classList.add("home-cover-page");
      updateCoverNavbar();
      window.addEventListener("scroll", updateCoverNavbar, { passive: true });
      state.heroHeight = document.querySelector(".hero").clientHeight;
      state.recoShow = true;
      state.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      try {
        state.compactPosts = window.localStorage.getItem("farewell:post-density") === "compact";
        state.heroAutoplay = !state.reducedMotion && window.localStorage.getItem("farewell:hero-autoplay") === "on";
      } catch (error) {
        state.compactPosts = false;
        state.heroAutoplay = false;
      }
      const today = getTodayKey();
      let savedHero = null;
      try {
        savedHero = JSON.parse(window.localStorage.getItem("farewell:home-hero") || "null");
      } catch (error) {
        savedHero = null;
      }

      const hasValidSavedIndex =
        savedHero && Number.isInteger(savedHero.index) &&
        savedHero.index >= 0 && savedHero.index < HERO_IMAGES.length;
      if (hasValidSavedIndex && savedHero.date === today) {
        state.heroIndex = savedHero.index;
      } else {
        const previousIndex = hasValidSavedIndex ? savedHero.index : -1;
        let nextIndex = Math.floor(Math.random() * HERO_IMAGES.length);
        if (HERO_IMAGES.length > 1 && nextIndex === previousIndex) {
          nextIndex = (nextIndex + 1) % HERO_IMAGES.length;
        }
        state.heroIndex = nextIndex;
        saveHeroSelection(today, nextIndex);
      }

      const nextImage = new window.Image();
      nextImage.src = instance.$withBase(
        HERO_IMAGES[(state.heroIndex + 1) % HERO_IMAGES.length]
      );
      try {
        const savedPaths = JSON.parse(window.localStorage.getItem("farewell:saved-posts") || "[]");
        state.savedPostPaths = Array.isArray(savedPaths) ? savedPaths : [];
      } catch (error) {
        state.savedPostPaths = [];
      }
      document.addEventListener("visibilitychange", handleHeroVisibility);
      window.addEventListener("resize", syncCategoryFade);
      window.requestAnimationFrame(syncCategoryFade);
      window.setTimeout(enhancePagination, 400);
      animateStats();
      startHeroAutoplay();
    });

    onBeforeUnmount(() => {
      document.removeEventListener("keydown", handleSearchShortcut);
      window.removeEventListener("scroll", updateCoverNavbar);
      window.removeEventListener("resize", syncCategoryFade);
      document.removeEventListener("visibilitychange", handleHeroVisibility);
      stopHeroAutoplay();
      if (statFrame !== null) {
        window.cancelAnimationFrame(statFrame);
        statFrame = null;
      }
      if (pointerFrame !== null) {
        window.cancelAnimationFrame(pointerFrame);
        pointerFrame = null;
      }
      if (tiltFrame !== null) {
        window.cancelAnimationFrame(tiltFrame);
        tiltFrame = null;
      }
      resetCardTilt(tiltedItem);
      document.body.classList.remove("home-cover-page", "home-nav-scrolled");
    });

    return {
      recoShowModule,
      heroImageStyle,
      heroImages: HERO_IMAGES,
      heroImageUrl,
      heroCounter,
      heroStats,
      statDisplay,
      categoryOptions,
      filteredPosts,
      syncCategoryFade,
      enhancePagination,
      handleHeroPointerMove,
      handleHeroPointerLeave,
      handleListPointerMove,
      handleListPointerLeave,
      toggleHeroAutoplay,
      pauseHeroForHover,
      resumeHeroForHover,
      pauseHeroForFocus,
      handleHeroFocusOut,
      ...toRefs(state),
      getOneColor,
    };
  },
  methods: {
    scrollCategoryFilters() {
      const el = document.querySelector(".category-filters");
      if (!el) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollBy({
        left: Math.max(160, el.clientWidth * 0.7),
        behavior: reduced ? "auto" : "smooth",
      });
    },
    // 卡片空白处也能打开文章：把点击区域从标题那一行扩大到整卡。
    // 链接/按钮/输入框与拖选文字一律不接管，避免影响收藏、筛选和复制。
    handleCardClick(event) {
      const target = event.target;
      if (!target || !target.closest) return;
      const card = target.closest(".abstract-item");
      if (!card) return;
      if (target.closest("a, button, input, label")) return;
      if (window.getSelection && String(window.getSelection()).trim()) return;
      const link = card.querySelector(".title a");
      if (link) link.click();
    },
    scrollToPageTop() {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    },
    handleListKeydown(event) {
      const target = event.target;
      if (!target || !target.matches) return;
      // 分页「跳转至 ___ [前往]」：回车直接跳页，少点一次按钮
      if (event.key === "Enter" && target.matches(".jumpinp input")) {
        const go = document.querySelector(".pagation .gobtn");
        if (go) {
          event.preventDefault();
          go.click();
        }
        return;
      }
      // 分页数字 / 上一页 / 下一页：Enter 或空格等价于点击
      if (
        (event.key === "Enter" || event.key === " ") &&
        target.classList.contains("jump") &&
        target.getAttribute("tabindex") === "0"
      ) {
        event.preventDefault();
        target.click();
      }
    },
    jumpToFirstResult() {
      const list = document.querySelector("#latest-posts");
      if (!list) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      list.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      // 结果滚动到位后把焦点交给第一条，键盘用户连按 Enter 就能打开
      const first = document.querySelector(".abstract-wrapper .abstract-item .title a");
      if (first) {
        window.setTimeout(() => first.focus({ preventScroll: true }), reduced ? 0 : 480);
      }
    },
    changeHeroImage(direction) {
      const total = this.heroImages.length;
      const nextIndex = (this.heroIndex + direction + total) % total;
      this.heroIndex = nextIndex;
      this.persistHeroSelection(nextIndex);
      this.preloadHeroImage((nextIndex + 1) % total);
    },
    shuffleHeroImage() {
      const total = this.heroImages.length;
      if (total < 2) return;
      const offset = 1 + Math.floor(Math.random() * (total - 1));
      const nextIndex = (this.heroIndex + offset) % total;
      this.heroIndex = nextIndex;
      this.persistHeroSelection(nextIndex);
      this.preloadHeroImage((nextIndex + 1) % total);
    },
    persistHeroSelection(index) {
      try {
        window.localStorage.setItem(
          "farewell:home-hero",
          JSON.stringify({ date: getTodayKey(), index })
        );
      } catch (error) {
        // The current selection still works when browser storage is unavailable.
      }
    },
    preloadHeroImage(index) {
      const image = new window.Image();
      image.src = this.$withBase(this.heroImages[index]);
    },
    resetPostFilters() {
      this.postQuery = "";
      this.selectedCategory = "";
      this.savedOnly = false;
    },
    togglePostDensity() {
      this.compactPosts = !this.compactPosts;
      try {
        window.localStorage.setItem(
          "farewell:post-density",
          this.compactPosts ? "compact" : "comfortable"
        );
      } catch (error) {
        // Keep the current view even when browser storage is unavailable.
      }
    },
    handleFavoriteChange({ path, saved }) {
      this.savedPostPaths = saved
        ? [...new Set([...this.savedPostPaths, path])]
        : this.savedPostPaths.filter((savedPath) => savedPath !== path);
      // 收藏数变化时不必重跑滚动动画，直接同步终值
      if (this.statDisplay) this.statDisplay.saved = this.savedPostPaths.length;
    },
    openRandomPost() {
      if (!this.filteredPosts.length) return;
      const post = this.filteredPosts[Math.floor(Math.random() * this.filteredPosts.length)];
      this.$router.push(post.path);
    },
    scrollToPosts() {
      const posts = document.getElementById("latest-posts");
      if (!posts) return;

      const supportsSmoothScroll =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches === false;
      posts.scrollIntoView({
        behavior: supportsSmoothScroll ? "smooth" : "auto",
        block: "start",
      });
      window.history.replaceState(null, "", "#latest-posts");
    },
    paginationChange(page) {
      setTimeout(() => {
        window.scrollTo(0, this.heroHeight);
        this.enhancePagination();
      }, 100);
    },
    getPagesByTags(tagInfo) {
      this.$router.push({ path: tagInfo.path });
    },
  },
});
</script>

<style lang="stylus">
.home-blog {
  padding: 0;
  margin: 0px auto;

  // 顶部阅读进度条，由 --scroll-progress 驱动
  .scroll-progress {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 9999;
    width: 100%;
    height: 2px;
    transform: scaleX(var(--scroll-progress, 0));
    transform-origin: 0 50%;
    background: linear-gradient(90deg, #1c8a5c, #35d39a 58%, #7fe3c0);
    pointer-events: none;
  }

  .scroll-down::after {
    content: '';
    position: absolute;
    display: block;
    bottom: -5 rem;
    left: calc(50% - 1.5rem);
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 100%;
    border: 0.75rem solid #f8d86a;
    border-left: none;
    border-top: none;
    transform-origin: 50% 50%;
    transform: rotate(45deg);
    -webkit-animation: shaking 3s infinite;
  }

  @keyframes shaking {
    0% {
      transform: translateY(0.7rem);
    }

    50% {
      transform: translateY(-0.9rem);
    }

    100% {
      transform: translateY(0.7rem);
    }
  }

  .hero {
    margin: $navbarHeight auto 0;
    position: relative;
    box-sizing: border-box;
    padding: 0 20px;
    height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    isolation: isolate;
    overflow: hidden;
    background: #111827;

    // 鼠标位置由 JS 写入：-1 ~ 1 的归一化偏移 + 光斑落点百分比
    --hero-mx: 0;
    --hero-my: 0;
    --hero-px: 50%;
    --hero-py: 50%;
    --hero-active: 0;

    // 跟随光标的一束柔光，桌面端才有意义
    .hero-spotlight {
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      opacity: var(--hero-active);
      background: radial-gradient(
        360px circle at var(--hero-px) var(--hero-py),
        rgba(255, 255, 255, .17),
        rgba(255, 255, 255, .05) 42%,
        transparent 68%
      );
      transition: opacity .4s ease;
    }

    .hero-background {
      position: absolute;
      inset: 0;
      z-index: -2;
      background-position: center;
      background-size: cover;
      background-repeat: no-repeat;
      transform: scale(1.015);
      will-change: opacity;
    }

    .hero-background-enter-active,
    .hero-background-leave-active {
      transition: opacity .65s ease;
    }

    .hero-background-enter,
    .hero-background-leave-to {
      opacity: 0;
    }

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      // 两层色光叠在照片上，再由两层渐变压暗，保留原有遮罩逻辑
      background:
        radial-gradient(closest-side, rgba(56, 189, 148, .3), transparent 72%) 12% 26% / 46vw 46vw no-repeat,
        radial-gradient(closest-side, rgba(110, 150, 255, .22), transparent 72%) 86% 72% / 50vw 50vw no-repeat,
        linear-gradient(90deg, rgba(7, 14, 26, .64), rgba(7, 14, 26, .16) 72%),
        linear-gradient(180deg, rgba(7, 14, 26, .1), rgba(7, 14, 26, .3) 60%, rgba(7, 14, 26, .55));
    }

    .hero-content {
      position: relative;
      z-index: 1;
      max-width: 760px;
      padding: 3.1rem 3.5rem;
      border: 1px solid rgba(255, 255, 255, .16);
      border-radius: 30px;
      background: linear-gradient(155deg, rgba(22, 36, 56, .42), rgba(8, 15, 26, .24));
      backdrop-filter: blur(18px) saturate(1.18);

      // 只在带精确指针的设备上跟随鼠标，触屏保持静止
      @media (hover: hover) and (pointer: fine) {
        transform: translate3d(
          calc(var(--hero-mx) * 12px),
          calc(var(--hero-my) * 12px + var(--hero-lift)),
          0
        );
      }

      // 顶部一道极细的高光，模拟玻璃边缘的折射
      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 12%;
        right: 12%;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .55), transparent);
        opacity: .8;
      }
    }

    .hero-carousel {
      position: absolute;
      left: clamp(5.25rem, 7.5vw, 6rem);
      bottom: clamp(1.2rem, 3.2vw, 2.5rem);
      z-index: 2;
      display: flex;
      align-items: center;
      gap: .45rem;
      padding: .5rem;
      border: 1px solid rgba(255, 255, 255, .3);
      border-radius: 18px;
      background: rgba(14, 24, 39, .34);
      box-shadow: 0 10px 30px rgba(4, 10, 20, .18);
      color: #fff;
      backdrop-filter: blur(14px);
    }

    .hero-carousel-status {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 5.2rem;
      padding: 0 .65rem;
      line-height: 1.2;
    }

    .hero-carousel-label {
      margin-bottom: .2rem;
      color: rgba(255, 255, 255, .7);
      font-size: .57rem;
      font-weight: 700;
      letter-spacing: .11em;
    }

    .hero-carousel-count {
      font-size: .88rem;
      font-variant-numeric: tabular-nums;
      font-weight: 650;
      letter-spacing: .07em;
    }

    .hero-carousel-arrow,
    .hero-carousel-autoplay,
    .hero-carousel-shuffle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 38px;
      height: 38px;
      padding: 0;
      border: 1px solid rgba(255, 255, 255, .22);
      border-radius: 12px;
      background: rgba(255, 255, 255, .1);
      color: #fff;
      cursor: pointer;
      transition: background .2s ease, transform .2s ease, border-color .2s ease;

      svg {
        width: 17px;
        height: 17px;
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1.8;
      }

      &:hover {
        transform: translateY(-2px);
        border-color: rgba(255, 255, 255, .6);
        background: rgba(255, 255, 255, .22);
      }

      &:focus-visible {
        outline: 2px solid #fff;
        outline-offset: 3px;
      }
    }

    .hero-carousel-autoplay[aria-pressed="true"] {
      border-color: rgba(142, 230, 196, .68);
      background: rgba(142, 230, 196, .2);
      color: #d8ffee;
      box-shadow: inset 0 0 0 1px rgba(142, 230, 196, .12), 0 0 18px rgba(142, 230, 196, .18);
    }

    .hero-carousel-autoplay:disabled {
      cursor: not-allowed;
      opacity: .46;
    }

    .hero-carousel-shuffle {
      gap: .45rem;
      padding: 0 .85rem;
      border-color: rgba(255, 255, 255, .48);
      background: rgba(255, 255, 255, .94);
      color: #172235;
      font: inherit;
      font-size: .78rem;
      font-weight: 700;

      &:hover {
        border-color: #fff;
        background: #fff;
      }
    }

    .hero-kicker {
      display: inline-flex;
      align-items: center;
      gap: .55rem;
      margin: 0 auto 1.25rem;
      padding: .45rem .85rem;
      border: 1px solid rgba(255, 255, 255, .3);
      border-radius: 999px;
      background: rgba(255, 255, 255, .12);
      color: rgba(255, 255, 255, .94);
      font-size: .9rem;
      letter-spacing: .08em;
      backdrop-filter: blur(8px);
    }

    .hero-kicker-dot {
      width: .48rem;
      height: .48rem;
      border-radius: 50%;
      background: #8ee6c4;
      box-shadow: 0 0 0 4px rgba(142, 230, 196, .18), 0 0 14px rgba(142, 230, 196, .8);
    }

    .hero-img {
      max-width: 300px;
      margin: 0 auto 1.5rem;
    }

    h1 {
      display: block;
      margin: 0 auto 1.6rem;
      color: #fff;
      font-size: clamp(2.6rem, 6.4vw, 4.4rem);
      line-height: 1.1;
      letter-spacing: -.022em;
      background: linear-gradient(102deg, #ffffff 16%, #d8fff1 56%, #7fe3c0 100%);
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 3px 30px rgba(0, 0, 0, .34));
    }

    .description {
      margin: 1.8rem auto;
      font-size: 1.6rem;
      line-height: 1.3;
      color: rgba(255, 255, 255, .92);
      text-shadow: 0 1px 12px rgba(0, 0, 0, .3);
    }

    .hero-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: .8rem;
      margin-top: 2rem;
    }

    .hero-action {
      display: inline-flex;
      align-items: center;
      gap: .55rem;
      min-height: 46px;
      padding: .7rem 1.25rem;
      border: 1px solid rgba(255, 255, 255, .62);
      border-radius: 999px;
      color: #fff;
      font-size: 1rem;
      font-weight: 600;
      text-decoration: none;
      transition: transform .2s ease, background .2s ease, box-shadow .2s ease;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, .2);
      }
    }

    .hero-action-primary {
      position: relative;
      overflow: hidden;
      border-color: transparent;
      background: linear-gradient(118deg, #1c8a5c 0%, #35d39a 55%, #1c8a5c 100%);
      box-shadow: 0 14px 34px -12px rgba(53, 211, 154, .72);

      // 悬停时一道白光斜掠而过
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(100deg, transparent 32%, rgba(255, 255, 255, .52) 50%, transparent 68%);
        transform: translateX(-130%);
        transition: transform .75s cubic-bezier(.22, 1, .36, 1);
      }

      &:hover {
        box-shadow: 0 18px 44px -12px rgba(53, 211, 154, .88);

        &::after {
          transform: translateX(130%);
        }
      }
    }

    .hero-action-secondary {
      border-color: rgba(255, 255, 255, .44);
      background: rgba(255, 255, 255, .1);
      backdrop-filter: blur(10px);

      &:hover {
        border-color: rgba(255, 255, 255, .82);
        background: rgba(255, 255, 255, .2);
      }
    }

    .hero-stats {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      flex-wrap: wrap;
      gap: .35rem 2.4rem;
      margin: 2rem 0 0;
      padding: 1.15rem 0 0;
      list-style: none;
      border-top: 1px solid rgba(255, 255, 255, .16);

      li {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: .12rem;
        min-width: 4.6rem;
      }

      strong {
        color: #fff;
        font-size: 1.55rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1.12;
        text-shadow: 0 2px 14px rgba(0, 0, 0, .28);
      }

      span {
        color: rgba(255, 255, 255, .7);
        font-size: .74rem;
        letter-spacing: .05em;
        white-space: nowrap;
      }
    }

    .scroll-down {
      bottom: 2.5rem;
      width: 44px;
      height: 44px;
      border: 1px solid rgba(255, 255, 255, .65);
      border-radius: 50%;
      background: rgba(255, 255, 255, .12);
      transition: background .2s ease, transform .2s ease;

      &:hover {
        transform: translateY(3px);
        background: rgba(255, 255, 255, .25);
      }

      &::after {
        bottom: 15px;
        left: 15px;
        width: 12px;
        height: 12px;
        border-width: 0 2px 2px 0;
        border-color: white;
      }
    }
  }

  .home-blog-wrapper {
    display: flex;
    align-items: flex-start;
    margin: 20px auto 0;
    padding: 0 20px;
    max-width: $homePageWidth;

    .blog-list {
      flex: auto;
      width: 0;

      .abstract-wrapper {
        .abstract-item:last-child {
          margin-bottom: 0px;
        }
      }
    }

    .info-wrapper {
      position: -webkit-sticky;
      position: sticky;
      top: 70px;
      overflow: hidden;
      transition: all 0.3s;
      margin-left: 15px;
      flex: 0 0 300px;
      height: auto;
      box-shadow: var(--box-shadow);
      border-radius: $borderRadius;
      box-sizing: border-box;
      padding: 0 15px;
      background: var(--background-color);

      &:hover {
        box-shadow: var(--box-shadow-hover);
      }

      h4 {
        color: var(--text-color);
      }

      .category-wrapper {
        list-style: none;
        padding-left: 0;

        .category-item {
          margin-bottom: 0.4rem;
          padding: 0.4rem 0.8rem;
          transition: all 0.5s;
          border-radius: $borderRadius;
          box-shadow: var(--box-shadow);
          background-color: var(--background-color);

          &:hover {
            transform: scale(1.04);

            a {
              color: $accentColor;
            }
          }

          a {
            display: flex;
            justify-content: space-between;
            align-items: center;
            color: var(--text-color);

            .post-num {
              width: 1.6rem;
              height: 1.6rem;
              text-align: center;
              line-height: 1.6rem;
              border-radius: $borderRadius;
              background: #eee;
              font-size: 13px;
              color: #fff;
            }
          }
        }
      }
    }
  }
}

@media (max-width: $MQMobile) {
  .home-blog {
    .hero {
      height: 540px;

      .hero-content {
        width: 100%;
        padding: 1.5rem 1.3rem;
        margin-bottom: 4rem;
        border-radius: 20px;
      }

      .hero-carousel {
        left: 5rem;
        bottom: .85rem;
        gap: .32rem;
        padding: .38rem;
        border-radius: 15px;
      }

      .hero-carousel-status {
        min-width: 4.3rem;
        padding: 0 .4rem;
      }

      .hero-carousel-label {
        font-size: .5rem;
      }

      .hero-carousel-count {
        font-size: .8rem;
      }

      .hero-carousel-arrow,
      .hero-carousel-autoplay,
      .hero-carousel-shuffle {
        min-width: 34px;
        height: 34px;
        border-radius: 11px;
      }

      .hero-carousel-shuffle {
        gap: .3rem;
        padding: 0 .65rem;
        font-size: .72rem;
      }

      .scroll-down {
        display: none;
      }

      img {
        max-height: 210px;
        margin: 2rem auto 1.2rem;
      }

      h1 {
        margin: 0 auto 1rem;
        font-size: 2rem;
      }

      .description {
        margin: 1rem auto;
        font-size: 1.08rem;
      }

      .hero-actions {
        margin-top: 1.25rem;
      }

      .hero-stats {
        gap: .3rem 1.15rem;
        margin-top: 1.2rem;
        padding-top: .85rem;

        li {
          min-width: 3.9rem;
        }

        strong {
          font-size: 1.28rem;
        }
      }

      .action-button {
        font-size: 1rem;
        padding: 0.6rem 1.2rem;
      }
    }

    .home-blog-wrapper {
      display: block !important;

      .blog-list {
        width: auto;
      }

      .info-wrapper {
        // display none!important
        margin-left: 0;

        .personal-info-wrapper {
          display: none;
        }
      }
    }
  }
}

@media (max-width: $MQMobileNarrow) {
  .home-blog {
    .hero {
      height: 500px;

      .hero-content {
        padding: 1.3rem 1rem;
        margin-bottom: 4rem;
      }

      .hero-carousel {
        left: 4.4rem;
      }

      .hero-carousel-status {
        min-width: 3.5rem;
      }

      .hero-carousel-label,
      .hero-carousel-shuffle span {
        display: none;
      }

      .hero-carousel-shuffle {
        width: 34px;
        padding: 0;
      }

      img {
        max-height: 210px;
        margin: 2rem auto 1.2rem;
      }

      h1 {
        margin: 0 auto 1.8rem;
        font-size: 2rem;
      }

      h1, .description, .action {
        // margin: 1.2rem auto;
      }

      .description {
        font-size: 1.2rem;
      }

      .action-button {
        font-size: 1rem;
        padding: 0.6rem 1.2rem;
      }
    }

    .home-blog-wrapper {
      display: block !important;

      .blog-list {
        width: auto;
      }

      .info-wrapper {
        // display none!important
        margin-left: 0;

        .personal-info-wrapper {
          display: none;
        }
      }
    }
  }
}
</style>
