<template>
  <!-- 曲目单式章节导航：当前章节带均衡器、藤紫下划线和金色编号；底部一条“一天的进度条”，太阳点走到当前时段，第四章变成星星 -->
  <nav class="chapter-nav" :class="{ 'is-compact': compact }" :aria-label="navLabel">
    <ol class="chapter-nav-list">
      <li v-for="(chapter, index) in chapters" :key="chapter.id">
        <button
          type="button"
          class="chapter-nav-item"
          :class="{ 'is-active': index === activeChapter }"
          :aria-current="index === activeChapter ? 'step' : undefined"
          :aria-label="`${index + 1}. ${chapter.title}`"
          @click="handleSelect(index, $event)"
        >
          <span v-if="index === activeChapter" class="anniv-eq" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="chapter-nav-no">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="chapter-nav-name">{{ chapter.eyebrow }}</span>
        </button>
      </li>
    </ol>
    <div class="chapter-nav-day" aria-hidden="true">
      <i v-for="phase in phases" :key="phase" :class="`is-${phase}`"></i>
      <span class="chapter-nav-sun" :class="{ 'is-star': activeChapter >= chapters.length - 1 }" :style="sunStyle"></span>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { AnniversaryChapter, AnniversaryLang } from '@/composables/miletAnniversary'
import { anniversaryPhases } from './anniversaryDisplay'

const props = defineProps<{
  chapters: AnniversaryChapter[]
  activeChapter: number
  compact?: boolean
  lang: AnniversaryLang
}>()

const emit = defineEmits<{
  (event: 'selectChapter', index: number, source: 'keyboard' | 'pointer'): void
}>()

const phases = anniversaryPhases
const navLabel = computed(() => (props.lang === 'ja' ? '記念ページの章' : '周年页面章节'))
const sunStyle = computed(() => {
  const count = Math.max(1, props.chapters.length)
  return { left: `${((props.activeChapter + 0.5) / count) * 100}%` }
})

function handleSelect(index: number, event: MouseEvent) {
  emit('selectChapter', index, event.detail === 0 ? 'keyboard' : 'pointer')
}
</script>

<style scoped>
.chapter-nav {
  position: absolute;
  top: 0.9rem;
  left: 50%;
  z-index: 30;
  max-width: calc(100% - 34rem);
  border-radius: 14px;
  background: var(--anniv-nav-surface);
  padding: 0.15rem 0.5rem 0.55rem;
  backdrop-filter: var(--anniv-nav-blur);
  transform: translateX(-50%);
}

.chapter-nav-list {
  display: flex;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chapter-nav-list li { min-width: 0; }

.chapter-nav-item {
  display: flex;
  max-width: 100%;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.5rem;
  border: 0;
  border-bottom: 1px solid var(--anniv-nav-rule);
  background: transparent;
  padding: 0.5rem 0.85rem 0.55rem;
  color: var(--anniv-nav-ink);
  font-size: 0.8125rem;
  white-space: nowrap;
}

.chapter-nav-no {
  color: var(--anniv-nav-no);
  font: 600 0.625rem/1 var(--font-accent);
  letter-spacing: 0.16em;
}

.chapter-nav-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.chapter-nav-item:hover { color: var(--anniv-nav-ink-active); }

.chapter-nav-item.is-active {
  padding-bottom: calc(0.55rem - 1px);
  border-bottom: 2px solid var(--anniv-nav-underline);
  color: var(--anniv-nav-ink-active);
  font-weight: 700;
}

.chapter-nav-item.is-active .chapter-nav-no { color: var(--anniv-nav-no-active); }

.chapter-nav-item:focus-visible {
  border-radius: 8px;
  outline: 3px solid color-mix(in srgb, var(--anniv-nav-underline) 70%, transparent);
  outline-offset: 2px;
}

/* 一天的进度条：清晨 → 午后 → 黄昏 → 夜晚 */
.chapter-nav-day {
  position: relative;
  display: flex;
  height: 3px;
  margin: 0.55rem 0.85rem 0;
  overflow: visible;
  border-radius: 999px;
}

.chapter-nav-day i { flex: 1 1 0; height: 100%; opacity: 0.85; }
.chapter-nav-day i:first-child { border-radius: 999px 0 0 999px; }
.chapter-nav-day i:last-child { border-radius: 0 999px 999px 0; }
.chapter-nav-day .is-dawn { background: linear-gradient(90deg, var(--color-echo-dawn-light), var(--color-echo-dawn-horizon)); }
.chapter-nav-day .is-day { background: linear-gradient(90deg, var(--color-echo-day-sky-top), var(--color-echo-sky)); }
.chapter-nav-day .is-dusk { background: linear-gradient(90deg, var(--color-echo-dusk-horizon), var(--color-echo-dusk-sky-top)); }
.chapter-nav-day .is-night { background: linear-gradient(90deg, var(--color-echo-night-glow), var(--color-echo-night-sky-top)); }

.chapter-nav-sun {
  position: absolute;
  top: 50%;
  width: 11px;
  height: 11px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--color-echo-spark-gold);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-echo-spark-gold) 30%, transparent), 0 0 10px color-mix(in srgb, var(--color-echo-spark-gold) 80%, transparent);
  transform: translate(-50%, -50%);
  transition: left var(--anniversary-track-duration, 650ms) var(--anniversary-ease-out, ease-out);
}

.chapter-nav-sun.is-star {
  width: 13px;
  height: 13px;
  border: 0;
  border-radius: 0;
  background: color-mix(in srgb, var(--color-echo-spark-finale) 70%, white);
  box-shadow: none;
  clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
  filter: drop-shadow(0 0 4px var(--color-echo-spark-gold));
}

/* 纵向布局：吸顶条；窄屏只给当前章节显示名字 */
.chapter-nav.is-compact {
  position: sticky;
  top: 0;
  left: auto;
  z-index: 40;
  max-width: none;
  width: 100%;
  border-radius: 0;
  border-bottom: 1px solid var(--anniv-nav-rule);
  background: var(--anniv-nav-bar);
  padding: max(0.3rem, env(safe-area-inset-top)) 0.75rem 0.4rem;
  backdrop-filter: blur(10px);
  transform: none;
}

.chapter-nav.is-compact .chapter-nav-list { gap: 0.15rem; }
.chapter-nav.is-compact .chapter-nav-item { padding-inline: 0.55rem; }
.chapter-nav.is-compact .chapter-nav-day { margin: 0.35rem 0.55rem 0; height: 2px; }

@media (max-width: 640px) {
  .chapter-nav.is-compact .chapter-nav-item:not(.is-active) .chapter-nav-name { display: none; }
  .chapter-nav.is-compact .chapter-nav-item:not(.is-active) .chapter-nav-no { font-size: 0.69rem; }
}

@media (max-width: 1180px) {
  .chapter-nav:not(.is-compact) .chapter-nav-item:not(.is-active) .chapter-nav-name { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .chapter-nav-sun { transition: none; }
}
</style>
