<template>
  <section
    :id="`anniversary-chapter-${chapter.id}`"
    class="anniversary-slide anniversary-slide-year"
    :class="compact ? 'is-compact-layout' : 'is-stage-layout'"
    data-time="day"
    data-page-scroll-anchor="anniversary-chapter-year"
    :inert="active ? undefined : true"
    :aria-hidden="active ? undefined : 'true'"
  >
    <div class="mobile-slide-shell year-shell mx-auto grid w-full items-center gap-8 md:gap-x-12">
      <div class="anniversary-copy">
        <p class="anniv-eyebrow">{{ chapter.eyebrow }}</p>
        <AnniversaryChapterHeading :title="chapter.title" />
        <p class="anniversary-body anniv-body-text year-lead">
          {{
            lang === 'ja'
              ? '数えるためではなく、もう一度うれしかった瞬間に会うための year notes。'
              : '不是为了数清发生了多少事，而是再见一遍那些让人心动的时刻。'
          }}
        </p>
      </div>

      <div
        class="year-ticket anniversary-body"
        @pointerenter="$emit('interactionPause')"
        @pointerleave="$emit('interactionResume')"
        @focusin="$emit('interactionPause')"
        @focusout="handleFocusOut"
      >
        <template v-if="activeMoment">
          <div class="year-ticket-stack">
            <!-- 隐形占位：票根高度取最长的一条，自动轮播时版面不跳，舞台适配也按最长内容测量 -->
            <div
              v-for="moment in ticketSizers"
              :key="`sizer-${moment.id}`"
              class="year-ticket-inner year-ticket-sizer"
              aria-hidden="true"
            >
              <div class="year-ticket-stub">
                <span class="year-ticket-md">{{ moment.md }}</span>
                <span v-if="moment.year" class="year-ticket-year">{{ moment.year }}</span>
                <span class="year-ticket-tag">{{ moment.label }}</span>
              </div>
              <div class="year-ticket-body">
                <h3>{{ moment.title }}</h3>
                <p>{{ moment.body }}</p>
              </div>
            </div>
            <Transition name="moment-echo" mode="out-in">
              <article
                :key="`${activeMoment.id}-${momentEchoKey}`"
                class="year-ticket-inner"
                :class="{ 'manual-echo': manualEchoActive }"
                :data-tone="activeTone"
              >
                <div class="year-ticket-stub">
                  <span class="year-ticket-md">{{ activeDate ? `${activeDate.month}.${activeDate.day}` : activeMoment.date }}</span>
                  <span v-if="activeDate" class="year-ticket-year">{{ activeDate.year }}</span>
                  <span class="year-ticket-tag">{{ activeMoment.label }}</span>
                </div>
                <div class="year-ticket-body">
                  <h3>{{ activeMoment.title }}</h3>
                  <p>{{ activeMoment.body }}</p>
                </div>
              </article>
            </Transition>
          </div>
          <div class="year-ticket-foot">
            <span class="year-ticket-count">{{ counterText }}</span>
            <!-- 只有一条时不轮播，也就不需要进度条和暂停按钮 -->
            <span v-if="timeline.length > 1" class="year-ticket-progress" aria-hidden="true"><i :style="progressStyle"></i></span>
            <button
              v-if="timeline.length > 1"
              class="year-ticket-toggle"
              type="button"
              :aria-pressed="paused"
              :aria-label="paused ? pauseText.resumeLabel : pauseText.pauseLabel"
              @click="$emit('togglePause')"
            >
              <span aria-hidden="true">{{ paused ? '▶' : 'Ⅱ' }}</span>
              {{ paused ? pauseText.resume : pauseText.pause }}
            </button>
          </div>
        </template>
        <p v-else class="year-empty" role="status">
          {{ lang === 'ja' ? 'この年の記録は準備中です。' : '这一年的回忆仍在整理中。' }}
        </p>
      </div>

      <!-- 横向舞台：一年十二个月的时间轴，节点落在真实日期上 -->
      <div
        v-if="!compact && timeline.length"
        class="year-timeline anniversary-body"
        :aria-label="timelineLabel"
        role="group"
        @pointerenter="$emit('interactionPause')"
        @pointerleave="$emit('interactionResume')"
        @focusin="$emit('interactionPause')"
        @focusout="handleFocusOut"
      >
        <div class="year-timeline-axis" aria-hidden="true">
          <i class="year-timeline-fill" :style="{ width: `${activeOffset}%` }"></i>
        </div>
        <span
          v-for="mark in axis.months"
          :key="mark.key"
          class="year-timeline-month"
          :style="{ left: `${mark.offset}%` }"
          aria-hidden="true"
        >
          {{ mark.label }}
        </span>
        <span
          v-for="mark in axis.years"
          :key="mark.key"
          class="year-timeline-year"
          :style="{ left: `${mark.offset}%` }"
          aria-hidden="true"
        >
          {{ mark.label }}
        </span>
        <button
          v-for="(node, index) in axis.nodes"
          :key="node.id"
          type="button"
          class="year-timeline-node"
          :class="{ 'is-past': index < activeMomentIndex, 'is-active': index === activeMomentIndex, 'is-lane-1': node.lane === 1 }"
          :data-tone="node.tone"
          :style="{ left: `${node.offset}%` }"
          :aria-current="index === activeMomentIndex ? 'step' : undefined"
          :aria-label="`${node.date}: ${node.title}`"
          @click="$emit('selectMoment', index)"
        >
          <i aria-hidden="true"></i>
          <b aria-hidden="true">{{ node.label }}</b>
        </button>
      </div>

      <!-- 纵向布局：所有节点排成一列，日期 + 标题 -->
      <ol v-if="compact && timeline.length" class="year-list anniversary-body" :aria-label="timelineLabel">
        <li v-for="(moment, index) in timeline" :key="moment.id">
          <button
            type="button"
            class="year-list-item"
            :class="{ 'is-past': index < activeMomentIndex, 'is-active': index === activeMomentIndex }"
            :data-tone="toneOf(moment.label)"
            :aria-current="index === activeMomentIndex ? 'step' : undefined"
            @click="$emit('selectMoment', index)"
          >
            <b>{{ monthDay(moment.date) }}</b>
            <span>{{ moment.title }}</span>
          </button>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type {
  AnniversaryChapter,
  AnniversaryLang,
  AnniversaryTimelineMoment,
} from '@/composables/miletAnniversary'
import AnniversaryChapterHeading from './AnniversaryChapterHeading.vue'
import { dateParts, monthDay, momentTone } from './anniversaryDisplay'

