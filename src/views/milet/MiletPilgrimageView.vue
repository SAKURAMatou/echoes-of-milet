<template>
  <article class="pilgrimage-page overflow-hidden rounded-lg text-echo-text lg:mb-6">
    <section
      class="pilgrimage-workspace relative z-[1] grid min-h-0 grid-rows-[auto_auto_auto] overflow-visible lg:h-[calc(100vh+2rem+var(--pilgrimage-about-height))] lg:min-h-[calc(1000px+var(--pilgrimage-about-height))] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:overflow-hidden 2xl:overflow-visible"
      :style="{ '--pilgrimage-about-height': `${aboutExpandedHeight}px` }"
    >
      <header
        class="relative border-b border-[#c9ddea]/70 px-4 py-4 sm:px-5 lg:col-span-2 lg:px-7 lg:py-5"
      >
        <div class="relative z-[1] grid gap-4 pr-0 lg:pr-48">
          <div class="min-w-0">
            <h1
              class="milet-page-title-font text-[clamp(2.4rem,4.3vw,4.1rem)] leading-none text-echo-text"
            >
              {{ pageText.title }}
            </h1>
            <div class="mt-3 flex min-w-0 items-center gap-3 sm:gap-4">
              <p class="min-w-0 flex-1 text-sm leading-6 text-[#5f7178]">
                {{
                  currentLang === 'jp'
                    ? 'エリアを選んで、写真と地図から milet の足跡をたどる。'
                    : '选择城市，从照片与地图中寻找 milet 留下的足迹。'
                }}
              </p>
              <button
                v-if="submissionConfig?.enabled"
                type="button"
                class="min-h-11 shrink-0 whitespace-nowrap rounded-lg border border-[#8bbddd] bg-[#eaf6fb] px-3 text-sm text-echo-blue-deep hover:bg-white sm:px-4"
                @click="openSubmission()"
              >
                {{ currentLang === 'jp' ? '＋ 新しいスポットを投稿' : '＋ 提供新地点' }}
              </button>
            </div>
            <form
              v-if="submissionTestVisible"
              class="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[#c9dfea] bg-white/70 p-3 text-sm"
              @submit.prevent="unlockSubmissionTest"
            >
              <label for="submission-test-code">{{
                currentLang === 'jp' ? '投稿テスト' : '投稿测试'
              }}</label>
              <input
                id="submission-test-code"
                v-model="submissionTestCode"
                type="password"
                autocomplete="off"
                maxlength="64"
                class="min-h-11 min-w-0 rounded-lg border border-[#c9dfea] bg-white px-3"
                :placeholder="currentLang === 'jp' ? 'アクセスコード' : '测试访问码'"
              />
              <button
                class="min-h-11 rounded-lg bg-[#eaf6fb] px-3 text-echo-blue-deep"
                :disabled="submissionTestBusy"
              >
                {{ currentLang === 'jp' ? '確認' : '验证' }}
              </button>
              <button type="button" class="min-h-11 px-3" @click="exitSubmissionTest">
                {{ currentLang === 'jp' ? '終了' : '退出测试' }}
              </button>
              <span role="status">{{ submissionTestMessage }}</span>
            </form>
            <div class="mt-2 min-w-0">
              <div class="flex min-w-0 flex-wrap items-start gap-x-2">
                <button
                  type="button"
                  class="min-h-11 shrink-0 whitespace-nowrap rounded-lg px-2 text-sm font-medium text-echo-teal underline decoration-[#b8d9de] underline-offset-4 hover:bg-white/60 sm:px-3"
                  @click="usageGuideOpen = true"
                >
                  {{ currentLang === 'jp' ? '使い方を見る' : '查看使用说明' }}
                </button>
                <button
                  type="button"
                  class="min-h-11 shrink-0 whitespace-nowrap rounded-lg px-2 text-sm font-medium text-echo-teal hover:bg-white/60 sm:px-3"
                  :aria-expanded="aboutOpen"
                  aria-controls="pilgrimage-map-about"
                  @click="aboutOpen = !aboutOpen"
                >
                  <span
                    class="inline-block"
                    :class="aboutOpen ? 'rotate-90' : ''"
                    aria-hidden="true"
                    >▸</span
                  >
                  {{ currentLang === 'jp' ? 'このマップについて・謝辞' : '地图介绍与致谢' }}
                </button>
              </div>
              <div
                id="pilgrimage-map-about"
                v-show="aboutOpen"
                ref="aboutContentRef"
                class="relative z-10 flow-root pt-2 text-sm text-[#5f7178]"
              >
                <LinkedText
                  class="max-w-4xl text-sm leading-6 text-[#5f7178] lg:text-[15px]"
                  :text="pageText.subtitle"
                  :links="pageText.subtitleLink"
                />
                <p class="mt-3 border-t border-sky-100 pt-3 text-sm leading-6">
                  {{ pageText.dataCreditLabel }} · {{ pageText.dataCredit }}
                </p>
              </div>
            </div>
          </div>
        </div>
        <div
          class="pilgrimage-postmark pointer-events-none absolute right-4 top-3 rotate-[-4deg] rounded-[4px] border-2 border-[#c4b5fd]/45 px-[18px] pb-2.5 pt-3 text-center text-[#7b68a8] opacity-35 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.52)] sm:opacity-45 max-lg:right-2.5 max-lg:top-3.5 max-lg:z-0 max-lg:origin-top-right max-lg:rotate-[-5deg] max-lg:scale-[0.86] max-lg:border-[#c4b5fd]/30 max-lg:px-3 max-lg:pb-[7px] max-lg:pt-2 max-lg:text-[#7b68a8]/60 lg:right-6 lg:top-4 lg:opacity-100"
          aria-hidden="true"
        >
          <span class="block text-[11px] font-black uppercase tracking-[0.2em]">Keep walking</span>
          <span class="mt-1 block font-serif text-xl italic leading-none">with milet</span>
        </div>
      </header>

      <div
        class="grid gap-3 border-b border-[#c9ddea]/70 px-4 py-3 sm:px-5 lg:col-start-1 lg:row-start-2 lg:px-7"
      >
        <div
          data-pet-avoid
          class="min-w-0 rounded-lg border border-[#fcd34d]/50 bg-[#fffbeb]/58 p-1.5 text-sm text-[#526670] shadow-[0_16px_36px_-34px_rgba(182,138,47,0.38)] backdrop-blur"
        >
          <span
            class="relative grid h-full min-h-14 grid-cols-2 rounded-lg border border-white/70 bg-white/54 p-0.5 text-sm font-bold shadow-inner"
          >
            <button
              type="button"
              class="relative z-[1] rounded-md px-3 py-2 transition"
              :aria-pressed="displayMode === 'map'"
              :class="displayMode === 'map' ? 'text-[#1d6564]' : 'text-[#7c9197]'"
              @click="setDisplayMode('map')"
            >
              {{ collectionModeText.map }}
            </button>
            <button
              type="button"
              class="relative z-[1] rounded-md px-3 py-2 transition"
              :aria-pressed="displayMode === 'collection'"
              :class="displayMode === 'collection' ? 'text-[#614990]' : 'text-[#7c9197]'"
              @click="setDisplayMode('collection')"
            >
              {{ collectionModeText.collection }}
            </button>
            <span
              class="absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-md border border-[#99e6d6]/60 bg-[#f0fdfa]/92 shadow-sm transition-transform duration-300"
              :class="
                displayMode === 'collection'
                  ? 'translate-x-full border-[#c4b5fd]/60 bg-[#f5f3ff]/92'
                  : 'translate-x-0'
              "
              aria-hidden="true"
            />
          </span>
        </div>
      </div>

      <div
        ref="mapFrameRef"
        class="pilgrimage-map-frame relative box-border h-[calc(100svh-4.25rem)] max-h-none min-h-[calc(100svh-4.25rem)] min-w-0 overflow-hidden border-b border-[#c9ddea]/70 sm:h-[calc(100svh-4.75rem)] sm:min-h-[calc(100svh-4.75rem)] lg:col-start-1 lg:row-start-3 lg:h-full lg:max-h-none lg:min-h-0 lg:border-b-0 lg:border-r lg:border-[#c9ddea]/70"
      >
        <div
          class="pilgrimage-map-note pilgrimage-map-note--top pointer-events-none absolute left-20 right-3 top-2 z-[24] flex min-w-0 items-center gap-2 text-[11px] font-semibold text-[#4d8f86] sm:left-24 sm:text-xs lg:left-32 lg:right-8 lg:top-4 lg:gap-3 lg:text-sm"
          aria-hidden="true"
        >
          <span class="shrink-0 font-serif text-[#5eead4]/80">&#10022;</span>
          <span class="block min-w-0 truncate">{{ mapTopNoteText }}</span>
        </div>
        <div
          ref="areaDockRef"
          v-show="displayMode === 'map'"
          class="pilgrimage-area-dock"
          :class="
            areaDockPinned
              ? 'fixed z-[60] lg:absolute lg:inset-x-7 lg:top-14 lg:z-[35]'
              : 'absolute inset-x-4 top-10 z-[35] sm:inset-x-5 sm:top-12 lg:inset-x-7 lg:top-14'
          "
          :style="areaDockPinned ? areaDockFixedStyle : undefined"
        >
          <PilgrimageAreaControls
            :page-text="pageText"
            :cities="cities"
            :selected-city="selectedCity"
            :selected-district="selectedDistrict"
            :selected-city-id="selectedCityId"
            :selected-district-id="selectedDistrictId"
            :routes="routes"
            :selected-route="selectedRoute"
            :selected-route-id="selectedRouteId"
            @select-city="selectCity"
            @select-district="selectDistrict"
            @select-route="selectRoute"
          />
        </div>
        <div
          class="pilgrimage-map-note pointer-events-none absolute bottom-2 left-1/2 z-[24] flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 overflow-hidden whitespace-nowrap font-serif text-xs italic tracking-[0.04em] text-[#9a7740] sm:text-sm lg:bottom-3 lg:gap-3 lg:text-lg"
          aria-hidden="true"
        >
          <span class="shrink-0 font-serif text-[#f9a8d4]/80">&#10022;</span>
          <span class="block min-w-0 truncate">I walk, I see, I remember - with milet.</span>
          <span class="shrink-0 font-serif text-[#fcd34d]/80">&#10022;</span>
        </div>
        <div
          class="pilgrimage-map-postcard-surface absolute inset-x-3 bottom-9 overflow-hidden rounded-[10px] border border-[#cbe0ec]/90 shadow-[0_0_0_1px_rgba(255,255,255,0.74),0_18px_42px_-34px_rgba(58,91,119,0.66)] sm:bottom-10 lg:inset-x-4 lg:bottom-12"
          :class="
            displayMode === 'map'
              ? 'top-[8.5rem] sm:top-[9.25rem] lg:top-[10.5rem]'
              : 'top-9 sm:top-10 lg:top-12'
          "
        >
          <div v-show="displayMode === 'map'" class="relative h-full">
            <PilgrimageMapPane
              ref="mapPaneRef"
              :page-text="pageText"
              :map-loading="mapLoading"
              :map-transitioning="mapTransitioning"
              :spots-loading="spotsLoading"
              :markers-visible="markersVisible"
              :selected-district="selectedDistrict"
              :spots-count="spots.length"
            />
          </div>

          <Transition name="pilgrimage-mode-panel">
            <PilgrimageCollectionPanel
              v-if="displayMode === 'collection'"
              :collections="collections"
              :selected-collection="selectedCollection"
              :selected-spot-id="selectedSpotId"
              :loading="collectionsLoading"
              :lang="currentLang"
              @select-collection="selectCollection"
              @select-spot="selectSpot"
            />
          </Transition>
        </div>
      </div>

      <PilgrimageSpotDetailPanel
        class="lg:col-start-2 lg:row-span-2 lg:row-start-2"
        :page-text="pageText"
        :submission-enabled="!!submissionConfig?.enabled"
        @correct="
          selectedSpotDetail &&
          openSubmission({ id: selectedSpotDetail.id, title: selectedSpotDetail.title })
        "
        :selected-spot-detail="selectedSpotDetail"
        :navigation-url="navigationUrl"
        :gallery-name="galleryName"
        :spots-loading="spotsLoading"
        :spot-detail-loading="spotDetailLoading"
        :spot-detail-error="spotDetailError"
        :lang="currentLang"
        @close="closeSpotDetail"
      />
    </section>

    <PilgrimageSubmissionDialog
      v-if="submissionOpen && submissionConfig"
      :config="submissionConfig"
      :target="submissionTarget"
      :lang="currentLang"
      @close="submissionOpen = false"
    />
    <PilgrimageUsageGuide
      v-if="usageGuideOpen"
      :ja="currentLang === 'jp'"
      @close="closeUsageGuide"
    />
    <PilgrimageSeoSpotList :cities="seoSpotListCities" :lang="currentLang" />
  </article>
