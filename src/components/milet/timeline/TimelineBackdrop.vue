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
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import {
  DEFAULT_STAGE_THEME,
  stageBackground,
  type TimelineStage,
} from '@/composables/timeline/timelineStages'

const props = defineProps<{
  stages: TimelineStage[]
  /** 为空时（读取中、读取失败）使用默认底色 */
  activeId: string
}>()

const layers = computed(() => [
  { id: '', theme: DEFAULT_STAGE_THEME },
  ...props.stages.map(({ id, theme }) => ({ id, theme })),
])
const theme = computed(
  () => layers.value.find((layer) => layer.id === props.activeId)?.theme ?? DEFAULT_STAGE_THEME,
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

@media (prefers-reduced-motion: reduce) {
  .timeline-backdrop,
  .timeline-backdrop__layer {
    transition: none;
  }
}
</style>