const props = defineProps<{
  chapter: AnniversaryChapter
  timeline: AnniversaryTimelineMoment[]
  activeMoment: AnniversaryTimelineMoment | null
  activeMomentIndex: number
  progress: number
  paused: boolean
  lang: AnniversaryLang
  active: boolean
  compact: boolean
  momentEchoKey: number
  manualEchoActive: boolean
}>()

const emit = defineEmits<{
  (event: 'selectMoment', index: number): void
  (event: 'togglePause'): void
  (event: 'interactionPause'): void
  (event: 'interactionResume'): void
}>()

const monthLabels = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

const pauseText = computed(() =>
  props.lang === 'ja'
    ? { pause: '一時停止', resume: '再生', pauseLabel: '自動再生を一時停止', resumeLabel: '自動再生を再開' }
    : { pause: '暂停', resume: '继续', pauseLabel: '暂停自动播放', resumeLabel: '继续自动播放' },
)
const timelineLabel = computed(() => (props.lang === 'ja' ? 'この一年の出来事' : '这一年的节点'))
const activeDate = computed(() => (props.activeMoment ? dateParts(props.activeMoment.date) : null))
const activeTone = computed(() => (props.activeMoment ? momentTone(props.activeMoment.label) : 'sky'))
const ticketSizers = computed(() =>
  props.timeline.map((moment) => {
    const parts = dateParts(moment.date)
    return {
      id: moment.id,
      md: parts ? `${parts.month}.${parts.day}` : moment.date,
      year: parts?.year ?? '',
      label: moment.label,
      title: moment.title,
      body: moment.body,
    }
  }),
)
const counterText = computed(
  () => `${String(props.activeMomentIndex + 1).padStart(2, '0')} / ${String(props.timeline.length).padStart(2, '0')}`,
)
const progressStyle = computed(() => ({ width: `${Math.max(0, Math.min(100, props.progress))}%` }))