</template>

<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import '@fancyapps/ui/dist/fancybox/fancybox.css'
import '@/components/milet/pilgrimage/pilgrimageMapStyles.css'

import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onServerPrefetch,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { useRoute } from 'vue-router'

import { getSubmissionConfig, type SubmissionConfig } from '@/composables/pilgrimageSubmissions'
const PilgrimageSubmissionDialog = defineAsyncComponent(
  () => import('@/components/milet/pilgrimage/submission/PilgrimageSubmissionDialog.vue'),
)
const PilgrimageUsageGuide = defineAsyncComponent(
  () => import('@/components/milet/pilgrimage/PilgrimageUsageGuide.vue'),
)
const USAGE_GUIDE_STORAGE_KEY = 'pilgrimage-usage-guide-v1'
const usageGuideOpen = ref(false)
const aboutOpen = ref(false)
const aboutContentRef = ref<HTMLElement>()
const aboutExpandedHeight = ref(0)
let aboutResizeObserver: ResizeObserver | undefined
function updateAboutHeight() {
  aboutExpandedHeight.value = aboutOpen.value
    ? aboutContentRef.value?.getBoundingClientRect().height || 0
    : 0
}
watch(aboutOpen, async () => {
  await nextTick()
  updateAboutHeight()
})
function closeUsageGuide() {
  usageGuideOpen.value = false
  try {
    localStorage.setItem(USAGE_GUIDE_STORAGE_KEY, 'seen')
  } catch {}
}
const submissionConfig = ref<SubmissionConfig>()
const submissionTestVisible = ref(false)
const submissionTestCode = ref('')
const submissionTestBusy = ref(false)
const submissionTestMessage = ref('')
async function unlockSubmissionTest() {
  submissionTestBusy.value = true
  try {
    if (!/^[a-f0-9]{16}$/.test(submissionTestCode.value)) throw new Error('invalid')
    sessionStorage.setItem('pilgrimage-submission-test-token', submissionTestCode.value)
    submissionConfig.value = await getSubmissionConfig()
    if (!submissionConfig.value.enabled) throw new Error('disabled')
    submissionTestCode.value = ''
    submissionTestMessage.value =
      currentLang.value === 'jp'
        ? 'テスト投稿が有効です。承認後も下書きとして保存されます。'
        : '测试投稿已开放，审核后仍保存为草稿。'
  } catch {
    try {
      sessionStorage.removeItem('pilgrimage-submission-test-token')
    } catch {}
    submissionConfig.value = undefined
    submissionTestMessage.value =
      currentLang.value === 'jp'
        ? 'コードが無効か、テスト受付が停止しています。'
        : '访问码无效，或服务端尚未开放测试。'
  } finally {
    submissionTestBusy.value = false
  }
}
async function exitSubmissionTest() {
  try {
    sessionStorage.removeItem('pilgrimage-submission-test-token')
  } catch {}
  submissionTestCode.value = ''
  submissionTestMessage.value = ''
  submissionOpen.value = false
  submissionConfig.value = undefined
  try {
    submissionConfig.value = await getSubmissionConfig()
  } catch {}
}
const submissionOpen = ref(false)
const submissionTarget = ref<{ id: string; title: string }>()
function openSubmission(target?: { id: string; title: string }) {
  submissionTarget.value = target ? { ...target } : undefined
  submissionOpen.value = true
}

