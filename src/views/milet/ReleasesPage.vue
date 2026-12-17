<template>
  <article
    ref="releaseRoot"
    class="release-page overflow-visible rounded-lg bg-[linear-gradient(180deg,rgba(255,255,255,0.72),rgba(248,253,255,0.78))] text-echo-text-strong"
    :data-page-scroll-target="pageScroll.state.targetKind"
  >
    <div
      data-release-mobile-toolbar
      class="sticky top-16 z-30 grid grid-cols-3 gap-1.5 border-b border-slate-200/80 bg-white/80 p-2 backdrop-blur-[14px] md:hidden"
    >
      <button
        v-echo-press
        type="button"
        class="min-h-11 rounded-md border border-slate-300/80 bg-white/75 px-1.5 py-1 text-[0.86rem] font-bold leading-tight text-echo-ink transition hover:bg-sky-50"
        @click="drawerOpen = true"
      >
        {{ pageText.stackMap.desc }}
      </button>
      <button
        v-echo-press
        type="button"
        class="min-h-11 rounded-md border px-1.5 py-1 text-[0.86rem] font-bold leading-tight transition hover:bg-sky-50"
        :class="
          viewMode === 'list'
            ? 'border-echo-teal bg-echo-teal text-white hover:bg-echo-teal'
            : 'border-slate-300/80 bg-white/75 text-echo-ink'
        "
        :aria-label="pageText.page.listViewAria"
        @click="viewMode = 'list'"
      >
        {{ pageText.page.listView }}
      </button>
      <button
        v-echo-press
        type="button"
        class="min-h-11 rounded-md border px-1.5 py-1 text-[0.86rem] font-bold leading-tight transition hover:bg-sky-50"
        :class="
          viewMode === 'shelf'
            ? 'border-echo-teal bg-echo-teal text-white hover:bg-echo-teal'
            : 'border-slate-300/80 bg-white/75 text-echo-ink'
        "
        :aria-label="pageText.page.shelfViewAria"
        @click="viewMode = 'shelf'"
      >
        {{ pageText.page.shelfView }}
      </button>
    </div>

    <section class="release-hero relative overflow-hidden px-4 py-7 sm:px-6 md:px-8 md:py-8">
      <div
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_12%,rgba(186,230,253,0.58),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.92),rgba(240,249,255,0.54))]"
      ></div>
      <div class="release-hero-photo pointer-events-none absolute inset-y-0 right-0 w-[42%]"></div>
      <div class="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_282px] lg:items-start">
        <div>
          <p class="text-xs font-medium tracking-[0.16em] text-echo-teal">
            {{ pageText.page.current }}
          </p>
          <h1 class="milet-page-title-font mt-5 text-6xl leading-none text-echo-ink md:text-7xl">
            {{ pageText.page.title }}
          </h1>
          <p class="mt-5 max-w-xl text-sm leading-7 text-slate-600">
            {{ pageText.page.lead }}
            <br />
            {{ pageText.page.sublead }}
          </p>
        </div>

        <aside
          class="relative w-[min(100%,282px)] justify-self-end text-[#173e63] max-lg:justify-self-start max-lg:w-full max-md:hidden"
        >
          <div class="mb-5 flex justify-end">
            <div
              class="inline-flex overflow-hidden rounded-md border border-slate-200/80 bg-white/78 shadow-[0_12px_30px_-24px_rgba(15,23,42,0.7)]"
            >
              <button
                v-echo-press
                type="button"
                class="min-h-11 px-4 text-sm font-semibold transition"
                :class="
                  viewMode === 'list' ? 'bg-echo-teal text-white' : 'text-slate-500 hover:bg-sky-50'
                "
                :aria-label="pageText.page.listViewAria"
                @click="viewMode = 'list'"
              >
                {{ pageText.page.listView }}
              </button>
              <button
                v-echo-press
                type="button"
                class="min-h-11 border-l border-slate-200/80 px-4 text-sm font-semibold transition"
                :class="
                  viewMode === 'shelf'
                    ? 'bg-echo-teal text-white'
                    : 'text-slate-500 hover:bg-sky-50'
                "
                :aria-label="pageText.page.shelfViewAria"
                @click="viewMode = 'shelf'"
              >
                {{ pageText.page.shelfView }}
              </button>
            </div>
          </div>

          <div
            class="release-archive-map__title relative ml-[2.35rem] flex items-center gap-[0.85rem] max-lg:ml-0"
          >
            <div>
              <div class="text-sm font-serif text-echo-ink">
                {{ pageText.page.archiveTitle }}
              </div>
            </div>
          </div>

          <nav
            class="release-archive-map__nav relative mt-3 flex flex-wrap gap-2 lg:grid lg:gap-3"
            :aria-label="pageText.page.archiveTitle"
          >
            <a
              v-for="chapter in chapters"
              :key="chapter.key"
              :href="`#${chapter.anchorId}`"
              class="relative grid w-auto grid-cols-[minmax(0,1fr)_auto] lg:w-full lg:grid-cols-[1.45rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[0.35rem] py-0.5 pl-px text-left transition hover:translate-x-0.5 hover:text-echo-teal"
              @click="onChapterAnchorClick($event, chapter.anchorId)"
            >
              <span
                class="relative z-[1] hidden lg:flex h-[0.78rem] w-[0.78rem] justify-self-center rounded-full border border-echo-teal bg-white/85"
              >
                <span class="m-auto block h-[0.34rem] w-[0.34rem] rounded-full bg-echo-teal"></span>
              </span>
              <span>
                <span class="block text-base font-semibold text-echo-ink">{{
                  chapter.title
                }}</span>
                <span class="hidden lg:block text-xs text-slate-500">{{ chapter.subtitle }}</span>
              </span>
              <span class="font-accent text-[0.86rem] tabular-nums text-slate-600/80">
                {{ chapter.countLabel }}
              </span>
            </a>
          </nav>
        </aside>
      </div>
    </section>

    <section
      class="mx-4 rounded-xl border border-sky-100/90 bg-white/82 p-4 shadow-[0_18px_50px_-38px_rgba(15,61,99,0.5)] backdrop-blur sm:mx-6 md:mx-8 md:p-5"
      data-pet-avoid
      :aria-label="pageText.filters.title"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="text-sm font-semibold text-echo-ink">{{ pageText.filters.title }}</p>
          <p class="mt-1 text-xs leading-5 text-slate-500">{{ pageText.filters.hint }}</p>
        </div>
        <p class="text-xs font-medium tabular-nums text-echo-teal">
          {{ pageText.filters.resultsPrefix }} {{ visibleReleaseTotal }}
          {{ pageText.filters.resultsSuffix }}
        </p>
      </div>

      <button
        type="button"
        class="mt-3 min-h-11 rounded-lg border border-sky-200 px-3 text-sm text-echo-teal"
        :aria-expanded="moreFiltersOpen"
        aria-controls="release-extra-filters"
        @click="moreFiltersOpen = !moreFiltersOpen"
      >
        {{ currentLang === 'jp' ? '種類・年で絞り込む' : '更多筛选：类型与年份' }}
        {{ moreFiltersOpen ? '−' : '+' }}
      </button>
      <div class="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div v-show="moreFiltersOpen" id="release-extra-filters" class="grid gap-3 sm:col-span-2">
          <div class="min-w-0">
            <span class="mb-1.5 block text-xs font-medium text-slate-600">{{
              pageText.filters.type
            }}</span>
            <div
              class="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              role="group"
              :aria-label="pageText.filters.type"
            >
              <button
                v-echo-press
                v-for="option in releaseTypeOptions"
                :key="option.value"
                type="button"
                class="min-h-11 rounded-md border px-3 py-2 text-sm font-semibold transition"
                :class="
                  releaseTypeFilter === option.value
                    ? 'border-echo-teal bg-echo-teal text-white'
                    : 'border-slate-200 bg-white/80 text-slate-600 hover:border-sky-200 hover:bg-sky-50'
                "
                :aria-pressed="releaseTypeFilter === option.value"
                @click="releaseTypeFilter = option.value"
              >
                {{ option.label }}
              </button>
            </div>
          </div>

          <label class="block">
            <span class="mb-1.5 block text-xs font-medium text-slate-600">{{
              pageText.filters.year
            }}</span>
            <select
              v-model="yearFilter"
              class="h-11 w-full rounded-md border border-slate-200 bg-white/90 px-3 text-sm text-slate-700 outline-none transition focus:border-echo-teal focus:ring-2 focus:ring-sky-100"
            >
              <option value="">{{ pageText.filters.allYears }}</option>
              <option v-for="year in yearOptions" :key="year" :value="year">{{ year }}</option>
            </select>
          </label>
        </div>
        <label class="block">
          <span class="mb-1.5 block text-xs font-medium text-slate-600">{{
            pageText.filters.name
          }}</span>
          <input
            v-model="keywordInput"
            type="search"
            class="h-11 w-full rounded-md border border-slate-200 bg-white/90 px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-echo-teal focus:ring-2 focus:ring-sky-100"
            :placeholder="pageText.filters.namePlaceholder"
            @keyup.enter="applyReleaseFilters"
          />
        </label>

        <div class="flex items-end gap-2">
          <button
            v-echo-press
            type="button"
            class="min-h-11 rounded-md bg-echo-ink px-4 text-sm font-semibold text-white transition hover:bg-[#1b527f] disabled:cursor-wait disabled:opacity-60"
            :disabled="filtersApplying"
            @click="applyReleaseFilters"
          >
            {{ filtersApplying ? pageText.filters.applying : pageText.filters.apply }}
          </button>
          <button
            v-echo-press
            v-if="hasActiveFilters"
            type="button"
            class="min-h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            @click="clearReleaseFilters"
          >
            {{ pageText.filters.clear }}
          </button>
        </div>
      </div>
    </section>

    <div class="space-y-10 px-4 pb-8 pt-5 sm:px-6 md:px-8">
      <ReleaseSection
        v-if="isSectionVisible('album')"
        section-id="chapter-albums"
        section-key="album"
        :title="pageText.title.album"
        :subtitle="pageText.subtitle.album"
        :works="albums"
        :total="albumsData.total.value"
        :loading="albumsData.loading.value"
        :error="albumsData.error.value"
        :has-more="albumsData.hasMore.value"
        :current-page="albumsData.currentPage.value"
        :view-mode="viewMode"
        :stack-enabled="stackEnhancementEnabled"
        :prepare-next-page="albumsData.prepareNextPage"
        :commit-next-page="albumsData.commitNextPage"
        :next-section-id="nextChapter('ALBUMS')?.anchorId"
        :next-section-label="nextChapterLabel('ALBUMS')"
        @enter-next-section="enterNextSection"
      />

      <ReleaseSection
        v-if="isSectionVisible('ep')"
        section-id="chapter-ep-single"
        section-key="ep"
        :title="pageText.title.ep"
        :subtitle="pageText.subtitle.ep"
        :works="epsSingles"
        :total="epsSinglesData.total.value"
        :loading="epsSinglesData.loading.value"
        :error="epsSinglesData.error.value"
        :has-more="epsSinglesData.hasMore.value"
        :current-page="epsSinglesData.currentPage.value"
        :view-mode="viewMode"
        :stack-enabled="stackEnhancementEnabled"
        :prepare-next-page="epsSinglesData.prepareNextPage"
        :commit-next-page="epsSinglesData.commitNextPage"
        :next-section-id="nextChapter('EP_SINGLE')?.anchorId"
        :next-section-label="nextChapterLabel('EP_SINGLE')"
        @enter-next-section="enterNextSection"
      />

      <ReleaseSection
        v-if="isSectionVisible('live')"
        section-id="chapter-live"
        section-key="live"
        :title="pageText.title.live"
        :subtitle="pageText.subtitle.live"
        :works="lives"
        :total="livesData.total.value"
        :loading="livesData.loading.value"
        :error="livesData.error.value"
        :has-more="livesData.hasMore.value"
        :current-page="livesData.currentPage.value"
        :view-mode="viewMode"
        :stack-enabled="stackEnhancementEnabled"
        :prepare-next-page="livesData.prepareNextPage"
        :commit-next-page="livesData.commitNextPage"
        :next-section-id="nextChapter('LIVE')?.anchorId"
        :next-section-label="nextChapterLabel('LIVE')"
        @enter-next-section="enterNextSection"
      />
    </div>
  </article>

  <Teleport v-if="drawerOpen" to="body">
    <StackMapDrawer :open="drawerOpen" :chapters="chapters" @close="drawerOpen = false" />
  </Teleport>
