<template>
  <section
    ref="wrapEl"
    class="relative mx-auto min-h-[calc(100svh-5rem)] overflow-clip rounded-lg px-4 py-8 text-echo-text-strong sm:px-6 md:px-8 md:py-9"
    :style="stageThemeVars(activeTheme)"
  >
    <TimelineBackdrop
      :stages="stages"
      :active-id="activeStage?.id ?? ''"
      :loading="isLoading && !hasLoadedOnce"
    />

    <header
      class="timeline-hero relative isolate -mx-4 -mt-8 overflow-hidden rounded-t-lg bg-white px-4 py-8 sm:-mx-6 sm:px-6 md:-mx-8 md:-mt-9 md:px-8 md:py-9"
    >
      <div
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_8%,rgba(186,230,253,0.62),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.94),rgba(240,249,255,0.48))]"
      ></div>
      <div class="timeline-hero-photo pointer-events-none absolute inset-0"></div>
      <div class="relative">
        <p class="font-accent text-xs font-semibold uppercase tracking-[0.18em] text-echo-teal">
          CURRENT: Timeline
        </p>
        <h1 class="milet-page-title-font mt-5 text-6xl leading-none text-echo-ink md:text-7xl">
          Timeline
        </h1>
        <p class="mt-5 max-w-xl text-sm font-medium leading-7 text-slate-600">
          milet activities archive &middot; 2019 &mdash; {{ currentYear }}
        </p>
      </div>
    </header>

    <TimelineStageRail
      v-if="stageGroups.length"
      class="-mx-4 sm:-mx-6 md:-mx-8"
      :stages="stages"
      :active-id="activeStage.id"
      :lang="currentLang"
      :today="today"
      @select="goToStage"
    />

    <EchoAsyncState
      class="relative mt-6"
      v-if="isLoading && !hasLoadedOnce"
      state="loading"
      :title="currentLang === 'jp' ? 'タイムラインを読み込んでいます' : '正在读取时间线'"
    />
    <EchoAsyncState
      class="relative mt-6"
      v-else-if="timelineError && items.length === 0"
      state="error"
      :title="currentLang === 'jp' ? 'タイムラインを表示できません' : '暂时无法显示时间线'"
      :description="getFriendlyLoadErrorMessage(timelineError, currentLang)"
      :action-label="currentLang === 'jp' ? '再試行' : '重试'"
      :disabled="isLoading"
      @action="retryInitial"
    />
    <EchoAsyncState
      class="relative mt-6"
      v-else-if="!isLoading && items.length === 0"
      state="empty"
      :title="currentLang === 'jp' ? '公開中の記録はまだありません' : '还没有公开的时间线记录'"
    />

    <div v-else class="relative pb-4">
      <div ref="listEl" class="relative">
        <section
          v-for="group in stageGroups"
          :id="stageAnchorId(group.stage.id)"
          :key="group.stage.id"
          :data-timeline-stage="group.stage.id"
          class="scroll-mt-14 max-md:scroll-mt-36"
          :aria-labelledby="`${stageAnchorId(group.stage.id)}-title`"
        >
          <header
            class="pb-12 pl-12 pt-24 [text-shadow:0_0_4px_var(--tl-halo),0_0_16px_var(--tl-halo)] md:pb-20 md:pl-0 md:pt-36 md:text-center"
          >
            <p
              class="font-accent text-xs font-semibold tabular-nums tracking-[0.18em] text-[var(--tl-date)] transition-colors duration-700"
            >
              {{ stageRangeLabel(group) }}
            </p>
            <h2
              :id="`${stageAnchorId(group.stage.id)}-title`"
              class="mt-3 font-display text-5xl font-semibold leading-none lining-nums text-[var(--tl-title)] transition-colors duration-700 md:text-7xl"
            >
              {{ group.stage.title[currentLang] }}
            </h2>
          </header>

          <div class="relative">
            <!-- 已经走过的部分由 useTimelineJourney 每帧直接改 transform，不经过 Vue 渲染 -->
            <div
              data-timeline-line
              class="pointer-events-none absolute left-6 top-0 h-full w-0.5 -translate-x-1/2 bg-[color-mix(in_srgb,var(--tl-axis)_26%,transparent)] md:left-1/2"
              aria-hidden="true"
            >
              <i class="timeline-axis-fill block h-full origin-top bg-[var(--tl-axis)]"></i>
            </div>
            <ul class="relative space-y-10 md:space-y-12">
              <template v-for="entry in group.entries" :key="stageEntryKey(entry)">
                <li v-if="entry.kind === 'milestones'" class="relative">
                  <TimelineMilestones :milestones="entry.milestones" :lang="currentLang" />
                </li>
                <li
                  v-else
                  :ref="(el) => setItemRef(el, entry.index)"
                  data-timeline-item
                  :data-page-scroll-anchor="timelineAnchorId(entry.item, entry.index)"
                  class="relative"
                  :class="[
                    visibleSet.has(timelineItemKey(entry.item, entry.index))
                      ? 'translate-y-0'
                      : 'translate-y-4 motion-reduce:translate-y-0',
                    'transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
                  ]"
                >
                  <div
                    class="timeline-node absolute top-6 z-20 h-5 w-5 -translate-x-1/2 rounded-full border-[5px] border-white bg-[var(--tl-axis)] shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-echo-gold-deep)_38%,transparent),0_10px_28px_-18px_color-mix(in_srgb,var(--color-echo-ink)_90%,transparent)] transition-all duration-300"
                    :class="[
                      dotPosClass,
                      entry.index === activeIndex
                        ? 'is-active scale-110 shadow-[0_0_0_6px_color-mix(in_srgb,var(--color-echo-gold-deep)_18%,transparent),0_12px_30px_-18px_color-mix(in_srgb,var(--color-echo-ink)_90%,transparent)]'
                        : 'scale-100',
                    ]"
                  ></div>

                  <span
                    class="pointer-events-none absolute top-[2.12rem] hidden h-px w-9 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_8%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_64%,transparent))] md:block"
                    :class="connectorClass(entry.index)"
                  ></span>

                  <div
                    class="pointer-events-none absolute top-[1.125rem] z-10 hidden h-8 w-[15rem] items-center gap-3 md:flex"
                    :class="dateRailClass(entry.index)"
                  >
                    <span
                      class="h-px w-12 shrink-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_14%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_72%,transparent))]"
                    ></span>
                    <span
                      class="font-accent text-sm font-semibold tabular-nums tracking-[0.02em] text-[var(--tl-date)] transition-colors duration-700 [text-shadow:0_0_3px_var(--tl-halo),0_0_10px_var(--tl-halo)]"
                    >
                      {{ entry.item.event_date }}
                    </span>
                  </div>

                  <div class="grid grid-cols-1 md:grid-cols-2 md:gap-x-16">
                    <div
                      class="ml-10 w-[calc(100%-2.5rem)] min-w-0 max-w-[21.5rem] md:ml-0 md:w-full"
                      :class="cardWrapClass(entry.index)"
                    >
                      <div :class="cardClass(entry.index)">
                        <div>
                          <div
                            class="font-accent text-xs font-semibold tracking-[0.08em] text-echo-teal md:hidden"
                          >
                            {{ entry.item.event_date }}
                          </div>
                          <h3 class="mt-2 text-base font-bold leading-6 text-echo-ink md:mt-0">
                            {{ entry.item.timeline_title }}
                          </h3>
                          <FormattedPlainText
                            class="mt-3 text-sm leading-7 text-slate-600"
                            :text="entry.item.timeline_body"
                            restricted-markdown
                          />
                        </div>
                      </div>
                      <ExtraInformationList
                        v-if="
                          entry.item.extraInfo?.items?.length || entry.item.articles?.items?.length
                        "
                        class="w-full max-w-[21.5rem] md:min-h-0"
                        :extra-info="entry.item.extraInfo"
                        :legacy-articles="entry.item.articles"
                        variant="timeline"
                        :lang="currentLang"
                      />
                    </div>
                  </div>
                </li>
              </template>
            </ul>
          </div>
        </section>
      </div>

      <div ref="loadMoreEl" class="h-8" />

      <div v-if="isLoading && hasLoadedOnce" class="relative flex justify-center py-4">
        <div class="text-sm font-medium text-[var(--tl-date)]">loading...</div>
      </div>

      <div
        v-if="hasLoadedOnce && timelineError && !isLoading"
        class="relative flex flex-wrap items-center justify-center gap-4 py-8 text-sm font-medium text-[var(--tl-date)]"
      >
        {{ getFriendlyLoadErrorMessage(timelineError, currentLang) }}
        <EchoButton variant="outline" track="amber" @click="retryMore">
          {{ currentLang === 'jp' ? '再試行' : '重试' }}
        </EchoButton>
      </div>

      <TimelineFinale
        v-if="hasLoadedOnce && !hasMoreData && !timelineError"
        :stages="stages"
        :lang="currentLang"
        :today="today"
        @return-to-now="pageScroll.scrollToTop({ behavior: 'smooth' })"
      />
    </div>

    <component
      :is="TimelineStageLab"
      v-if="stageLabReady && activeStage"
      :stages="stages"
      :active-id="activeStage.id"
      @preview="previewStage"
      @locate="goToStage"
    />
  </section>