onMounted(async () => {
  submissionTestVisible.value =
    new URLSearchParams(window.location.search).get('submissionTest') === '1'
  try {
    usageGuideOpen.value = localStorage.getItem(USAGE_GUIDE_STORAGE_KEY) !== 'seen'
    localStorage.removeItem('pilgrimage-submission-receipt')
  } catch {
    usageGuideOpen.value = true
  }
  aboutResizeObserver = new ResizeObserver(updateAboutHeight)
  if (aboutContentRef.value) aboutResizeObserver.observe(aboutContentRef.value)
  try {
    submissionConfig.value = await getSubmissionConfig()
  } catch {}
})
import PilgrimageAreaControls from '@/components/milet/pilgrimage/PilgrimageAreaControls.vue'
import PilgrimageCollectionPanel from '@/components/milet/pilgrimage/PilgrimageCollectionPanel.vue'
import PilgrimageMapPane from '@/components/milet/pilgrimage/PilgrimageMapPane.vue'
import PilgrimageSeoSpotList from '@/components/milet/pilgrimage/PilgrimageSeoSpotList.vue'
import PilgrimageSpotDetailPanel from '@/components/milet/pilgrimage/PilgrimageSpotDetailPanel.vue'
import LinkedText from '@/components/LinkedText.vue'