</template>

<script setup lang="ts">
import ReleaseSection from '@/components/milet/music/ReleaseSection.vue'
import StackMapDrawer from '@/components/milet/music/StackMapDrawer.vue'
import { computed, getCurrentInstance, nextTick, onMounted, ref, watch } from 'vue'
import { useReleaseData } from '@/composables/useReleaseData'
import { RELEASE_PAGE_TEXT } from '@/composables/lang/ReleaseMetaData'
import { initImgUrl } from '@/composables/ImgUrlUtil'
import { usePageAnchorScroll } from '@/composables/usePageAnchorScroll'
import {
  useBusinessAnchorScrollRestoration,
  usePageScroll,
  usePageScrollPage,
} from '@/composables/page-scroll'
import type { ScrollSnapshot } from '@/composables/page-scroll'
import { useSiteInteraction } from '@/composables/site-interaction'

const { appContext } = getCurrentInstance()!
const global = appContext.config.globalProperties
const { scrollToPageAnchor } = usePageAnchorScroll()
const pageScroll = usePageScroll()
const interaction = useSiteInteraction()
const pageScrollPage = usePageScrollPage()
const releaseRoot = ref<HTMLElement | null>(null)

const currentLang = computed(() => (global.$lang?.lang === 'jp' ? 'jp' : 'zh'))
const pageText = computed(() => RELEASE_PAGE_TEXT[currentLang.value])

