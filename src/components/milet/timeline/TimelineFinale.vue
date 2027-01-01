<template>
  <!-- 终点回望：往下滚一直是往回走，到出道之后，整条线从出道到今天正着亮一次 -->
  <section
    ref="rootRef"
    class="timeline-finale relative mt-16 flex min-h-[72svh] flex-col justify-center rounded-lg bg-white/80 px-5 py-12 text-echo-text-strong shadow-[0_24px_60px_-44px_rgba(15,23,42,0.7)] md:px-9"
    :class="{ 'is-waiting': waiting }"
    aria-labelledby="timeline-finale-title"
  >
    <p class="font-accent text-xs font-semibold tabular-nums tracking-[0.18em] text-echo-teal">
      {{ dotted(stages[0].start) }} — {{ dotted(today) }}
    </p>
    <h2
      id="timeline-finale-title"
      class="mt-3 font-display text-4xl font-semibold leading-tight text-echo-ink md:text-5xl"
    >
      {{ copy.title }}
    </h2>

    <ol class="finale-line mt-10 flex max-md:flex-col md:mt-14">
      <li
        v-for="(stage, index) in stages"
        :key="stage.id"
        class="finale-stage min-w-0 max-md:min-h-14 md:min-w-[4.6rem]"
        :style="{
          '--stage-swatch': stageSwatch(stage.theme),
          '--stage-order': index,
          flex: `${weights[index].toFixed(2)} 1 auto`,
        }"
      >
        <span class="finale-stage__track" aria-hidden="true"><i></i></span>
        <span class="finale-stage__text">
          <b class="block text-sm font-semibold leading-5 text-echo-ink">{{ stage.title[lang] }}</b>
          <span class="font-accent text-[0.7rem] font-semibold tabular-nums text-echo-muted">{{
            stage.start.slice(0, 7).replace('-', '.')
          }}</span>
        </span>
      </li>
    </ol>

    <dl class="finale-stats mt-10 flex flex-wrap gap-x-10 gap-y-5 md:mt-14">
      <div v-for="stat in stats" :key="stat.label" class="flex flex-col-reverse">
        <dt class="mt-1 text-xs font-medium text-echo-muted">{{ stat.label }}</dt>
        <dd
          class="font-display text-4xl font-semibold leading-none lining-nums tabular-nums text-echo-ink"
        >
          {{ stat.value }}
        </dd>
      </div>
    </dl>

    <div class="mt-10">
      <EchoButton variant="outline" track="amber" @click="$emit('returnToNow')">
        {{ copy.back }}
      </EchoButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import axiosInstance from '@/AxiosUtil'
import EchoButton from '@/components/interaction/EchoButton.vue'
import { fetchLiveEventList } from '@/composables/liveArchive'
import {
  daysBetween,
  stageSwatch,
  stageWeights,
  type TimelineStage,
} from '@/composables/timeline/timelineStages'
import { apiRoutes } from '@/config/api'

const props = defineProps<{
  /** 从旧到新，至少一个 */
  stages: TimelineStage[]
  lang: SupportedLang
  today: string
}>()

defineEmits<{ returnToNow: [] }>()

const rootRef = ref<HTMLElement | null>(null)
/** 服务端和不支持 IntersectionObserver 时直接是点亮后的样子 */
const waiting = ref(false)
const albumCount = ref<number | null>(null)
const showCount = ref<number | null>(null)
let observer: IntersectionObserver | null = null

const copy = computed(() =>
  props.lang === 'jp'
    ? {
        title: 'ここまで歩いてきた道',
        back: '現在に戻る',
        days: '日',
        albums: '枚のアルバム',
        shows: '公演（当サイト収録分）',
      }
    : {
        title: '一路走到今天',
        back: '回到现在',
        days: '天',
        albums: '张专辑',
        shows: '场演出（本站已收录）',
      },
)
const dotted = (date: string) => date.replace(/-/g, '.')

const weights = computed(() => stageWeights(props.stages, props.today))
const stats = computed(() =>
  [
    { value: daysBetween(props.stages[0].start, props.today), label: copy.value.days },
    { value: albumCount.value, label: copy.value.albums },
    { value: showCount.value, label: copy.value.shows },
  ].filter((stat) => stat.value),
)

/** 专辑数和演出场次来自作品、演出档案接口；取不到时只是不显示这一项 */
async function loadCounts() {
  const albums = axiosInstance
    .get<{ total?: number }>(`${apiRoutes.miletRelease}1`, { params: { page: 1, pageSize: 1 } })
    .then((response) => {
      albumCount.value = Number(response.total) || null
    })
  const shows = countEndedShows().then((count) => {
    showCount.value = count || null
  })
  await Promise.allSettled([albums, shows])
}

async function countEndedShows() {
  let count = 0
  for (let page = 1; ; page += 1) {
    const { items, totalPages } = await fetchLiveEventList({
      lang: props.lang === 'jp' ? 'ja' : 'zh',
      page,
      pageSize: 50,
    })
    for (const event of items) {
      if (event.computedEventState === 'ended') count += event.performanceCount || 0
    }
    if (page >= (totalPages || 1)) return count
  }
}

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || !rootRef.value) {
    void loadCounts()
    return
  }
  waiting.value = true
  void loadCounts()
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      waiting.value = false
      observer?.disconnect()
    },
    { threshold: 0.3 },
  )
  observer.observe(rootRef.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.finale-stage {
  --stage-delay: calc(var(--stage-order) * 300ms);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.finale-stage__track {
  position: relative;
  display: block;
  height: 4px;
  background: color-mix(in srgb, var(--color-echo-navy) 10%, transparent);
}

.finale-stage__track i {
  position: absolute;
  inset: 0;
  background: var(--stage-swatch);
  transform-origin: left top;
  transition: transform 300ms linear var(--stage-delay);
}

/* 每一段起点的节点 */
.finale-stage__track::before {
  content: '';
  position: absolute;
  z-index: 1;
  left: 0;
  top: 50%;
  width: 12px;
  height: 12px;
  translate: 0 -50%;
  border: 3px solid #fff;
  border-radius: 9999px;
  background: var(--stage-swatch);
  box-shadow: 0 0 0 1px var(--stage-swatch);
  transition: transform 240ms var(--echo-ease-out) var(--stage-delay);
}

.finale-stage__text {
  padding-right: 0.5rem;
  transition: opacity 300ms ease var(--stage-delay);
}

.finale-stats {
  transition: opacity 480ms ease 2200ms;
}

.is-waiting .finale-stage__track i {
  transform: scaleX(0);
}

.is-waiting .finale-stage__track::before {
  transform: scale(0);
}

.is-waiting .finale-stage__text {
  opacity: 0.25;
}

.is-waiting .finale-stats {
  opacity: 0;
}

/* 手机上改为竖线 */
@media (max-width: 767px) {
  .finale-stage {
    flex-direction: row;
    gap: 1rem;
  }

  .finale-stage__track {
    width: 4px;
    height: auto;
    margin-left: 4px;
  }

  .finale-stage__track::before {
    left: 50%;
    top: 0;
    translate: -50% 0;
  }

  .is-waiting .finale-stage__track i {
    transform: scaleY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .finale-stage__track i,
  .finale-stage__track::before,
  .finale-stage__text,
  .finale-stats {
    transition: none;
  }
}
</style>