function toneOf(label: string) {
  return momentTone(label)
}

function utcDay(date: string) {
  const parts = dateParts(date)
  return parts ? Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) : null
}

// 时间轴从第一个节点所在月的 1 号开始，至少覆盖 12 个月；日期用 UTC 计算，与时区无关
const axis = computed(() => {
  const days = props.timeline.map((moment) => utcDay(moment.date))
  const known = days.filter((value): value is number => value != null)
  if (!known.length) {
    return {
      months: [],
      years: [],
      nodes: props.timeline.map((moment, index) => ({
        id: moment.id,
        date: moment.date,
        title: moment.title,
        label: monthDay(moment.date),
        tone: momentTone(moment.label),
        offset: props.timeline.length > 1 ? (index / (props.timeline.length - 1)) * 100 : 50,
        lane: 0,
      })),
    }
  }
  const first = new Date(Math.min(...known))
  const last = new Date(Math.max(...known))
  const startYear = first.getUTCFullYear()
  const startMonth = first.getUTCMonth()
  const span = Math.max(12, (last.getUTCFullYear() - startYear) * 12 + last.getUTCMonth() - startMonth + 1)
  const start = Date.UTC(startYear, startMonth, 1)
  const end = Date.UTC(startYear, startMonth + span, 1)
  const offsetOf = (value: number) => ((value - start) / (end - start)) * 100
  const months = Array.from({ length: span }, (_, step) => {
    const value = Date.UTC(startYear, startMonth + step, 1)
    const month = new Date(value).getUTCMonth()
    return { key: `m-${step}`, label: monthLabels[month], offset: offsetOf(value), month, year: new Date(value).getUTCFullYear() }
  })
  const years = months
    .filter((mark, step) => step === 0 || mark.month === 0)
    .map((mark) => ({ key: `y-${mark.year}`, label: String(mark.year), offset: mark.offset }))
  const nodes = props.timeline.map((moment, index) => {
    const value = days[index]
    return {
      id: moment.id,
      date: moment.date,
      title: moment.title,
      label: monthDay(moment.date),
      tone: momentTone(moment.label),
      offset: value == null ? 0 : offsetOf(value),
      lane: 0,
    }
  })
  return { months, years, nodes: spreadNodes(nodes) }
})

// 条数不定：日期挨得很近时，节点之间至少留 2.4%，日期标签放不下就换到上面一排
const nodeGap = 2.4
const labelGap = 6.5
function spreadNodes<T extends { offset: number; lane: number }>(nodes: T[]) {
  const order = nodes.map((_, index) => index).sort((a, b) => nodes[a].offset - nodes[b].offset)
  for (let step = 1; step < order.length; step += 1) {
    const previous = nodes[order[step - 1]]
    const current = nodes[order[step]]
    current.offset = Math.max(current.offset, previous.offset + nodeGap)
  }
  let limit = 100
  for (let step = order.length - 1; step >= 0; step -= 1) {
    const current = nodes[order[step]]
    current.offset = Math.min(current.offset, limit)
    limit = current.offset - nodeGap
  }
  const laneEnds = [-Infinity, -Infinity]
  for (const index of order) {
    const node = nodes[index]
    const lane = node.offset - laneEnds[0] >= labelGap ? 0 : node.offset - laneEnds[1] >= labelGap ? 1 : 0
    node.lane = lane
    laneEnds[lane] = node.offset
  }
  return nodes
}

const activeOffset = computed(() => axis.value.nodes[props.activeMomentIndex]?.offset ?? 0)

function handleFocusOut(event: FocusEvent) {
  const current = event.currentTarget as HTMLElement
  const next = event.relatedTarget
  if (!(next instanceof Node) || !current.contains(next)) emit('interactionResume')
}
</script>

<style scoped>
.year-shell { grid-template-columns: minmax(0, 1fr); }
.is-stage-layout .year-shell { grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr); row-gap: clamp(1.5rem, 4dvh, 2.6rem); }

.year-lead { margin-top: 1.25rem; max-width: 27rem; }