</template>

<script setup lang="ts">
import {
  onMounted,
  onBeforeUnmount,
  reactive,
  ref,
  computed,
  nextTick,
  getCurrentInstance,
  onServerPrefetch,
  defineAsyncComponent,
  watch,
} from 'vue'
import axiosInstance from '@/AxiosUtil'
import { apiRoutes } from '@/config/api'
import FormattedPlainText from '@/components/FormattedPlainText.vue'
import ExtraInformationList from '@/components/milet/extra-information/ExtraInformationList.vue'
import EchoAsyncState from '@/components/interaction/EchoAsyncState.vue'
import EchoButton from '@/components/interaction/EchoButton.vue'
import TimelineBackdrop from '@/components/milet/timeline/TimelineBackdrop.vue'
import TimelineFinale from '@/components/milet/timeline/TimelineFinale.vue'
import TimelineMilestones from '@/components/milet/timeline/TimelineMilestones.vue'
import TimelineStageRail from '@/components/milet/timeline/TimelineStageRail.vue'
import { getFriendlyLoadErrorMessage } from '@/utils/loadErrorMessage'
import type { PublicTimelineItem } from '@/composables/publicPageData'
import { useAppState } from '@/composables/useAppState'
import {
  useBusinessAnchorScrollRestoration,
  usePageScroll,
  usePageScrollPage,
} from '@/composables/page-scroll'
import { useSiteInteraction } from '@/composables/site-interaction'
import {
  DEFAULT_STAGE_THEME,
  groupTimelineByStage,
  japanToday,
  normalizeTimelineMilestones,
  normalizeTimelineStages,
  stageThemeVars,
  stageWallTint,
  type TimelineMilestone,
  type TimelineStage,
  type TimelineStageEntry,
  type TimelineStageGroup,
} from '@/composables/timeline/timelineStages'
import { useTimelineJourney } from '@/composables/timeline/useTimelineJourney'
import { BUILT_IN_TIMELINE_STAGES } from '@/config/timelineStages'