import { pilgrimageMapConfig } from '@/components/milet/pilgrimage/pilgrimageMapConfig'
import {
  findInitialDistrict,
  normalizePilgrimageLang,
  PILGRIMAGE_TEXT,
  type PilgrimageDisplayMode,
} from '@/composables/miletPilgrimage'
import { usePilgrimageDataState } from '@/composables/usePilgrimageDataState'
import { usePilgrimageMapRendering } from '@/composables/usePilgrimageMapRendering'
import { usePet, usePetFancyboxPhotoLifecycle, usePetOverlay } from '@/composables/pet'

type LeafletModule = typeof import('leaflet')
type PilgrimageMapPaneExpose = {
  mapContainer: HTMLElement | { value: HTMLElement | null } | null
}

const MAP_BOUNDS_PADDING_RATIO = 1

const route = useRoute()
const pet = usePet()
const withPetPhotoOptions = usePetFancyboxPhotoLifecycle()
usePetOverlay(() => usageGuideOpen.value || submissionOpen.value, 'pilgrimage-dialog')
const mapPaneRef = ref<PilgrimageMapPaneExpose | null>(null)
const mapFrameRef = ref<HTMLElement | null>(null)
const areaDockRef = ref<HTMLElement | null>(null)
const mapRef = shallowRef<any>(null)
const markerLayerRef = shallowRef<any>(null)
const routeLayerRef = shallowRef<any>(null)
const animationLayerRef = shallowRef<any>(null)
const leafletRef = shallowRef<LeafletModule | null>(null)
const mapTransitioning = ref(false)
const markersVisible = ref(false)
const isMobileViewport = ref(false)
const areaDockPinned = ref(false)
const areaDockFixedStyle = ref<Record<string, string>>({})
let districtLoadToken = 0
let spotSelectionToken = 0
let fancyboxSetupToken = 0
let resizeFrame = 0
let areaDockPinFrame = 0
let lastViewportWidth = 0
let suppressDistrictWatch = false
let fancyboxApi: (typeof import('@fancyapps/ui'))['Fancybox'] | null = null
let componentMounted = false