/* 标签色：休止 / 演出 / 回归与发布 / 其他 */
[data-tone='lavender'] { --tone-bg: color-mix(in srgb, var(--color-echo-track-lavender) 14%, transparent); --tone-ink: var(--color-echo-lavender-deep); --tone-node: color-mix(in srgb, var(--color-echo-track-lavender) 70%, white); }
[data-tone='rose'] { --tone-bg: color-mix(in srgb, var(--color-echo-spark-rose) 26%, transparent); --tone-ink: var(--color-echo-rose); --tone-node: color-mix(in srgb, var(--color-echo-track-rose) 75%, white); }
[data-tone='gold'] { --tone-bg: color-mix(in srgb, var(--color-echo-gold-soft) 42%, transparent); --tone-ink: color-mix(in srgb, var(--color-echo-gold-deep) 70%, var(--color-echo-navy)); --tone-node: var(--color-echo-gold); }
[data-tone='sky'] { --tone-bg: color-mix(in srgb, var(--color-echo-spark-sky) 30%, transparent); --tone-ink: var(--color-echo-blue-deep); --tone-node: color-mix(in srgb, var(--color-echo-track-sky) 65%, white); }

/* 纪念票根 */
.year-ticket {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--anniv-surface-border);
  border-radius: 18px;
  background: var(--anniv-surface);
  box-shadow: var(--anniv-surface-shadow);
  backdrop-filter: blur(10px);
}

.year-ticket-stack { display: grid; }
.year-ticket-stack > * { grid-area: 1 / 1; }
.year-ticket-sizer { visibility: hidden; pointer-events: none; }

.year-ticket-inner {
  display: grid;
  grid-template-columns: 8.25rem minmax(0, 1fr);
  min-height: 13.5rem;
}

.year-ticket-stub {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 1.4rem 0.65rem;
  border-right: 2px dashed color-mix(in srgb, var(--color-echo-track-lavender) 30%, transparent);
  background: linear-gradient(180deg, color-mix(in srgb, var(--color-echo-track-lavender) 12%, transparent), color-mix(in srgb, var(--color-echo-gold) 16%, transparent));
  text-align: center;
}

.year-ticket-md {
  color: var(--anniv-ink);
  font-family: var(--font-display);
  font-size: 2.6rem;
  font-weight: 600;
  font-variant-numeric: lining-nums;
  line-height: 1;
}

.year-ticket-year {
  color: var(--color-echo-lavender-deep);
  font: 600 0.69rem/1 var(--font-accent);
  letter-spacing: 0.26em;
}

.year-ticket-tag {
  max-width: 100%;
  margin-top: 0.5rem;
  padding: 0.32rem 0.7rem;
  border-radius: 999px;
  background: var(--tone-bg);
  color: var(--tone-ink);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.year-ticket-body { min-width: 0; padding: 1.5rem 1.75rem 4.6rem; }

.year-ticket-body h3 {
  margin: 0;
  color: var(--anniv-ink);
  font-family: var(--font-display);
  font-size: 1.875rem;
  font-weight: 600;
  font-variant-numeric: lining-nums;
  line-height: 1.25;
  letter-spacing: 0.03em;
  overflow-wrap: anywhere;
  text-wrap: balance;
}

.year-ticket-body p {
  margin: 0.75rem 0 0;
  color: var(--anniv-body);
  font-size: 0.97rem;
  line-height: 1.9;
  overflow-wrap: anywhere;
}

.year-ticket-foot {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 8.25rem;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0 1.75rem 1.05rem;
}

.year-ticket-count {
  color: var(--anniv-soft);
  font: 600 0.69rem/1 var(--font-accent);
  letter-spacing: 0.2em;
  white-space: nowrap;
}

.year-ticket-progress {
  flex: 1 1 auto;
  height: 2px;
  overflow: hidden;
  border-radius: 2px;
  background: color-mix(in srgb, var(--color-echo-navy) 10%, transparent);
}

.year-ticket-progress i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--color-echo-track-lavender), var(--color-echo-gold));
  transition: width 80ms linear;
}

