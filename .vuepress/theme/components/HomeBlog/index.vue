<template>
  <div class="home-blog">
    <div class="hero">
      <transition name="hero-background">
        <div
          :key="heroImageUrl"
          class="hero-background"
          :style="{ backgroundImage: 'url(' + heroImageUrl + ')' }"
          aria-hidden="true"
        ></div>
      </transition>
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
    </div>

    <ModuleTransition delay="0.16">
      <div v-show="recoShowModule" class="home-blog-wrapper">
        <div id="latest-posts" class="blog-list">
          <div class="post-explorer" aria-label="文章筛选">
            <div class="explorer-heading">
              <div>
                <span class="explorer-eyebrow">EXPLORE THE ARCHIVE</span>
                <h2>想看点什么？</h2>
              </div>
              <div class="explorer-actions">
                <span class="result-count">找到 <strong>{{ filteredPosts.length }}</strong> 篇</span>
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
            <div class="category-filters" role="group" aria-label="按分类筛选文章">
              <button
                type="button"
                :class="{ active: selectedCategory === '' }"
                @click="selectedCategory = ''"
              >全部文章</button>
              <button
                v-for="category in categoryOptions"
                :key="category.name"
                type="button"
                :class="{ active: selectedCategory === category.name }"
                @click="selectedCategory = category.name"
              >{{ category.name }}</button>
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
      savedPostPaths: [],
      heroAutoplay: false,
      reducedMotion: false,
    });

    let heroAutoplayTimer = null;
    let heroHoverPaused = false;
    let heroFocusPaused = false;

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
      } else if (event.key === "Escape" && state.postQuery) {
        state.postQuery = "";
      }
    };

    const updateCoverNavbar = () => {
      document.body.classList.toggle("home-nav-scrolled", window.pageYOffset > 72);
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
      startHeroAutoplay();
    });

    onBeforeUnmount(() => {
      document.removeEventListener("keydown", handleSearchShortcut);
      window.removeEventListener("scroll", updateCoverNavbar);
      document.removeEventListener("visibilitychange", handleHeroVisibility);
      stopHeroAutoplay();
      document.body.classList.remove("home-cover-page", "home-nav-scrolled");
    });

    return {
      recoShowModule,
      heroImageStyle,
      heroImages: HERO_IMAGES,
      heroImageUrl,
      heroCounter,
      categoryOptions,
      filteredPosts,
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
      background:
        linear-gradient(90deg, rgba(9, 17, 30, .56), rgba(9, 17, 30, .2) 70%),
        linear-gradient(180deg, rgba(9, 17, 30, .08), rgba(9, 17, 30, .38));
    }

    .hero-content {
      position: relative;
      z-index: 1;
      max-width: 760px;
      padding: 2.5rem 3rem;
      border: 1px solid rgba(255, 255, 255, .24);
      border-radius: 24px;
      background: rgba(18, 30, 48, .2);
      backdrop-filter: blur(5px);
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
      color: #fff;
      display: block;
      margin: 0 auto 1.8rem;
      font-size: clamp(2.5rem, 6vw, 4rem);
      line-height: 1.15;
      text-shadow: 0 2px 24px rgba(0, 0, 0, .25);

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
      border-color: $accentColor;
      background: $accentColor;
    }

    .hero-action-secondary {
      background: rgba(255, 255, 255, .12);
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