type StageLook = Pick<TimelineStage, 'scene' | 'theme'>

const instance = getCurrentInstance()
const global = instance?.appContext.config.globalProperties

// 第一页由服务端取好：浏览器接手时直接使用，之后再进入本页也不用重新请求
const TIMELINE_CACHE_KEY = 'milet-timeline:v1'
const appState = useAppState()
const cachedTimeline = appState.miletTimelineData
const ssrLoadError = appState.ssrLoadErrors[TIMELINE_CACHE_KEY] ?? ''

const displayedData = ref<Record<SupportedLang, PublicTimelineItem[]>>({
  zh: cachedTimeline?.zh ?? [],
  jp: cachedTimeline?.jp ?? [],
})
const wrapEl = ref<HTMLElement | null>(null)
const loadMoreEl = ref<HTMLElement | null>(null)
// 按日本时间取年份，跨年前后服务端和访客浏览器也会得到同一个结果
const today = japanToday()
const currentYear = today.slice(0, 4)
const currentLang = computed<SupportedLang>(() => (global?.$lang?.lang === 'jp' ? 'jp' : 'zh'))
const items = computed(() => displayedData.value[currentLang.value])

const loadedPage = ref(cachedTimeline ? 1 : 0)
const hasMoreData = ref(cachedTimeline?.hasMore ?? true)
const isLoading = ref(!cachedTimeline && !ssrLoadError)
const hasLoadedOnce = ref(Boolean(cachedTimeline))
const timelineError = ref(ssrLoadError)