const currentLang = computed(() => normalizePilgrimageLang(String(route.params.lang || 'zh')))
const pageText = computed(() => PILGRIMAGE_TEXT[currentLang.value])
const collectionModeText = computed(() =>
  currentLang.value === 'jp'
    ? {
        map: '地図',
        collection: 'コレクション',
      }
    : {
        map: '地图',
        collection: '合集',
      },
)
const mapTopNoteText = computed(() =>
  currentLang.value === 'jp'
    ? 'miletの足跡をたどり、一つひとつの風景を記録する。'
    : '追随 milet 的足迹，记录每一段风景。',
)
const {
  regionTree,
  markerSkins,
  spotsPayload,
  spotsPayloadDistrictId,
  spotDetailPayload,
  selectedCityId,
  selectedDistrictId,
  selectedSpotId,
  selectedRouteId,
  displayMode,
  selectedCollectionId,
  mapLoading,
  spotsLoading,
  collectionsLoading,
  spotDetailLoading,
  spotDetailError,
  cities,
  seoSpotListCities,
  selectedCity,
  selectedDistrict,
  spots,
  routes,
  collections,
  selectedCollection,
  selectedRoute,
  routeSpotIds,
  routeOrderMap,
  selectedSpotDetail,
  navigationUrl,
  galleryName,
  loadDistrictSpots,
  loadCollections,
  loadSpotDetail,
  loadInitialPilgrimageData: loadInitialPilgrimageDataState,
  syncPilgrimageState,
} = usePilgrimageDataState({
  currentLang,
  isMobileViewport,
  autoSelectSpot: (spotId: string) => selectSpotInternal(spotId, 'auto'),
})
const { renderMarkers, renderRoutes, startRouteAnimation, stopRouteAnimation } =
  usePilgrimageMapRendering({
    leafletRef,
    mapRef,
    markerLayerRef,
    routeLayerRef,
    animationLayerRef,
    spots,
    markerSkins,
    selectedSpotId,
    selectedSpotDetail,
    selectedRoute,
    routeSpotIds,
    routeOrderMap,
    isMobileViewport,
    selectSpot,
  })

type LatLngTuple = [number, number]

async function loadInitialPilgrimageData() {
  suppressDistrictWatch = true
  try {
    await loadInitialPilgrimageDataState()
  } finally {
    await nextTick()
    suppressDistrictWatch = false
  }
}

function resetSpotDetailState() {
  selectedSpotId.value = ''
  spotDetailPayload.value = null
  spotDetailLoading.value = false
  spotDetailError.value = false
}

function selectCity(cityId: string) {
  const city = cities.value.find((item) => item.id === cityId)
  if (!city) return

  selectedCityId.value = city.id
  const nextDistrict =
    city.districts.find((district) => Number(district.spotCount) > 0) || city.districts[0]
  if (nextDistrict) {
    selectDistrict(nextDistrict.id)
  } else {
    stopRouteAnimation(false)
    selectedDistrictId.value = ''
    selectedRouteId.value = ''
    spotsPayload.value = null
    spotsPayloadDistrictId.value = ''
    resetSpotDetailState()
    void transitionSelectedArea('')
  }
  syncPilgrimageState()
}

function selectDistrict(districtId: string) {
  stopRouteAnimation(false)
  selectedDistrictId.value = districtId
  selectedRouteId.value = ''
  spotsPayload.value = null
  spotsPayloadDistrictId.value = ''
  resetSpotDetailState()
  void transitionSelectedArea(districtId)
  syncPilgrimageState()
}

async function selectSpotInternal(spotId: string, origin: 'user' | 'auto') {
  const selectionToken = ++spotSelectionToken
  const requestedRouteGeneration = pet.state.route.generation
  const requestedFullPath = route.fullPath
  selectedSpotId.value = spotId
  applyMapZoomLimits()
  await loadSpotDetail(spotId)
  if (!componentMounted) return
  if (!import.meta.env.SSR) {
    if (
      selectionToken !== spotSelectionToken ||
      pet.state.route.generation !== requestedRouteGeneration ||
      route.fullPath !== requestedFullPath
    ) {
      return
    }
    const detail = selectedSpotDetail.value
    const succeeded =
      Boolean(detail) &&
      detail?.id === selectedSpotId.value &&
      String(detail?.id) === spotId &&
      !spotDetailLoading.value &&
      !spotDetailError.value
    if (origin === 'user' && succeeded && pet.state.route.mode !== 'hidden') {
      pet.react('location.open', {
        contentId: String(spotId),
        title: detail?.title,
        routeGeneration: requestedRouteGeneration,
      })
    }
  }
  syncPilgrimageState()
}