const albumsData = useReleaseData({ type: 1, elementId: 'chapter-albums' })
const epsSinglesData = useReleaseData({ type: 2, elementId: 'chapter-ep-single' })
const livesData = useReleaseData({ type: 3, elementId: 'chapter-live' })

const albums = computed(() => albumsData.data.value)
const epsSingles = computed(() => epsSinglesData.data.value)
const lives = computed(() => livesData.data.value)
const drawerOpen = ref(false)
const moreFiltersOpen = ref(false)
const viewMode = ref<'list' | 'shelf'>('list')
type ReleaseTypeFilter = 'all' | 'album' | 'ep' | 'live'
const releaseTypeFilter = ref<ReleaseTypeFilter>('all')
const appliedReleaseTypeFilter = ref<ReleaseTypeFilter>('all')
const yearFilter = ref('')
const keywordInput = ref('')
const appliedYear = ref('')
const appliedKeyword = ref('')
const calendarYears = ref<string[]>([])
const filtersApplying = ref(false)
const displayMode = computed(() => (appliedKeyword.value ? 'search' : 'archive'))
const stackEnhancementEnabled = computed(
  () => displayMode.value === 'archive' && viewMode.value === 'list',
)

function onChapterAnchorClick(event: MouseEvent, anchorId: string) {
  event.preventDefault()
  scrollToPageAnchor(anchorId)
}

