<template>
  <!-- 路标：没有时间线记录的作品和演出，比记录卡片轻一级 -->
  <ol class="space-y-3 py-1 [text-shadow:0_0_3px_var(--tl-halo),0_0_10px_var(--tl-halo)]">
    <li
      v-for="milestone in milestones"
      :key="`${milestone.date}-${milestone.title.zh}`"
      class="relative pl-12 text-sm leading-6 md:grid md:grid-cols-2 md:gap-x-16 md:pl-0"
    >
      <i
        class="absolute left-6 top-2 z-10 h-2 w-2 -translate-x-1/2 rounded-full border-2 border-[var(--tl-axis)] bg-[var(--tl-bg)] transition-colors duration-700 md:left-1/2"
        :class="{ 'h-3! w-3! top-1.5!': milestone.kind === 'album' }"
        aria-hidden="true"
      ></i>
      <time
        :datetime="milestone.date"
        class="font-accent text-xs font-semibold tabular-nums tracking-[0.04em] text-[var(--tl-date)] transition-colors duration-700 md:text-right md:text-sm md:leading-6"
      >
        {{ milestone.date }}
      </time>
      <p class="text-[var(--tl-title)] transition-colors duration-700">
        <RouterLink
          v-if="milestone.slug"
          class="font-semibold underline decoration-current/30 underline-offset-4 hover:decoration-current"
          :to="{
            name: 'miletLiveDetail',
            params: { lang: lang === 'jp' ? 'ja' : 'zh', slug: milestone.slug },
          }"
        >
          {{ milestone.title[lang] }}
        </RouterLink>
        <span v-else class="font-semibold">{{ milestone.title[lang] }}</span>
        <span class="ml-2 text-xs text-[var(--tl-date)] transition-colors duration-700">{{
          kindLabels[lang][milestone.kind]
        }}</span>
      </p>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'

import type { TimelineMilestone } from '@/composables/timeline/timelineStages'

defineProps<{
  milestones: TimelineMilestone[]
  lang: SupportedLang
}>()

const kindLabels: Record<SupportedLang, Record<TimelineMilestone['kind'], string>> = {
  zh: { album: '专辑', single: '单曲 / EP', video: '演出影像', live: '演出' },
  jp: { album: 'アルバム', single: 'シングル / EP', video: 'ライブ映像', live: 'ライブ' },
}
</script>
