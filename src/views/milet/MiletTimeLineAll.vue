<template>
  <section
    ref="wrapEl"
    class="relative mx-auto min-h-[calc(100svh-5rem)] overflow-hidden rounded-lg bg-[linear-gradient(to_bottom_right,white,#ebf8ff,#bee3f8)] px-4 py-8 text-echo-text-strong sm:px-6 md:px-8 md:py-9"
  >
    <header
      class="timeline-hero relative isolate -mx-4 -mt-8 mb-8 overflow-hidden rounded-t-lg px-4 py-8 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 md:py-9"
    >
      <div
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_8%,rgba(186,230,253,0.62),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.94),rgba(240,249,255,0.48))]"
      ></div>
      <div class="timeline-hero-photo pointer-events-none absolute inset-0"></div>
      <div
        class="relative grid gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,27rem)] lg:items-end"
      >
        <div>
          <p
            class="font-accent text-xs font-semibold uppercase tracking-[0.18em] text-echo-teal"
          >
            CURRENT: Timeline
          </p>
          <h1 class="milet-page-title-font mt-5 text-6xl leading-none text-echo-ink md:text-7xl">
            Timeline
          </h1>
          <p class="mt-5 max-w-xl text-sm font-medium leading-7 text-slate-600">
            milet activities archive &middot; 2019 &mdash; {{ currentYear }}
          </p>
        </div>

        <aside
          class="timeline-hero-rail relative mt-8 min-h-[5.75rem] text-[#173e63] max-md:hidden md:mt-0 md:min-h-[10rem]"
          aria-label="Timeline year range"
        >
          <div class="mb-6 flex items-center justify-end gap-4 md:mb-8">
            <span class="hidden font-serif text-base text-echo-ink sm:inline"
              >years in archive</span
            >
            <span
              class="h-px min-w-24 flex-1 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_82%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_16%,transparent))]"
            ></span>
            <span
              class="grid h-2.5 w-2.5 shrink-0 rotate-45 place-items-center border border-echo-gold-deep/60 bg-white/80 shadow-[0_0_0_7px_rgba(255,255,255,0.36),0_18px_45px_-24px_color-mix(in_srgb,var(--color-echo-ink)_72%,transparent)]"
              aria-hidden="true"
            >
              <span class="h-1 w-1 rounded-full bg-echo-gold-deep/70"></span>
            </span>
          </div>
          <div class="relative px-3 pt-6 md:pt-8">
            <div
              class="absolute left-3 right-3 top-[2rem] h-px bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_18%,transparent),color-mix(in_srgb,var(--color-echo-teal)_42%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_24%,transparent))] md:top-[2.5rem]"
            ></div>
            <div class="relative grid grid-cols-4 gap-2">
              <div
                v-for="(year, index) in timelineHeroYears"
                :key="year"
                class="grid justify-items-center gap-3"
              >
                <span
                  class="relative z-10 flex h-4 w-4 items-center justify-center rounded-full border border-echo-teal/70 bg-white/90 shadow-[0_0_0_5px_rgba(255,255,255,0.58)]"
                  :class="
                    index === timelineHeroYears.length - 1 ? 'scale-110 border-echo-gold-deep' : ''
                  "
                >
                  <span
                    class="block h-1.5 w-1.5 rounded-full"
                    :class="
                      index === timelineHeroYears.length - 1 ? 'bg-echo-gold-deep' : 'bg-echo-teal'
                    "
                  ></span>
                </span>
                <span
                  class="font-accent text-xs font-semibold tabular-nums tracking-[0.08em] text-slate-600"
                >
                  {{ year }}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </header>

    <EchoAsyncState
      v-if="isLoading && !hasLoadedOnce"
      state="loading"
      :title="currentLang === 'jp' ? 'タイムラインを読み込んでいます' : '正在读取时间线'"
    />
    <EchoAsyncState
      v-else-if="timelineError && items.length === 0"
      state="error"
      :title="currentLang === 'jp' ? 'タイムラインを表示できません' : '暂时无法显示时间线'"
      :description="getFriendlyLoadErrorMessage(timelineError, currentLang)"
      :action-label="currentLang === 'jp' ? '再試行' : '重试'"
      :disabled="isLoading"
      @action="retryInitial"
    />
    <EchoAsyncState
      v-else-if="!isLoading && items.length === 0"
      state="empty"
      :title="currentLang === 'jp' ? '公開中の記録はまだありません' : '还没有公开的时间线记录'"
    />

    <div v-else class="relative pb-4">
      <div class="relative h-10">
        <div
          class="absolute left-0 right-0 top-4 h-px bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--color-echo-gold-deep)_72%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_34%,transparent),transparent)]"
        ></div>
        <div
          class="absolute top-[0.42rem] z-10 flex h-5 w-12 -translate-x-1/2 items-center justify-center"
          :class="ornamentPosClass"
          aria-hidden="true"
        >
          <span
            class="absolute h-px w-12 bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--color-echo-gold-deep)_72%,transparent),transparent)]"
          ></span>
          <span
            class="h-2.5 w-2.5 rotate-45 border border-echo-gold-deep/70 bg-white/85 shadow-[0_0_0_3px_rgba(255,255,255,0.72)]"
          ></span>
          <span class="absolute h-1 w-1 rounded-full bg-echo-gold-deep/58"></span>
        </div>
      </div>

      <div class="relative">
        <div class="pointer-events-none absolute top-0 h-full w-2" :class="axisPosClass">
          <div
            class="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-[linear-gradient(180deg,rgba(100,116,139,0.2),color-mix(in_srgb,var(--color-echo-teal)_42%,transparent),rgba(100,116,139,0.18))]"
          ></div>
          <div
            class="absolute left-1/2 top-0 w-px -translate-x-1/2 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-echo-teal)_90%,transparent),rgba(125,211,252,0.52))] transition-[height] duration-200 ease-linear"
            :style="{ height: progressPct + '%' }"
          ></div>
        </div>

        <ul class="relative space-y-10 md:space-y-12">
          <li
            v-for="(it, i) in items"
            :key="timelineItemKey(it, i)"
            :ref="(el) => setItemRef(el, i)"
            :data-page-scroll-anchor="timelineAnchorId(it, i)"
            class="relative"
            :class="[
              visibleSet.has(timelineItemKey(it, i))
                ? 'translate-y-0 opacity-100'
                : 'translate-y-4 opacity-0',
              'transition-all duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
            ]"
          >
            <div
              class="timeline-node absolute top-6 z-20 h-5 w-5 -translate-x-1/2 rounded-full border-[5px] border-white bg-[#1f5f8f] shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-echo-gold-deep)_38%,transparent),0_10px_28px_-18px_color-mix(in_srgb,var(--color-echo-ink)_90%,transparent)] transition-all duration-300"
              :class="[
                dotPosClass,
                i === activeIndex
                  ? 'is-active scale-110 shadow-[0_0_0_6px_color-mix(in_srgb,var(--color-echo-gold-deep)_18%,transparent),0_12px_30px_-18px_color-mix(in_srgb,var(--color-echo-ink)_90%,transparent)]'
                  : 'scale-100',
              ]"
            ></div>

            <span
              class="pointer-events-none absolute top-[2.12rem] hidden h-px w-9 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_8%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_64%,transparent))] md:block"
              :class="connectorClass(i)"
            ></span>

            <div
              class="pointer-events-none absolute top-[1.125rem] z-10 hidden h-8 w-[15rem] items-center gap-3 md:flex"
              :class="dateRailClass(i)"
            >
              <span
                class="h-px w-12 shrink-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-gold-deep)_14%,transparent),color-mix(in_srgb,var(--color-echo-gold-deep)_72%,transparent))]"
              ></span>
              <span
                class="font-accent text-sm font-semibold tabular-nums tracking-[0.02em] text-[#34658f]"
              >
                {{ it.event_date }}
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 md:gap-x-16">
              <div
                class="ml-10 w-[calc(100%-2.5rem)] min-w-0 max-w-[21.5rem] md:ml-0 md:w-full"
                :class="cardWrapClass(i)"
              >
                <div :class="cardClass(i)">
                  <div>
                    <div
                      class="font-accent text-xs font-semibold tracking-[0.08em] text-echo-teal md:hidden"
                    >
                      {{ it.event_date }}
                    </div>
                    <h2 class="mt-2 text-base font-bold leading-6 text-echo-ink md:mt-0">
                      {{ it.timeline_title }}
                    </h2>
                    <FormattedPlainText
                      class="mt-3 text-sm leading-7 text-slate-600"
                      :text="it.timeline_body"
                      restricted-markdown
                    />
                  </div>

                </div>
                <ExtraInformationList
                  v-if="it.extraInfo?.items?.length || it.articles?.items?.length"
                  class="w-full max-w-[21.5rem] md:min-h-0"
                  :extra-info="it.extraInfo"
                  :legacy-articles="it.articles"
                  variant="timeline"
                  :lang="currentLang"
                />
              </div>
            </div>
          </li>
        </ul>
      </div>

      <div ref="loadMoreEl" class="h-8" />

      <div v-if="isLoading && hasLoadedOnce" class="relative flex justify-center py-4">
        <div class="text-sm font-medium text-slate-500">loading...</div>
      </div>

      <div v-if="hasLoadedOnce && !hasMoreData" class="relative py-4 text-center">
        <div class="text-sm text-slate-400">no more data</div>
      </div>
    </div>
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
  watch,
} from 'vue'
import axiosInstance from '@/AxiosUtil'
import { apiRoutes } from '@/config/api'
import FormattedPlainText from '@/components/FormattedPlainText.vue'
import ExtraInformationList from '@/components/milet/extra-information/ExtraInformationList.vue'
import EchoAsyncState from '@/components/interaction/EchoAsyncState.vue'
import { getFriendlyLoadErrorMessage } from '@/utils/loadErrorMessage'
import type { PublicTimelineItem } from '@/composables/publicPageData'
import { useAppState } from '@/composables/useAppState'
import {
  useBusinessAnchorScrollRestoration,
  usePageScroll,
  usePageScrollPage,
} from '@/composables/page-scroll'
import { useSiteInteraction } from '@/composables/site-interaction'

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
const currentYear = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCFullYear()
const timelineHeroYears = computed(() => {
  const markerYears = [2019, 2021, 2023, currentYear]
  return Array.from(new Set(markerYears)).sort((a, b) => a - b)
})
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