const itemEls = reactive(new Map<number, HTMLElement>())
function setItemRef(el: any, idx: number) {
  if (el instanceof HTMLElement) {
    itemEls.set(idx, el)
    return
  }
  itemEls.delete(idx)
}

/**
 * 已经进入过画面的记录。记录始终不透明，进入画面时只上移：从全透明淡入的话，快速滚动时会有几帧
 * 看不到记录。
 */
const visibleSet = reactive(new Set<string>())
let io: IntersectionObserver | null = null

const pageScroll = usePageScroll()
const interaction = useSiteInteraction()
const { markScrollContentPending } = usePageScrollPage()

/** 服务端配置的阶段；没有配置时为空，使用内置阶段 */
const serverStages = ref<TimelineStage[] | null>(cachedTimeline?.stages ?? null)
/** 时间线没有写到的作品和演出，随第一页返回 */
const milestones = ref<TimelineMilestone[]>(cachedTimeline?.milestones ?? [])
/** 取色工具里正在试的场景和配色，只影响当前页面 */
const stagePreviews = reactive(new Map<string, StageLook>())
const stages = computed(() =>
  (serverStages.value ?? BUILT_IN_TIMELINE_STAGES).map((stage) => ({
    ...stage,
    ...stagePreviews.get(stage.id),
  })),
)
const stageGroups = computed(() =>
  groupTimelineByStage({
    items: items.value,
    stages: stages.value,
    milestones: milestones.value,
    // 中途加载失败时 hasMoreData 也会变成 false，但后面其实还有记录
    hasMore: hasMoreData.value || Boolean(timelineError.value),
  }),
)

const listEl = ref<HTMLElement | null>(null)
const { activeIndex, activeStageId, observe, refresh } = useTimelineJourney(listEl, checkLoadMore)
/** 页面顶部还没有滚动到任何阶段标题，先用最新的一段 */
const activeStage = computed(
  () =>
    (
      stageGroups.value.find((group) => group.stage.id === activeStageId.value) ??
      stageGroups.value[0]
    )?.stage ?? null,
)
const activeTheme = computed(() => activeStage.value?.theme ?? DEFAULT_STAGE_THEME)

const stageAnchorId = (id: string) => `timeline-stage-${id}`

const stageEntryKey = (entry: TimelineStageEntry) =>
  entry.kind === 'item' ? timelineItemKey(entry.item, entry.index) : entry.key

function stageRangeLabel({ stage, end }: TimelineStageGroup) {
  const month = (date: string) => date.slice(0, 7).replace('-', '.')
  return `${month(stage.start)} — ${end ? month(end) : currentLang.value === 'jp' ? '現在' : '现在'}`
}

/** 跳到某个阶段；记录是分页加载的，还没加载到时先把中间的几页补上 */
async function goToStage(id: string) {
  while (!document.getElementById(stageAnchorId(id)) && hasMoreData.value) {
    const loadedBefore = loadedPage.value
    if (isLoading.value) await waitForLoading()
    else await loadMoreData()
    await nextTick()
    if (timelineError.value || (loadedPage.value === loadedBefore && !isLoading.value)) break
  }
  pageScroll.scrollToAnchor(stageAnchorId(id), { behavior: 'smooth' })
}