function enterNextSection(anchorId: string) {
  scrollToPageAnchor(anchorId, { behavior: 'smooth', history: 'none' })
}

const releaseTypeOptions = computed<Array<{ value: ReleaseTypeFilter; label: string }>>(() => [
  { value: 'all', label: pageText.value.filters.allTypes },
  { value: 'album', label: pageText.value.title.album },
  { value: 'ep', label: pageText.value.title.ep },
  { value: 'live', label: pageText.value.title.live },
])

const yearOptions = computed(() => {
  const years = new Set<string>(calendarYears.value)
  ;[...albums.value, ...epsSingles.value, ...lives.value].forEach((work) => {
    const year = work.releaseDate?.slice(0, 4)
    if (/^\d{4}$/.test(year)) years.add(year)
  })
  return [...years].sort((a, b) => Number(b) - Number(a))
})

const hasActiveFilters = computed(() =>
  Boolean(appliedYear.value || appliedKeyword.value || appliedReleaseTypeFilter.value !== 'all'),
)
const visibleReleaseTotal = computed(() => {
  if (appliedReleaseTypeFilter.value === 'album') return albumsData.total.value
  if (appliedReleaseTypeFilter.value === 'ep') return epsSinglesData.total.value
  if (appliedReleaseTypeFilter.value === 'live') return livesData.total.value
  return albumsData.total.value + epsSinglesData.total.value + livesData.total.value
})