const visibleSet = reactive(new Set<string>())
let io: IntersectionObserver | null = null

const activeIndex = ref(0)
const pageScroll = usePageScroll()
const interaction = useSiteInteraction()
const { markScrollContentPending } = usePageScrollPage()
let unsubscribeScrollFrame: (() => void) | null = null

const progress = ref(0)
const progressPct = computed(() => Math.max(0, Math.min(100, Math.round(progress.value * 100))))

function scheduleUpdate() {
  updateActiveAndProgress()
}

function getScrollMetrics() {
  return {
    viewportTop: pageScroll.state.viewportTop,
    viewportHeight: pageScroll.state.viewportHeight,
    viewportBottom: pageScroll.state.viewportTop + pageScroll.state.viewportHeight,
  }
}

function updateActiveAndProgress() {
  const wrap = wrapEl.value
  if (!wrap || itemEls.size === 0) return

  const { viewportTop, viewportHeight } = getScrollMetrics()
  const viewportCenter = viewportTop + viewportHeight * 0.5
  let bestIdx = activeIndex.value
  let bestDist = Infinity

  for (const [idx, el] of Array.from(itemEls.entries()) as Array<[number, HTMLElement]>) {
    const r = el.getBoundingClientRect()
    const elCenter = r.top + r.height * 0.5
    const dist = Math.abs(elCenter - viewportCenter)
    if (dist < bestDist) {
      bestDist = dist
      bestIdx = idx
    }
  }
  activeIndex.value = bestIdx

  const wrapRect = wrap.getBoundingClientRect()
  const total = wrap.scrollHeight
  const activeEl = itemEls.get(bestIdx) as HTMLElement | undefined
  if (!activeEl || total <= 0) {
    progress.value = 0
    return
  }

  const aRect = activeEl.getBoundingClientRect()
  const aCenterInWrap = aRect.top + aRect.height * 0.5 - wrapRect.top
  progress.value = Math.max(0, Math.min(1, aCenterInWrap / total))

  checkLoadMore()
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

const axisPosClass = 'left-6 -translate-x-1/2 md:left-1/2'
const ornamentPosClass = 'left-6 md:left-1/2'
const dotPosClass = 'left-6 md:left-1/2'

function timelineAnchorId(item: PublicTimelineItem, index: number) {
  return `timeline-${item.timeline_id ?? `${item.event_date}-${index}`}`
}

function timelineItemKey(item: PublicTimelineItem, index: number) {
  return timelineAnchorId(item, index)
}

/** 服务端输出的记录直接可见，不必等脚本运行后才显示 */
function revealAllItems() {
  items.value.forEach((item, index) => visibleSet.add(timelineItemKey(item, index)))
}

/** 浏览器接手后，还在屏幕下方的记录恢复为滚动到时再淡入 */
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
    'group relative w-full max-w-[21.5rem] rounded-lg border bg-white/82 px-5 py-5 text-left shadow-[0_18px_45px_-36px_rgba(15,23,42,0.74)] backdrop-blur transition-all duration-300 md:min-h-[10rem]'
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

  updateActiveAndProgress()
  unsubscribeScrollFrame = pageScroll.subscribeScrollFrame(scheduleUpdate)
})

