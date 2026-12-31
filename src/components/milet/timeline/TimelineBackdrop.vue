<template>
  <!-- 随阶段变化的底色：外层与内容等高，里面一屏高的画面固定在视口里，各阶段叠在一起交叉淡入 -->
  <div class="pointer-events-none absolute inset-0" aria-hidden="true">
    <div class="timeline-backdrop sticky top-0 h-dvh" :style="{ backgroundColor: theme.bg[1] }">
      <div
        v-for="layer in layers"
        :key="layer.id"
        class="timeline-backdrop__layer"
        :class="{ 'is-active': layer.id === activeId }"
        :style="{ background: stageBackground(layer.theme) }"
      ></div>
      <!-- 场景只在浏览器里画，画好之前显示上面的渐变 -->
      <div ref="sceneEl" class="timeline-scene"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { DEFAULT_TIMELINE_SCENE } from '@/config/timelineScenes'
import {
  DEFAULT_STAGE_THEME,
  stageBackground,
  type TimelineStage,
} from '@/composables/timeline/timelineStages'
import { useTimelineScene } from '@/composables/timeline/useTimelineScene'

const props = defineProps<{
  stages: TimelineStage[]
  /** 为空时（读取中、读取失败）使用默认背景 */
  activeId: string
  /** 正在读取第一页。这时只显示底色，免得默认背景刚出现就换掉 */
  loading: boolean
}>()

const layers = computed(() => [
  { id: '', theme: DEFAULT_STAGE_THEME, scene: DEFAULT_TIMELINE_SCENE },
  ...props.stages.map(({ id, theme, scene }) => ({ id, theme, scene })),
])
const active = computed(
  () => layers.value.find((layer) => layer.id === props.activeId) ?? layers.value[0],
)
const theme = computed(() => active.value.theme)
const scene = computed(() => (props.loading ? null : active.value.scene))

const sceneEl = ref<HTMLElement | null>(null)
const { show, repaint } = useTimelineScene(sceneEl, () => ({
  key: active.value.id,
  scene: scene.value,
  theme: active.value.theme,
}))
watch(
  () => [active.value.id, scene.value, active.value.theme] as const,
  ([id], [previousId]) => (id === previousId ? repaint() : show()),
)
</script>

<style scoped>
/* 新旧两层同时淡入淡出，中途会透出下面的颜色，所以底板也一起过渡 */
.timeline-backdrop {
  overflow: hidden;
  transition: background-color 700ms var(--echo-ease-standard);
}

.timeline-backdrop__layer {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 700ms var(--echo-ease-standard);
}

.timeline-backdrop__layer.is-active {
  opacity: 1;
}

/* 手机地址栏收起时视口会变高，场景按最高的情况画，避免滚动中反复重画 */
.timeline-scene {
  position: absolute;
  inset: 0 0 auto;
  height: 100%;
  height: 100lvh;
}

.timeline-scene :deep(.timeline-scene__slot) {
  position: absolute;
  inset: 0;
  overflow: hidden;
  visibility: hidden;
  opacity: 0;
}

.timeline-scene :deep(.timeline-scene__slot.is-active) {
  z-index: 1;
  visibility: visible;
  opacity: 1;
  transition: opacity 700ms var(--echo-ease-standard);
}

/* 旧画面在新画面下面保持不动，淡入过程中不会透出底色 */
.timeline-scene :deep(.timeline-scene__slot.is-leaving) {
  z-index: 0;
}

.timeline-scene :deep(canvas) {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .timeline-backdrop,
  .timeline-scene :deep(.timeline-scene__slot),
  .timeline-backdrop__layer {
    transition: none;
  }
}
</style>