watch(visibleReleaseTotal, (count) => {
  interaction.announce(
    currentLang.value === 'jp'
      ? `${count} 件のリリースを表示しています`
      : `当前显示 ${count} 条发行记录`,
  )
})

function isSectionVisible(section: Exclude<ReleaseTypeFilter, 'all'>) {
  return appliedReleaseTypeFilter.value === 'all' || appliedReleaseTypeFilter.value === section
}

async function applyReleaseFilters() {
  if (filtersApplying.value) return

  filtersApplying.value = true
  appliedReleaseTypeFilter.value = releaseTypeFilter.value
  appliedYear.value = yearFilter.value
  appliedKeyword.value = keywordInput.value.trim()
  const filters = { year: appliedYear.value, keyword: appliedKeyword.value }

  try {
    if (appliedReleaseTypeFilter.value === 'album') {
      await albumsData.refresh(filters)
    } else if (appliedReleaseTypeFilter.value === 'ep') {
      await epsSinglesData.refresh(filters)
    } else if (appliedReleaseTypeFilter.value === 'live') {
      await livesData.refresh(filters)
    } else {
      await Promise.all([
        albumsData.refresh(filters),
        epsSinglesData.refresh(filters),
        livesData.refresh(filters),
      ])
    }
    await nextTick()
    pageScroll.invalidateMetrics()
    const firstChapter = chapters.value[0]
    if (firstChapter) {
      scrollToPageAnchor(firstChapter.anchorId, { behavior: 'auto', history: 'none' })
    }
  } finally {
    filtersApplying.value = false
  }
}

async function clearReleaseFilters() {
  releaseTypeFilter.value = 'all'
  yearFilter.value = ''
  keywordInput.value = ''
  appliedYear.value = ''
  appliedKeyword.value = ''
  await applyReleaseFilters()
}

function chapterCovers(works: typeof albums.value) {
  return works.slice(0, 4).map((work) => ({
    id: work.id,
    title: work.title,
    coverUrl: work.coverUrl ? initImgUrl(work.coverUrl) : '',
  }))
}

function countLabel(loaded: number, total: number) {
  if (total <= 0) {
    return loaded > 0 ? `${loaded}` : '--'
  }

  return `${loaded} / ${total}`
}

function chapterSubtitle(loaded: number, total: number) {
  const count = countLabel(loaded, total)
  return count === '--' ? pageText.value.chapter.all : `${count} ${pageText.value.chapter.releases}`
}

const chapters = computed(() =>
  [
    {
      key: 'ALBUMS',
      title: pageText.value.title.album,
      subtitle: chapterSubtitle(albums.value.length, albumsData.total.value),
      loaded: albums.value.length,
      total: albumsData.total.value || albums.value.length,
      countLabel: countLabel(albums.value.length, albumsData.total.value),
      works: albums.value,
      anchorId: 'chapter-albums',
      covers: chapterCovers(albums.value),
    },
    {
      key: 'EP_SINGLE',
      title: pageText.value.title.ep,
      subtitle: chapterSubtitle(epsSingles.value.length, epsSinglesData.total.value),
      loaded: epsSingles.value.length,
      total: epsSinglesData.total.value || epsSingles.value.length,
      countLabel: countLabel(epsSingles.value.length, epsSinglesData.total.value),
      works: epsSingles.value,
      anchorId: 'chapter-ep-single',
      covers: chapterCovers(epsSingles.value),
    },
    {
      key: 'LIVE',
      title: pageText.value.title.live,
      subtitle: chapterSubtitle(lives.value.length, livesData.total.value),
      loaded: lives.value.length,
      total: livesData.total.value || lives.value.length,
      countLabel: countLabel(lives.value.length, livesData.total.value),
      works: lives.value,
      anchorId: 'chapter-live',
      covers: chapterCovers(lives.value),
    },
  ].filter((chapter) => {
    if (appliedReleaseTypeFilter.value === 'all') return true
    if (appliedReleaseTypeFilter.value === 'album') return chapter.key === 'ALBUMS'
    if (appliedReleaseTypeFilter.value === 'ep') return chapter.key === 'EP_SINGLE'
    return chapter.key === 'LIVE'
  }),
)