onBeforeUnmount(() => {
  if (io) io.disconnect()
  unsubscribeScrollFrame?.()
})

const getData = async (page: number = 1, signal?: AbortSignal) => {
  try {
    timelineError.value = ''
    const response = await axiosInstance.get(`${apiRoutes.miletTimeline}/${page}`, { signal })
    if (signal?.aborted) return { data: { zh: [], jp: [] }, hasMore: false }
    const { data, hasMore } = response.data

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
      appState.miletTimelineData = { ...displayedData.value, hasMore }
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
    scheduleUpdate()
  } catch (error) {
    console.error('Error loading timeline data:', error)
    hasMoreData.value = false
  } finally {
    isLoading.value = false
  }
}

watch(items, async () => {
  await nextTick()
  observeRenderedItems()
  pageScroll.invalidateMetrics()
  scheduleUpdate()
})
</script>

<style scoped>
.timeline-node.is-active::after {
  content: '';
  pointer-events: none;
  position: absolute;
  inset: -8px;
  border: 1px solid color-mix(in srgb, var(--color-echo-gold-deep) 50%, transparent);
  border-radius: 9999px;
  animation: timeline-node-echo var(--echo-duration-route) var(--echo-ease-out) 1 both;
}
@keyframes timeline-node-echo { to { opacity: 0; transform: scale(1.7); } }
@media (prefers-reduced-motion: reduce) { .timeline-node.is-active::after { animation: none; inset: -4px; } }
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