function selectSpot(spotId: string) {
  void selectSpotInternal(spotId, 'user')
}

async function setDisplayMode(mode: PilgrimageDisplayMode) {
  if (displayMode.value === mode) return
  displayMode.value = mode

  if (mode === 'collection') {
    stopRouteAnimation(false)
    await loadCollections()
  } else {
    await nextTick()
    mapRef.value?.invalidateSize({ pan: false })
    renderMarkers()
    renderRoutes()
    if (selectedRoute.value) startRouteAnimation()
  }

  syncPilgrimageState()
  scheduleAreaDockPinUpdate()
}

function selectCollection(collectionId: string) {
  selectedCollectionId.value = collectionId
  syncPilgrimageState()
}

async function selectRoute(routeId: string) {
  stopRouteAnimation(false)
  selectedRouteId.value = routeId
  applyMapZoomLimits()
  renderMarkers()
  renderRoutes()
  startRouteAnimation()
}

function closeSpotDetail() {
  resetSpotDetailState()
  applyMapZoomLimits()
  renderMarkers()
  syncPilgrimageState()
}

function updateViewportMode() {
  if (typeof window === 'undefined') return
  const nextMobile = window.matchMedia('(max-width: 1023px)').matches
  const modeChanged = nextMobile !== isMobileViewport.value
  const widthChanged = Math.abs(window.innerWidth - lastViewportWidth) > 24

  isMobileViewport.value = nextMobile
  lastViewportWidth = window.innerWidth

  cancelAnimationFrame(resizeFrame)
  resizeFrame = requestAnimationFrame(() => {
    if (!nextMobile || modeChanged || widthChanged) {
      mapRef.value?.invalidateSize({ pan: false })
    }
    renderMarkers()
    renderRoutes()
    scheduleAreaDockPinUpdate()
  })
}

function areaDockTopOffset() {
  return window.matchMedia('(min-width: 640px)').matches ? 76 : 68
}

function areaDockHorizontalInset() {
  return window.matchMedia('(min-width: 640px)').matches ? 20 : 16
}

function updateAreaDockPin() {
  if (typeof window === 'undefined') return
  const frame = mapFrameRef.value
  const dock = areaDockRef.value
  const top = areaDockTopOffset()
  const shouldEvaluate = isMobileViewport.value && displayMode.value === 'map' && frame && dock

  if (!shouldEvaluate) {
    areaDockPinned.value = false
    areaDockFixedStyle.value = {}
    return
  }

  const frameRect = frame.getBoundingClientRect()
  const dockHeight = dock.offsetHeight || 0
  const isWithinMap = frameRect.top <= top && frameRect.bottom - dockHeight - 12 > top

  if (!isWithinMap) {
    areaDockPinned.value = false
    areaDockFixedStyle.value = {}
    return
  }

  const inset = areaDockHorizontalInset()
  const viewportLeft = frameRect.left + inset
  const availableWidth = window.innerWidth - viewportLeft - inset
  areaDockPinned.value = true
  areaDockFixedStyle.value = {
    left: `${Math.max(0, viewportLeft)}px`,
    top: `${top}px`,
    width: `${Math.max(0, Math.min(frameRect.width - inset * 2, availableWidth))}px`,
  }
}

function scheduleAreaDockPinUpdate() {
  if (typeof window === 'undefined') return
  cancelAnimationFrame(areaDockPinFrame)
  areaDockPinFrame = requestAnimationFrame(updateAreaDockPin)
}

function getMapContainer() {
  const exposed = mapPaneRef.value?.mapContainer
  if (!exposed) return null
  return exposed instanceof HTMLElement ? exposed : exposed.value
}

async function initMap() {
  const mapContainer = getMapContainer()
  if (!mapContainer || mapRef.value) return

  const L = await import('leaflet')
  leafletRef.value = L

  const district =
    selectedDistrict.value || findInitialDistrict(regionTree.value, currentLang.value)
  const center: [number, number] = district
    ? [district.centerLat, district.centerLng]
    : [35.6762, 139.6503]

  mapRef.value = L.map(mapContainer, {
    zoomControl: true,
    attributionControl: true,
    keyboard: false,
    inertia: false,
    minZoom: 11,
    maxZoom: 20,
    maxBoundsViscosity: 0.52,
  }).setView(center, district?.defaultZoom || 14)

  L.tileLayer(pilgrimageMapConfig.tileLayer.url, {
    maxNativeZoom: 19,
    maxZoom: 20,
    detectRetina: false,
    keepBuffer: 2,
    updateWhenIdle: true,
    updateWhenZooming: false,
    attribution: pilgrimageMapConfig.tileLayer.attribution,
  }).addTo(mapRef.value)

  routeLayerRef.value = L.layerGroup().addTo(mapRef.value)
  markerLayerRef.value = L.layerGroup().addTo(mapRef.value)
  animationLayerRef.value = L.layerGroup().addTo(mapRef.value)
  mapRef.value.on('zoomend', () => {
    renderMarkers()
    renderRoutes()
  })
  applyMapZoomLimits()
  await moveMapToCurrentArea({ duration: 0 })
  mapLoading.value = false
  renderMarkers()
  renderRoutes()
  applyMapBrowseBounds()
  requestAnimationFrame(() => {
    markersVisible.value = true
  })
}