function nextChapter(currentKey: string) {
  if (displayMode.value !== 'archive') return undefined
  const currentIndex = chapters.value.findIndex((chapter) => chapter.key === currentKey)
  return currentIndex >= 0 ? chapters.value[currentIndex + 1] : undefined
}

function nextChapterLabel(currentKey: string) {
  const chapter = nextChapter(currentKey)
  if (!chapter) return undefined
  return currentLang.value === 'jp'
    ? `次のタイプへ：${chapter.title}`
    : `进入下个类型：${chapter.title}`
}

type ReleaseDataSource = ReturnType<typeof useReleaseData>

async function ensurePageCount(source: ReleaseDataSource, targetPage: number, signal: AbortSignal) {
  while (source.currentPage.value < targetPage && source.hasMore.value && !signal.aborted) {
    const transactionId = `restore-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
    const prepared = await source.prepareNextPage({ signal, transactionId })
    if (prepared.status !== 'success' || signal.aborted) return
    const committed = source.commitNextPage(prepared.batch, { beforeDataMutation: () => {} })
    if (committed.status === 'rejected') return
  }
}

useBusinessAnchorScrollRestoration({
  root: releaseRoot,
  capturePageState: () => ({
    albumPage: albumsData.currentPage.value,
    epPage: epsSinglesData.currentPage.value,
    livePage: livesData.currentPage.value,
  }),
  async prepare(snapshot: ScrollSnapshot, signal: AbortSignal) {
    const pageState = snapshot.pageState as
      | { albumPage?: number; epPage?: number; livePage?: number }
      | undefined
    await Promise.all([
      ensurePageCount(albumsData, pageState?.albumPage || 1, signal),
      ensurePageCount(epsSinglesData, pageState?.epPage || 1, signal),
      ensurePageCount(livesData, pageState?.livePage || 1, signal),
    ])
    await nextTick()
    pageScroll.invalidateMetrics()
  },
})

onMounted(async () => {
  const releaseReady = pageScrollPage.markScrollContentPending('releases-initial-data')
  const currentYear = new Date().getFullYear()
  calendarYears.value = Array.from({ length: Math.max(0, currentYear - 2018 + 1) }, (_, index) =>
    String(currentYear - index),
  )
  try {
    await Promise.all([
      albumsData.initialize(),
      epsSinglesData.initialize(),
      livesData.initialize(),
    ])
    await nextTick()
    pageScroll.invalidateMetrics()
  } finally {
    releaseReady()
  }
})
</script>

<style scoped>
.release-hero-photo {
  inset: 0;
  width: auto;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0.08), rgba(239, 248, 255, 0.02)),
    url('/background/release-hero-bg.webp') center right / cover no-repeat;
  opacity: 0.92;
}

.release-archive-map__title::after {
  content: '';
  flex: 1;
  height: 1px;
  min-width: 5.25rem;
  background: linear-gradient(90deg, color-mix(in srgb, var(--color-echo-gold-deep) 82%, transparent), color-mix(in srgb, var(--color-echo-gold-deep) 16%, transparent));
}

.release-archive-map__nav::before {
  content: '';
  position: absolute;
  bottom: 0.7rem;
  left: 0.725rem;
  top: 0.7rem;
  width: 1px;
  background: rgba(100, 116, 139, 0.34);
}
</style>