function waitForLoading() {
  return new Promise<void>((resolve) => {
    const stop = watch(isLoading, (loading) => {
      if (loading) return
      stop()
      resolve()
    })
  })
}

// 内容区以外的墙面（SiteStage）一起换色；离开本页时恢复
const WALL_TINT_VAR = '--echo-stage-tint'
if (!import.meta.env.SSR) {
  watch(
    activeStage,
    (stage) => {
      const root = document.documentElement
      if (stage) root.style.setProperty(WALL_TINT_VAR, stageWallTint(stage.theme))
      else root.style.removeProperty(WALL_TINT_VAR)
    },
    { immediate: true },
  )
}

// 取色工具：本地开发时始终可用，构建时设置 VITE_TIMELINE_STAGE_LAB=1 才会打包进去
const TimelineStageLab =
  import.meta.env.DEV || import.meta.env.VITE_TIMELINE_STAGE_LAB === '1'
    ? defineAsyncComponent(() => import('@/components/milet/timeline/TimelineStageLab.vue'))
    : null
const stageLabReady = ref(false)

function previewStage(id: string, look: StageLook | null) {
  if (look) stagePreviews.set(id, look)
  else stagePreviews.delete(id)
}

function getScrollMetrics() {
  return {
    viewportTop: pageScroll.state.viewportTop,
    viewportBottom: pageScroll.state.viewportTop + pageScroll.state.viewportHeight,
  }
}

function checkLoadMore() {
  if (isLoading.value || !hasMoreData.value) return

  const loadMoreElement = loadMoreEl.value as HTMLElement | undefined
  if (!loadMoreElement) return

  const { viewportBottom } = getScrollMetrics()
  const rect = loadMoreElement.getBoundingClientRect()
  if (rect.top < viewportBottom + 500) {
    loadMoreData()
  }
}

const dotPosClass = 'left-6 md:left-1/2'

function timelineAnchorId(item: PublicTimelineItem, index: number) {
  return `timeline-${item.timeline_id ?? `${item.event_date}-${index}`}`
}

function timelineItemKey(item: PublicTimelineItem, index: number) {
  return timelineAnchorId(item, index)
}

/** 服务端输出的记录直接在最终位置上 */
function revealAllItems() {
  items.value.forEach((item, index) => visibleSet.add(timelineItemKey(item, index)))
}

/** 浏览器接手后，还在屏幕下方的记录恢复为滚动到时再上移 */
function resetRevealBelowViewport() {
  for (const [index, element] of Array.from(itemEls.entries())) {
    const item = items.value[index]
    if (item && element.getBoundingClientRect().top >= window.innerHeight) {
      visibleSet.delete(timelineItemKey(item, index))
    }
  }
}

if (cachedTimeline) revealAllItems()

function observeRenderedItems() {
  if (!io) return
  io.disconnect()
  const { viewportTop, viewportBottom } = getScrollMetrics()

  for (const [index, element] of Array.from(itemEls.entries())) {
    const item = items.value[index]
    if (!item) continue
    const bounds = element.getBoundingClientRect()
    if (bounds.bottom >= viewportTop && bounds.top <= viewportBottom) {
      visibleSet.add(timelineItemKey(item, index))
    }
    io.observe(element)
  }
}

function cardWrapClass(i: number) {
  if (i % 2 === 0) {
    return 'md:col-start-1 md:justify-self-end'
  }
  return 'md:col-start-2 md:justify-self-start'
}

function connectorClass(i: number) {
  if (i % 2 === 0) {
    return 'left-[calc(50%-2.25rem)] bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_64%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_8%,transparent))]'
  }
  return 'left-1/2'
}

function dateRailClass(i: number) {
  if (i % 2 === 0) {
    return 'left-1/2 pl-7'
  }
  return 'right-1/2 flex-row-reverse pr-7 text-right'
}