function applyMapZoomLimits() {
  const map = mapRef.value
  if (!map) return
  const minZoom = 11
  const maxZoom = selectedSpotId.value || selectedRouteId.value ? 20 : 19
  map.setMinZoom(minZoom)
  map.setMaxZoom(maxZoom)
  const currentZoom = map.getZoom()
  if (currentZoom < minZoom) map.setZoom(minZoom, { animate: false })
  if (currentZoom > maxZoom) map.setZoom(maxZoom, { animate: false })
}

function clampMapZoom(zoom: number, maxZoom = 20) {
  return Math.min(Math.max(zoom, 11), maxZoom)
}

function currentMapArea() {
  return selectedDistrict.value || selectedCity.value
}

function defaultMapZoom() {
  const fallbackZoom = selectedDistrict.value ? 14 : 12
  return clampMapZoom(currentMapArea()?.defaultZoom || fallbackZoom, 19)
}

function mapViewPadding() {
  return {
    paddingTopLeft: [56, isMobileViewport.value ? 72 : 80] as [number, number],
    paddingBottomRight: [56, 72] as [number, number],
  }
}

function clearMapBrowseBounds() {
  mapRef.value?.setMaxBounds(null)
}

function validLatLng(lat: unknown, lng: unknown): LatLngTuple | null {
  const nextLat = Number(lat)
  const nextLng = Number(lng)
  if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) return null
  return [nextLat, nextLng]
}

function areaCenter() {
  const area = currentMapArea()
  return area ? validLatLng(area.centerLat, area.centerLng) : null
}

function currentSpotCoordinates() {
  if (!selectedDistrict.value) return []
  return spots.value
    .map((spot) => validLatLng(spot.displayLat, spot.displayLng))
    .filter((point): point is LatLngTuple => Boolean(point))
}

function expandedBounds(coordinates: LatLngTuple[]) {
  const L = leafletRef.value
  if (!L || coordinates.length === 0) return null

  let minLat = Math.min(...coordinates.map(([lat]) => lat))
  let maxLat = Math.max(...coordinates.map(([lat]) => lat))
  let minLng = Math.min(...coordinates.map(([, lng]) => lng))
  let maxLng = Math.max(...coordinates.map(([, lng]) => lng))

  if (minLat === maxLat) {
    minLat -= 0.006
    maxLat += 0.006
  }
  if (minLng === maxLng) {
    minLng -= 0.008
    maxLng += 0.008
  }

  const latPad = (maxLat - minLat) * MAP_BOUNDS_PADDING_RATIO
  const lngPad = (maxLng - minLng) * MAP_BOUNDS_PADDING_RATIO
  return L.latLngBounds(
    [Math.max(minLat - latPad, -85), Math.max(minLng - lngPad, -180)],
    [Math.min(maxLat + latPad, 85), Math.min(maxLng + lngPad, 180)],
  )
}

function buildMapBrowseBounds() {
  const center = areaCenter()
  const coordinates = [...(center ? [center] : []), ...currentSpotCoordinates()]
  return expandedBounds(coordinates)
}

function applyMapBrowseBounds(options: { panInside?: boolean } = {}) {
  const map = mapRef.value
  const bounds = buildMapBrowseBounds()
  if (!map || !bounds) return

  map.setMaxBounds(bounds)
  if (options.panInside) {
    map.panInsideBounds(bounds, { animate: false, ...mapViewPadding() })
  }
}

function waitForMapMove(action: () => void, timeout = 920) {
  const map = mapRef.value
  if (!map) return Promise.resolve()
  return new Promise<void>((resolve) => {
    let resolved = false
    const finish = () => {
      if (resolved) return
      resolved = true
      map.off('moveend', finish)
      resolve()
    }
    map.once('moveend', finish)
    window.setTimeout(finish, timeout)
    action()
  })
}

