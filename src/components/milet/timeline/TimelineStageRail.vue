<template>
  <!-- 全程缩略线：左边是出道，右边是现在。往下滚动是往回走，亮起的部分从右向左延伸 -->
  <nav
    class="stage-rail sticky top-0 z-30 border-b border-white/70 bg-white/95 px-4 backdrop-blur-md max-md:top-16 sm:px-6 md:px-8"
    :aria-label="lang === 'jp' ? '時期を選ぶ' : '选择阶段'"
  >
    <p
      class="flex items-baseline justify-between gap-3 pt-2 text-xs"
      :class="{ 'md:hidden': !crowded }"
      aria-hidden="true"
    >
      <span class="truncate font-display text-base font-semibold text-echo-ink">{{
        stages[activePosition]?.title[lang]
      }}</span>
      <span class="shrink-0 font-accent font-semibold tabular-nums text-echo-muted">{{
        stages[activePosition]?.start.slice(0, 7).replace('-', '.')
      }}</span>
    </p>
    <ol class="flex gap-1">
      <li
        v-for="(stage, index) in stages"
        :key="stage.id"
        class="min-w-0"
        :class="{ 'md:min-w-[5.6rem]': !crowded }"
        :style="{ flex: `${weights[index].toFixed(2)} 1 0` }"
      >
        <button
          type="button"
          class="stage-rail__button group flex w-full cursor-pointer flex-col justify-center gap-1.5 rounded-sm py-2 text-left max-md:h-9"
          :class="{ 'is-lit': index >= activePosition }"
          :style="{ '--stage-swatch': stageSwatch(stage.theme) }"
          :aria-current="index === activePosition ? 'step' : undefined"
          :aria-label="`${stage.title[lang]}（${stage.start.slice(0, 7).replace('-', '.')}）`"
          @click="$emit('select', stage.id)"
        >
          <span class="stage-rail__bar" aria-hidden="true"></span>
          <span
            v-if="!crowded"
            class="hidden truncate text-[0.7rem] font-semibold leading-4 md:block"
            :class="index === activePosition ? 'text-echo-ink' : 'text-echo-muted'"
            aria-hidden="true"
          >
            {{ stage.title[lang] }}
          </span>
        </button>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import {
  stageSwatch,
  stageWeights,
  type TimelineStage,
} from '@/composables/timeline/timelineStages'

/** 内容区最窄约 750px，每段名称至少 90px */
const MAX_NAMED_STAGES = 8

const props = defineProps<{
  /** 从旧到新 */
  stages: TimelineStage[]
  activeId: string
  lang: SupportedLang
  today: string
}>()

defineEmits<{ select: [id: string] }>()

/** 阶段多到放不下名称时，宽屏也用窄屏的排法：上面一行写当前阶段，下面只有色段 */
const crowded = computed(() => props.stages.length > MAX_NAMED_STAGES)

const weights = computed(() => stageWeights(props.stages, props.today))
const activePosition = computed(() =>
  Math.max(
    0,
    props.stages.findIndex((stage) => stage.id === props.activeId),
  ),
)
</script>

<style scoped>
.stage-rail__bar {
  height: 4px;
  border-radius: 9999px;
  background: var(--stage-swatch);
  opacity: 0.22;
  transition:
    opacity var(--echo-duration-hero) ease,
    height var(--echo-duration-micro) ease;
}

.stage-rail__button.is-lit .stage-rail__bar {
  opacity: 1;
}

.stage-rail__button:hover .stage-rail__bar,
.stage-rail__button[aria-current] .stage-rail__bar {
  height: 6px;
}
</style>