function cardClass(i: number) {
  const base =
    'group relative w-full max-w-[21.5rem] rounded-lg border bg-[var(--tl-card)] px-5 py-5 text-left shadow-[0_18px_45px_-36px_rgba(15,23,42,0.74)] backdrop-blur transition-all duration-300 md:min-h-[10rem]'
  const quiet = 'border-slate-200/80'
  const active =
    i === activeIndex.value
      ? 'scale-[1.018] border-echo-teal/48 bg-white/94 shadow-[0_26px_58px_-34px_color-mix(in_srgb,var(--color-echo-ink)_92%,transparent)] ring-4 ring-sky-100/80'
      : ''

  return `${base} ${quiet} ${active}`
}

onServerPrefetch(async () => {
  await loadFirstPage()
  revealAllItems()
})

onMounted(async () => {
  const releasePending = markScrollContentPending('timeline-initial-data')
  try {
    if (cachedTimeline) resetRevealBelowViewport()
    else await loadFirstPage()
  } finally {
    await nextTick()
    pageScroll.invalidateMetrics()
    releasePending()
  }

  await nextTick()

  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue

        for (const [idx, el] of Array.from(itemEls.entries()) as Array<[number, HTMLElement]>) {
          if (el === e.target) {
            const item = items.value[idx]
            if (item) visibleSet.add(timelineItemKey(item, idx))
            io?.unobserve(el)
            break
          }
        }
      }
    },
    { threshold: 0.15 },
  )

  observeRenderedItems()
  observe()
  stageLabReady.value = Boolean(TimelineStageLab)
})

onBeforeUnmount(() => {
  if (io) io.disconnect()
  document.documentElement.style.removeProperty(WALL_TINT_VAR)
})

const getData = async (page: number = 1, signal?: AbortSignal) => {
  try {
    timelineError.value = ''
    const response = await axiosInstance.get(`${apiRoutes.miletTimeline}/${page}`, { signal })
    if (signal?.aborted) return { data: { zh: [], jp: [] }, hasMore: false }
    const { data, hasMore, stages: stageConfig, milestones: milestoneList } = response.data

    // 阶段配置和路标随第一页一起返回，首屏就有正确的颜色
    if (page === 1) {
      serverStages.value = normalizeTimelineStages(stageConfig)
      milestones.value = normalizeTimelineMilestones(milestoneList)
    }

    // 恢复滚动位置和滚动加载可能同时请求同一页，只追加一次
    if (page > loadedPage.value) {
      for (const lang of ['zh', 'jp'] as const) {
        if (Array.isArray(data[lang])) {
          displayedData.value[lang] = [...displayedData.value[lang], ...data[lang]]
        }
      }
      loadedPage.value = page
    }
    interaction.announce(
      currentLang.value === 'jp'
        ? `${items.value.length} 件のタイムラインを表示しています`
        : `当前显示 ${items.value.length} 条时间线记录`,
    )
    return { data, hasMore }
  } catch (error) {
    if (signal?.aborted) return { data: { zh: [], jp: [] }, hasMore: false }
    console.error('Error fetching timeline data:', error)
    timelineError.value = error instanceof Error ? error.message : 'Timeline load failed.'
    interaction.announce(currentLang.value === 'jp' ? '読み込みに失敗しました' : '时间线加载失败')
    return { data: { zh: [], jp: [] }, hasMore: false }
  }
}

async function loadFirstPage() {
  isLoading.value = true
  delete appState.ssrLoadErrors[TIMELINE_CACHE_KEY]
  displayedData.value = { zh: [], jp: [] }
  loadedPage.value = 0
  try {
    const { hasMore } = await getData(1)
    hasMoreData.value = hasMore
    hasLoadedOnce.value = true
    if (!timelineError.value) {
      appState.miletTimelineData = {
        ...displayedData.value,
        hasMore,
        ...(serverStages.value ? { stages: serverStages.value } : {}),
        milestones: milestones.value,
      }
    } else if (import.meta.env.SSR) {
      // 服务端据此返回 503，浏览器接手时先还原同样的错误提示，再重新请求
      appState.ssrLoadErrors[TIMELINE_CACHE_KEY] = timelineError.value
    }
  } finally {
    isLoading.value = false
  }
}

