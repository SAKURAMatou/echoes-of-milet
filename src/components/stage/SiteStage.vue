<template>
  <!-- 桌面端通用背景：墙面渐变 + 右侧淡化的人物照片 + 当前曲目的竖排海报。纯装饰，手机端整体不渲染 -->
  <div
    class="site-stage pointer-events-none fixed inset-0 max-md:hidden"
    :class="{ 'is-wide': wide }"
    aria-hidden="true"
  >
    <div class="site-stage__tint"></div>
    <div class="site-stage__figure"></div>
    <div class="site-stage__wash"></div>
    <p
      v-if="track"
      ref="posterRef"
      class="site-stage__poster"
      :class="{ 'is-yielding': posterYielding }"
      :style="{ '--track': `var(--color-echo-track-${track.item.color})` }"
    >
      <span class="site-stage__poster-no">TRACK {{ track.number }}</span>
      <span class="site-stage__poster-title">{{ track.item.label }}</span>
      <span class="site-stage__poster-sub">{{ track.item.sub }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { getMenuTracks, isMenuItemActive } from '@/composables/SideMenueData'
import type { StageAvoidRect } from './types'

const props = defineProps<{
  /** 宽页面（Discography 等）内容更宽，人物只在超宽屏显示 */
  wide?: boolean
  /** 公告栏当前占据的区域：海报与它重叠时自动隐去，避免两段文字叠在一起 */
  avoidRect?: StageAvoidRect | null
}>()

const route = useRoute()
const posterRef = ref<HTMLElement | null>(null)
const posterYielding = ref(false)

/** 海报内容只取决于路由与语言，SSR 与客户端输出一致 */
const track = computed(() =>
  getMenuTracks(String(route.params.lang || 'zh')).find((entry) =>
    isMenuItemActive(entry.item, route.name),
  ),
)

const YIELD_MARGIN_PX = 12

function updatePosterYield() {
  const poster = posterRef.value
  const avoid = props.avoidRect
  if (!poster || !avoid) {
    posterYielding.value = false
    return
  }
  const rect = poster.getBoundingClientRect()
  // 海报在当前屏宽被 CSS 隐藏时尺寸为 0，不需要避让
  if (rect.width === 0 || rect.height === 0) {
    posterYielding.value = false
    return
  }
  posterYielding.value =
    rect.left < avoid.right + YIELD_MARGIN_PX &&
    rect.right > avoid.left - YIELD_MARGIN_PX &&
    rect.top < avoid.bottom + YIELD_MARGIN_PX &&
    rect.bottom > avoid.top - YIELD_MARGIN_PX
}

let resizeFrame = 0
function onResize() {
  cancelAnimationFrame(resizeFrame)
  resizeFrame = requestAnimationFrame(updatePosterYield)
}

watch(
  () => [props.avoidRect, track.value?.item.key],
  () => nextTick(updatePosterYield),
)

onMounted(() => {
  updatePosterYield()
  window.addEventListener('resize', onResize, { passive: true })
})

onBeforeUnmount(() => {
  cancelAnimationFrame(resizeFrame)
  window.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.site-stage {
  background: linear-gradient(
    90deg,
    var(--color-echo-stage-wall-from) 0%,
    var(--color-echo-stage-wall-mid) 50%,
    var(--color-echo-stage-wall-to) 100%
  );
}

/* 人物照片：贴右边缘、按视口高度缩放；靠内容一侧和底部渐隐到墙面。
   背景图只写在 ≥1280px 的媒体查询里，窄屏不会下载。 */
.site-stage__figure {
  display: none;
  position: absolute;
  top: 0;
  bottom: 0;
  right: var(--stage-figure-shift, 0px);
  aspect-ratio: var(--echo-stage-image-ratio);
  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;
  opacity: var(--echo-stage-figure-opacity);
  -webkit-mask-image:
    linear-gradient(to right, transparent 0%, #000 40%),
    linear-gradient(to top, transparent 0%, #000 25%);
  -webkit-mask-composite: source-in;
  mask-image:
    linear-gradient(to right, transparent 0%, #000 40%),
    linear-gradient(to top, transparent 0%, #000 25%);
  mask-composite: intersect;
}

/* 页面可以临时给墙面加一层颜色，放在人物照片下面：时间线按阶段设置 --echo-stage-tint，离开时清除 */
.site-stage__tint {
  position: absolute;
  inset: 0;
  background-color: var(--echo-stage-tint, transparent);
  transition: background-color 700ms ease;
}

.site-stage__wash {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.15) 70%);
}

/* 1280–1679：右侧留白有限，人物整体右移，保证脸露在内容区右边 */
@media (min-width: 1280px) {
  .site-stage__figure {
    display: block;
    --stage-figure-shift: -250px;
    background-image: var(--echo-stage-image);
  }
}

@media (min-width: 1280px) and (min-height: 1100px),
  (min-width: 1280px) and (min-resolution: 1.5dppx) {
  .site-stage__figure {
    background-image: var(--echo-stage-image-hd);
  }
}

@media (min-width: 1680px) {
  .site-stage__figure {
    --stage-figure-shift: 0px;
  }
}

/* 宽页面的内容几乎占满右侧，人物只在超宽屏露出 */
.site-stage.is-wide .site-stage__figure {
  display: none;
}

@media (min-width: 2200px) {
  .site-stage.is-wide .site-stage__figure {
    display: block;
  }
}

/* ---------- 海报边栏：当前曲目的竖排标题，放在人物右侧的墙面上、Jean 的上方 ---------- */
.site-stage__poster {
  display: none;
  position: absolute;
  right: 1.5rem;
  /* Jean 默认位置：距底 88px、尺寸 160px（src/config/pet.ts），再留 24px */
  bottom: 272px;
  margin: 0;
  writing-mode: vertical-rl;
  line-height: 1;
  transition: opacity 0.35s ease;
}

.site-stage__poster.is-yielding {
  opacity: 0;
}

.site-stage__poster > span {
  display: block;
}

.site-stage__poster-no {
  margin-left: 0.9rem;
  font-family: var(--font-accent);
  font-size: 0.62rem;
  font-weight: 500;
  letter-spacing: 0.35em;
  color: var(--color-echo-gold-deep);
}

.site-stage__poster-title {
  margin-left: 0.7rem;
  font-family: var(--font-display);
  font-size: 2.6rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: color-mix(in srgb, var(--color-echo-navy) 76%, transparent);
}

.site-stage__poster-sub {
  font-family: var(--font-display);
  font-size: 0.95rem;
  letter-spacing: 0.38em;
  color: color-mix(in srgb, var(--track) 50%, var(--color-echo-navy));
}

@media (min-width: 1680px) and (min-height: 760px) {
  .site-stage__poster {
    display: block;
  }
}

.site-stage.is-wide .site-stage__poster {
  display: none;
}

@media (min-width: 1920px) and (min-height: 760px) {
  .site-stage.is-wide .site-stage__poster {
    display: block;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-stage__tint,
  .site-stage__poster {
    transition: none;
  }
}
</style>