function moveMapToCurrentArea(options: { duration?: number } = {}) {
  const map = mapRef.value
  const L = leafletRef.value
  const center = areaCenter()
  if (!map || !L || !center) return Promise.resolve()

  applyMapZoomLimits()
  const duration = options.duration ?? 0.7
  const spotCoordinates = currentSpotCoordinates()
  const padding = mapViewPadding()

  if (spotCoordinates.length > 1) {
    const bounds = L.latLngBounds(spotCoordinates)
    if (duration <= 0) {
      map.fitBounds(bounds, {
        animate: false,
        maxZoom: defaultMapZoom(),
        ...padding,
      })
      return Promise.resolve()
    }

    return waitForMapMove(() => {
      map.fitBounds(bounds, {
        animate: true,
        duration,
        maxZoom: defaultMapZoom(),
        ...padding,
      })
    })
  }

  const targetCenter = spotCoordinates[0] || center
  const singlePointBounds = expandedBounds([targetCenter])
  if (singlePointBounds) {
    if (duration <= 0) {
      map.fitBounds(singlePointBounds, {
        animate: false,
        maxZoom: defaultMapZoom(),
        ...padding,
      })
      return Promise.resolve()
    }

    return waitForMapMove(() => {
      map.fitBounds(singlePointBounds, {
        animate: true,
        duration,
        maxZoom: defaultMapZoom(),
        ...padding,
      })
    })
  }

  if (duration <= 0) {
    map.setView(targetCenter, defaultMapZoom(), { animate: false })
    return Promise.resolve()
  }

  return waitForMapMove(() => {
    map.flyTo(targetCenter, defaultMapZoom(), { duration })
  })
}

async function transitionSelectedArea(districtId: string) {
  if (import.meta.env.SSR || suppressDistrictWatch) return
  const token = ++districtLoadToken
  stopRouteAnimation(false)
  mapTransitioning.value = true
  markersVisible.value = false
  clearMapBrowseBounds()

  if (districtId && selectedDistrict.value) {
    await loadDistrictSpots(districtId, {
      autoSelect: false,
      isActive: () => selectedDistrictId.value === districtId && token === districtLoadToken,
    })
  } else {
    spotsLoading.value = false
    selectedRouteId.value = ''
    resetSpotDetailState()
    spotsPayload.value = null
    spotsPayloadDistrictId.value = ''
    syncPilgrimageState()
  }

  if (token !== districtLoadToken) return
  applyMapZoomLimits()
  await moveMapToCurrentArea()
  if (token !== districtLoadToken) return
  applyMapBrowseBounds({ panInside: true })
  renderMarkers()
  renderRoutes()
  syncPilgrimageState()
  requestAnimationFrame(() => {
    if (token !== districtLoadToken) return
    markersVisible.value = true
    mapTransitioning.value = false
  })
}

async function setupFancybox() {
  if (import.meta.env.SSR || !componentMounted) return
  const setupToken = ++fancyboxSetupToken
  const requestedGallery = galleryName.value

  if (!fancyboxApi) {
    const imported = await import('@fancyapps/ui')
    if (
      setupToken !== fancyboxSetupToken ||
      !componentMounted ||
      galleryName.value !== requestedGallery
    ) {
      return
    }
    fancyboxApi = imported.Fancybox
  }
  await nextTick()
  if (
    setupToken !== fancyboxSetupToken ||
    !componentMounted ||
    galleryName.value !== requestedGallery
  ) {
    return
  }
  fancyboxApi.destroy()
  fancyboxApi.bind(
    `[data-fancybox='${requestedGallery}']`,
    withPetPhotoOptions({
      Carousel: {
        Toolbar: {
          display: {
            left: ['counter'],
            middle: [],
            right: ['download', 'thumbs', 'close'],
          },
        },
      },
    }),
  )
}

watch(
  () => [spots.value, currentLang.value],
  () => {
    renderMarkers()
    renderRoutes()
  },
  { deep: true },
)

watch(
  () => selectedSpotId.value,
  () => {
    renderMarkers()
  },
)

watch(
  () => selectedSpotDetail.value?.id,
  () => {
    if (import.meta.env.SSR) return
    setupFancybox()
  },
)

onServerPrefetch(loadInitialPilgrimageData)

onMounted(async () => {
  componentMounted = true
  updateViewportMode()
  window.addEventListener('resize', updateViewportMode)
  window.addEventListener('scroll', scheduleAreaDockPinUpdate, { passive: true })
  if (mapLoading.value || !selectedDistrictId.value) {
    await loadInitialPilgrimageData()
  }
  await initMap()
  scheduleAreaDockPinUpdate()
})

onBeforeUnmount(() => {
  aboutResizeObserver?.disconnect()
  componentMounted = false
  spotSelectionToken += 1
  fancyboxSetupToken += 1
  window.removeEventListener('resize', updateViewportMode)
  window.removeEventListener('scroll', scheduleAreaDockPinUpdate)
  cancelAnimationFrame(resizeFrame)
  cancelAnimationFrame(areaDockPinFrame)
  stopRouteAnimation(false)
  fancyboxApi?.destroy()
  if (mapRef.value) {
    mapRef.value.remove()
  }
})
</script>
