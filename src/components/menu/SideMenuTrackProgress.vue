<template>
  <!-- 当前曲目的“播放进度” = 当前页面的滚动进度；单独成组件，滚动时只重渲染这一小块 -->
  <div v-if="visible" class="track-progress" aria-hidden="true">
    <span class="track-progress__rail">
      <span class="track-progress__value" :style="{ transform: `scaleX(${progress})` }"></span>
    </span>
    <span class="track-progress__label">NOW PLAYING · {{ Math.round(progress * 100) }}%</span>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { usePageScroll } from '@/composables/page-scroll'

const pageScroll = usePageScroll()
// SSR 与首次注水时固定输出 0，挂载后再跟随滚动，避免 hydration 不一致
const mounted = ref(false)

const visible = computed(
  () => !mounted.value || pageScroll.state.max > pageScroll.state.viewportHeight * 0.5,
)
const progress = computed(() =>
  mounted.value ? Math.min(1, Math.max(0, pageScroll.state.progress)) : 0,
)

onMounted(() => {
  mounted.value = true
})
</script>

<style scoped>
.track-progress {
  margin: 0.15rem 0.5rem 0 2.35rem;
}

.track-progress__rail {
  position: relative;
  display: block;
  height: 2px;
  overflow: hidden;
  border-radius: 9999px;
  background: color-mix(in srgb, var(--track, var(--color-echo-teal)) 16%, transparent);
}

.track-progress__value {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--track, var(--color-echo-teal));
  transform-origin: left center;
}

.track-progress__label {
  display: block;
  margin-top: 0.3rem;
  font-family: var(--font-accent);
  font-size: 0.56rem;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-align: right;
  color: var(--color-echo-muted);
  font-variant-numeric: tabular-nums;
}
</style>
