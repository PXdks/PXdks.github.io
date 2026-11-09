<template>
  <div class="personal-info-wrapper">
    <div
      v-if="$themeConfig.authorAvatar"
      class="avatar-stage"
      :class="{ 'is-boosting': boosting }"
    >
      <span class="avatar-sparkle" aria-hidden="true">✦</span>
      <img
        class="personal-img"
        :src="$withBase($themeConfig.authorAvatar)"
        :alt="`${$themeConfig.author || '博主'}的头像`"
      />
      <span v-if="boosting" :key="burstKey" class="avatar-burst" aria-hidden="true">
        <i></i><i></i>
      </span>
      <button
        type="button"
        class="avatar-status"
        title="点一下，补点灵感"
        aria-live="polite"
        @click="boostInspiration"
      >
        <i aria-hidden="true"></i>
        <span :key="statusText" class="avatar-status-text">{{ statusText }}</span>
      </button>
    </div>
    <h3 class="name" v-if="$themeConfig.author">
      {{ $themeConfig.author }}
    </h3>
    <div class="num">
      <div>
        <h3>{{ $recoPosts.length }}</h3>
        <h6>{{ $recoLocales.article }}</h6>
      </div>
      <div>
        <h3>{{ $tags.list.length }}</h3>
        <h6>{{ $recoLocales.tag }}</h6>
      </div>
    </div>
    <ul class="social-links">
      <li class="social-item" v-for="(item, index) in socialLinks" :key="index">
        <reco-icon
          :icon="item.icon"
          :link="item.link"
          :style="{ color: item.color }"
        />
      </li>
    </ul>
    <hr />
  </div>
</template>

<script>
import { defineComponent, computed, ref, onBeforeUnmount } from "vue-demi";
import { RecoIcon } from "@vuepress-reco/core/lib/components";
import { getOneColor } from "@theme/helpers/other";
import { useInstance } from "@theme/helpers/composable";

const DEFAULT_STATUS = "灵感补给中";
const BOOST_LINES = [
  "灵感 +1",
  "星光已到账",
  "正在续杯",
  "码字模式",
  "今日宜动笔",
  "发呆也是补给",
];

export default defineComponent({
  components: { RecoIcon },
  setup(props, ctx) {
    const instance = useInstance();
    const socialLinks = computed(() =>
      (
        (instance.$themeConfig.blogConfig &&
          instance.$themeConfig.blogConfig.socialLinks) ||
        []
      ).map((item) => {
        if (!item.color) item.color = getOneColor();
        return item;
      })
    );

    // 「灵感补给中」的小仪式：点击换一句短状态并放一圈光波，片刻后自动复原。
    // 纯视觉反馈，不读写任何业务数据，也不影响原有筛选/跳转逻辑。
    const statusText = ref(DEFAULT_STATUS);
    const boosting = ref(false);
    const burstKey = ref(0);
    let resetTimer = null;
    let lastLine = -1;

    const boostInspiration = () => {
      let next = Math.floor(Math.random() * BOOST_LINES.length);
      if (next === lastLine) next = (next + 1) % BOOST_LINES.length;
      lastLine = next;
      statusText.value = BOOST_LINES[next];
      boosting.value = true;
      burstKey.value += 1; // 连点时重建光波节点，让动画重新播放
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        boosting.value = false;
        statusText.value = DEFAULT_STATUS;
        resetTimer = null;
      }, 2400);
    };

    onBeforeUnmount(() => {
      if (resetTimer) clearTimeout(resetTimer);
    });

    return { socialLinks, statusText, boosting, burstKey, boostInspiration };
  },
});
</script>

<style lang="stylus" scoped>
.personal-info-wrapper {
  .personal-img {
    display: block;
    margin: 2rem auto 1rem;
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
  }

  .name {
    font-size: 1rem;
    text-align: center;
    font-size: 18px;
    color: #c21f30;
  }

  .num {
    display: flex;
    margin: 0 auto 1rem;
    width: 80%;

    > div {
      text-align: center;
      flex: 0 0 50%;

      &:first-child {
        border-right: 1px solid #333;
      }

      h3 {
        line-height: auto;
        margin: 0 0 0.6rem;
        font-size: 18px;
        color: var(--text-color);
      }

      h6 {
        line-height: auto;
        color: #813c85;
        margin: 0;
      }
    }
  }

  .social-links {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    padding: 10px;

    .social-item {
      width: 39px;
      height: 36px;
      line-height: 36px;
      text-align: center;
      list-style: none;
      transition: transform 0.3s;

      &:hover {
        transform: scale(1.08);
      }

      i {
        cursor: pointer;
        font-size: 22px;
      }
    }
  }
}
</style>