.year-ticket-toggle {
  display: inline-flex;
  min-height: 2.75rem;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.4rem;
  border: 1px solid color-mix(in srgb, var(--color-echo-track-lavender) 35%, transparent);
  border-radius: 999px;
  background: transparent;
  padding: 0 0.95rem;
  color: var(--color-echo-lavender-deep);
  font-size: 0.78rem;
  font-weight: 700;
  transition: background 160ms ease, color 160ms ease;
}

.year-ticket-toggle span { font-size: 0.7rem; }
.year-ticket-toggle:hover { background: var(--color-echo-lavender-button); color: #fff; }

.year-ticket-toggle:focus-visible,
.year-timeline-node:focus-visible,
.year-list-item:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--color-echo-track-lavender) 55%, transparent);
  outline-offset: 3px;
}

.year-empty { display: grid; min-height: 12rem; place-items: center; padding: 1.5rem; color: var(--anniv-body); text-align: center; }

.year-ticket-inner.manual-echo::after {
  content: '';
  position: absolute;
  inset: 0.4rem;
  border: 1px solid color-mix(in srgb, var(--color-echo-gold) 55%, transparent);
  border-radius: 14px;
  pointer-events: none;
  animation: manual-moment-echo 460ms ease-out 1 both;
}

.moment-echo-enter-active,
.moment-echo-leave-active { transition: opacity 180ms ease, transform 180ms ease; }
.moment-echo-enter-from,
.moment-echo-leave-to { opacity: 0; transform: translateY(8px); }

/* 横向时间轴 */
.year-timeline {
  position: relative;
  grid-column: 1 / -1;
  height: 6.25rem;
}

.year-timeline-axis {
  position: absolute;
  inset: 2.875rem 0 auto;
  height: 2px;
  background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--color-echo-navy) 24%, transparent) 0 6px, transparent 6px 11px);
}

.year-timeline-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--color-echo-track-lavender), var(--color-echo-gold));
  transition: width var(--anniversary-track-duration, 650ms) var(--anniversary-ease-out, ease-out);
}

.year-timeline-month,
.year-timeline-year {
  position: absolute;
  font: 600 0.625rem/1 var(--font-accent);
  transform: translateX(-50%);
  pointer-events: none;
}

.year-timeline-month { top: 3.875rem; letter-spacing: 0.18em; color: var(--anniv-soft); }

.year-timeline-month::before {
  content: '';
  position: absolute;
  left: 50%;
  top: -0.95rem;
  width: 1px;
  height: 7px;
  background: color-mix(in srgb, var(--color-echo-navy) 25%, transparent);
}

.year-timeline-year { top: 5rem; letter-spacing: 0.22em; color: var(--color-echo-gold-deep); }

.year-timeline-node {
  position: absolute;
  top: 2.94rem;
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  place-items: center;
  border: 0;
  background: transparent;
  padding: 0;
  transform: translate(-50%, -50%);
}

.year-timeline-node i {
  display: block;
  width: 12px;
  height: 12px;
  border: 2px solid var(--tone-node);
  border-radius: 50%;
  background: #fff;
  transition: transform 180ms ease;
}

.year-timeline-node.is-past i { background: var(--tone-node); }
.year-timeline-node:hover i { transform: scale(1.25); }

.year-timeline-node.is-active i {
  width: 20px;
  height: 20px;
  border: 3px solid #fff;
  background: var(--color-echo-gold-soft);
  box-shadow: 0 0 0 6px color-mix(in srgb, var(--color-echo-gold-soft) 35%, transparent), 0 0 18px color-mix(in srgb, var(--color-echo-gold) 85%, transparent);
}

.year-timeline-node b {
  position: absolute;
  left: 50%;
  bottom: 2.1rem;
  color: var(--color-echo-lavender-deep);
  font: 600 0.69rem/1 var(--font-accent);
  letter-spacing: 0.08em;
  white-space: nowrap;
  transform: translateX(-50%);
}

.year-timeline-node.is-active b { bottom: 2.4rem; color: var(--anniv-ink); font-size: 0.78rem; }
.year-timeline-node.is-lane-1 b { bottom: 3.15rem; }
.year-timeline-node.is-lane-1.is-active b { bottom: 3.4rem; }

/* 纵向时间轴 */
.year-list {
  position: relative;
  margin: 0;
  padding: 0 0 0 1.4rem;
  list-style: none;
}