async function retryInitial() {
  if (isLoading.value) return
  await loadFirstPage()
  await nextTick()
  pageScroll.invalidateMetrics()
  observeRenderedItems()
  observe()
}

useBusinessAnchorScrollRestoration({
  root: wrapEl,
  capturePageState: () => ({ loadedPage: loadedPage.value }),
  async prepare(snapshot, signal) {
    const targetPage = Number(
      (snapshot.pageState as { loadedPage?: number } | undefined)?.loadedPage,
    )
    if (!Number.isFinite(targetPage) || targetPage <= loadedPage.value) return

    for (let page = loadedPage.value + 1; page <= targetPage && !signal.aborted; page += 1) {
      const { hasMore } = await getData(page, signal)
      hasMoreData.value = hasMore
      if (!hasMore) break
    }
    await nextTick()
    pageScroll.invalidateMetrics()
  },
})

const loadMoreData = async () => {
  if (isLoading.value || !hasMoreData.value) return

  isLoading.value = true
  try {
    const previousCount = items.value.length
    const { hasMore } = await getData(loadedPage.value + 1)
    hasMoreData.value = hasMore

    await nextTick()
    pageScroll.invalidateMetrics()
    for (let i = previousCount; i < items.value.length; i++) {
      const el = itemEls.get(i)
      if (el && io) {
        io.observe(el)
      }
    }
    refresh()
  } catch (error) {
    console.error('Error loading timeline data:', error)
    hasMoreData.value = false
  } finally {
    isLoading.value = false
  }
}

/** 中途某一页加载失败后重试，已经显示的记录不动 */
function retryMore() {
  timelineError.value = ''
  hasMoreData.value = true
  void loadMoreData()
}

watch(items, async () => {
  await nextTick()
  observeRenderedItems()
  pageScroll.invalidateMetrics()
  refresh()
})
</script>

<style scoped>
/* 脚本接手前轴线还没有走过的部分 */
.timeline-axis-fill {
  transform: scaleY(0);
  transition: background-color 700ms var(--echo-ease-standard);
}

.timeline-node.is-active::after {
  content: '';
  pointer-events: none;
  position: absolute;
  inset: -8px;
  border: 1px solid color-mix(in srgb, var(--color-echo-gold-deep) 50%, transparent);
  border-radius: 9999px;
  animation: timeline-node-echo var(--echo-duration-route) var(--echo-ease-out) 1 both;
}
@keyframes timeline-node-echo {
  to {
    opacity: 0;
    transform: scale(1.7);
  }
}
@media (prefers-reduced-motion: reduce) {
  .timeline-node.is-active::after {
    animation: none;
    inset: -4px;
  }
}
</style>

<style scoped>
.timeline-hero {
  min-height: 18rem;
}

.timeline-hero-photo {
  background:
    linear-gradient(
      90deg,
      rgba(255, 255, 255, 0.9),
      rgba(240, 249, 255, 0.08) 34%,
      rgba(255, 255, 255, 0.03)
    ),
    url('/background/timeline-hero-bg.webp') center right / cover no-repeat;
  opacity: 0.9;
}

.timeline-hero::after {
  content: '';
  pointer-events: none;
  position: absolute;
  inset: auto 2rem 1.4rem 2rem;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    color-mix(in srgb, var(--color-echo-gold-deep) 58%, transparent),
    color-mix(in srgb, var(--color-echo-gold-deep) 16%, transparent),
    transparent
  );
}

@media (max-width: 767px) {
  .timeline-hero {
    min-height: 15rem;
  }

  .timeline-hero-photo {
    background-position: 48% center;
    opacity: 0.4;
  }
}
</style>