.year-list::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 0.9rem;
  bottom: 0.9rem;
  width: 2px;
  background: repeating-linear-gradient(180deg, color-mix(in srgb, var(--color-echo-navy) 22%, transparent) 0 6px, transparent 6px 11px);
}

.year-list-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  align-items: baseline;
  gap: 0.75rem;
  border: 0;
  background: transparent;
  padding: 0.6rem 0;
  color: var(--anniv-body);
  font-size: 0.875rem;
  text-align: left;
}

.year-list-item::before {
  content: '';
  position: absolute;
  left: -1.3rem;
  top: 0.95rem;
  width: 10px;
  height: 10px;
  border: 2px solid var(--tone-node);
  border-radius: 50%;
  background: #fff;
}

.year-list-item.is-past::before { background: var(--tone-node); }

.year-list-item.is-active::before {
  left: -1.5rem;
  top: 0.75rem;
  width: 16px;
  height: 16px;
  border: 3px solid #fff;
  background: var(--color-echo-gold-soft);
  box-shadow: 0 0 0 5px color-mix(in srgb, var(--color-echo-gold-soft) 35%, transparent);
}

.year-list-item b {
  min-width: 2.6rem;
  color: var(--color-echo-lavender-deep);
  font: 600 0.69rem/1 var(--font-accent);
  letter-spacing: 0.08em;
}

.year-list-item.is-active { color: var(--anniv-ink); font-weight: 700; }

@keyframes manual-moment-echo {
  from { opacity: 0.8; transform: scale(0.97); }
  to { opacity: 0; transform: scale(1.02); }
}

@media (max-width: 767px), (max-height: 640px) {
  .year-ticket-inner { grid-template-columns: 5.75rem minmax(0, 1fr); min-height: 0; }
  .year-ticket-md { font-size: 1.875rem; }
  .year-ticket-tag { font-size: 0.69rem; padding-inline: 0.5rem; }
  .year-ticket-body { padding: 1.1rem 1rem 4.3rem; }
  .year-ticket-body h3 { font-size: 1.375rem; }
  .year-ticket-body p { font-size: 0.9rem; line-height: 1.8; }
  .year-ticket-foot { left: 5.75rem; gap: 0.6rem; padding: 0 1rem 0.8rem; }
}

/* 横向舞台、屏幕偏矮：票根排得更紧，最长的一条也能留在一屏里 */
@media (max-height: 860px) {
  .is-stage-layout .year-ticket-inner { grid-template-columns: 7rem minmax(0, 1fr); min-height: 12rem; }
  .is-stage-layout .year-ticket-md { font-size: 2.2rem; }
  .is-stage-layout .year-ticket-body { padding: 1.25rem 1.5rem 4.3rem; }
  .is-stage-layout .year-ticket-body h3 { font-size: 1.6rem; }
  .is-stage-layout .year-ticket-body p { margin-top: 0.6rem; font-size: 0.94rem; line-height: 1.78; }
  .is-stage-layout .year-ticket-foot { left: 7rem; padding: 0 1.5rem 0.95rem; }
}

/* 窄屏：票根横放在上方，正文拿到整行宽度 */
@media (max-width: 520px) {
  .year-ticket-inner { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; }
  .year-ticket-stub {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: flex-start;
    gap: 0.4rem 0.7rem;
    padding: 0.9rem 1rem 0.8rem;
    border-right: 0;
    border-bottom: 2px dashed color-mix(in srgb, var(--color-echo-track-lavender) 30%, transparent);
    background: linear-gradient(90deg, color-mix(in srgb, var(--color-echo-track-lavender) 12%, transparent), color-mix(in srgb, var(--color-echo-gold) 16%, transparent));
  }
  .year-ticket-md { font-size: 1.75rem; }
  .year-ticket-tag { margin: 0 0 0 auto; align-self: center; }
  .year-ticket-body { padding-top: 0.9rem; }
  .year-ticket-foot { left: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .moment-echo-enter-active,
  .moment-echo-leave-active,
  .year-ticket-progress i,
  .year-timeline-fill,
  .year-timeline-node i { transition: none; }

  .year-ticket-inner.manual-echo::after { animation: none; }
}
</style>
