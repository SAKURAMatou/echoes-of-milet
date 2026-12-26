<template>
  <section ref="rootRef" :class="['milet-album-viewer', embedded ? 'is-embedded' : '']">
    <div
      v-if="showTip"
      class="mx-auto mb-6 flex w-fit items-start gap-2 rounded-lg border border-echo-gold/60 bg-[color-mix(in_srgb,var(--color-echo-gold-soft)_25%,white)] px-3.5 py-2 text-xs leading-5 text-[color-mix(in_srgb,var(--color-echo-track-amber)_60%,var(--color-echo-ink))]"
      :class="embedded ? 'max-w-full' : 'max-w-[calc(100%-2rem)] sm:max-w-2xl'"
      role="note"
    >
      <svg
        class="mt-0.5 h-4 w-4 shrink-0 text-echo-track-amber"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
      <span class="min-w-0"
        >{{ pageText.tip.before
        }}<a
          :href="feedbackHref"
          class="rounded-sm text-echo-ink underline decoration-echo-gold-deep underline-offset-[3px] transition-colors hover:text-echo-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo-teal/60"
          >{{ pageText.tip.link }}</a
        >{{ pageText.tip.after }}</span
      >
    </div>

    <div class="grid grid-cols-1 gap-6 md:grid-cols-2" :class="embedded ? 'mb-2' : 'mb-4'">
      <div
        v-for="(column, columnIndex) in imageColumns"
        :key="`album-column-${columnIndex}`"
        class="flex min-w-0 flex-col"
        :class="embedded ? 'gap-2 sm:gap-3' : 'gap-6'"
      >
        <div
          v-for="img in column"
          :key="`${img.link}-${img.originalIndex}`"
          class="image-wrapper mx-auto w-full max-w-lg rounded-xl"
          :class="embedded ? 'p-2 sm:p-3' : 'p-6'"
        >
          <a
            :href="img.previewLink || img.link"
            :data-width="img.w || img.weight"
            :data-height="img.h || img.height"
            class="image-item group relative block overflow-hidden rounded-lg"
            :data-caption="imageCaption(img, img.originalIndex)"
            :data-download-src="buildStaticAssetDownloadUrl(img.link)"
            @click="openLightbox($event, img.originalIndex)"
          >
            <img
              v-lazy="img.prelink || img.link"
              :alt="imageCaption(img, img.originalIndex)"
              class="block w-full rounded-lg object-contain shadow-[0_24px_70px_-48px_rgba(15,23,42,0.7)]"
              loading="lazy"
              decoding="async"
            />
            <span
              class="absolute inset-x-0 bottom-0 flex translate-y-0 items-center justify-center bg-black/50 transition-transform duration-300 ease-out md:translate-y-full md:group-hover:translate-y-0"
            >
              <button
                type="button"
                class="flex h-12 w-full cursor-pointer items-center justify-center text-sm font-medium text-white"
                title="download"
                @click="downloadImage($event, img.link)"
              >
                <svg class="mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"
                  />
                </svg>
              </button>
            </span>
          </a>
        </div>
      </div>
    </div>

    <div v-if="loading" class="p-5 text-center text-sm text-slate-500">loading...</div>
    <div v-else-if="error" class="p-5 text-center text-sm text-rose-600">{{ getFriendlyLoadErrorMessage(error, lang) }}</div>
    <div v-else-if="imgList.length === 0" class="p-5 text-center text-sm text-slate-500">
      No photos.
    </div>
    <div ref="observerTarget" class="w-full p-5 text-center text-sm text-slate-500" v-if="!isLastPage">
      loading...
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onServerPrefetch, onUnmounted, ref, watch } from 'vue'
import { galleryImageCaption } from '@/utils/galleryImageCaption'
import { getFriendlyLoadErrorMessage } from '@/utils/loadErrorMessage'
import { MILET_PIC_TEXT } from '@/composables/lang/miletPic'
import { fetchMiletGalleryPage } from '@/composables/miletGalleryPage'
import { buildStaticAssetDownloadUrl } from '@/config/api'
import { usePetFancyboxPhotoLifecycle } from '@/composables/pet'
import '@fancyapps/ui/dist/fancybox/fancybox.css'

type GalleryLang = 'zh' | 'ja' | 'jp'

import type { GalleryAlbumMetadata, GalleryImage } from '@/composables/publicPageData'
import { useAppState } from '@/composables/useAppState'

type IndexedGalleryImage = GalleryImage & {
  originalIndex: number
}

const props = withDefaults(
  defineProps<{
    galleryId: string
    albumTitle?: string
    embedded?: boolean
    layout?: 'detail' | 'compact'
    showTip?: boolean
    lang?: GalleryLang
    articleSlug?: string
    articlePreviewId?: string
    articlePreviewSession?: string
  }>(),
  {
    embedded: false,
    layout: 'detail',
    showTip: true,
    lang: 'zh',
  },
)

const appState = useAppState()
const cachedPage = appState.miletGalleryPageData?.key === props.galleryId
  ? appState.miletGalleryPageData.payload : null
const rootRef = ref<HTMLElement | null>(null)
const observerTarget = ref<HTMLElement | null>(null)
const observer = ref<IntersectionObserver | null>(null)
const imgList = ref<GalleryImage[]>([...(cachedPage?.images || [])])
const albumMetadata = ref<GalleryAlbumMetadata | null>(cachedPage?.album || null)
const currentPage = ref(1)
const totalPages = ref(cachedPage?.maxPage || 1)
const isLastPage = ref((cachedPage?.maxPage || 1) <= 1)
const loading = ref(false)
const error = ref(cachedPage?.error || '')
const useSplitColumns = ref(false)
const pageText = computed(() => MILET_PIC_TEXT[props.lang === 'ja' ? 'jp' : props.lang])
// 嵌入文章时没有路由可用，所以拼成普通链接
const feedbackHref = computed(
  () => `/${props.lang === 'zh' ? 'zh' : 'ja'}/milet/about#about-feedback`,
)
const withPetPhotoOptions = usePetFancyboxPhotoLifecycle()

// 文章里嵌入的相册不传标题，用接口返回的相册名
const captionSubject = computed(() => {
  if (props.albumTitle) return props.albumTitle
  const descriptions = albumMetadata.value?.description || []
  const localized = descriptions.find(
    (item) => item.lang === (props.lang === 'zh' ? 'zh-CN' : 'ja-JP'),
  )
  return localized?.title || descriptions[0]?.title || 'milet'
})

function imageCaption(image: GalleryImage, index: number) {
  return galleryImageCaption(image.comment, {
    lang: props.lang,
    subject: captionSubject.value,
    index,
  })
}

function positiveDimension(value: number | undefined) {
  return Number.isFinite(value) && Number(value) > 0 ? Number(value) : 0
}

function estimatedImageHeight(img: GalleryImage) {
  const width = positiveDimension(img.w) || positiveDimension(img.weight)
  const height = positiveDimension(img.h) || positiveDimension(img.height)

  if (!width || !height) return 1
  return Math.min(4, Math.max(0.35, height / width))
}

const imageColumns = computed<IndexedGalleryImage[][]>(() => {
  const indexedImages = imgList.value.map((img, originalIndex) => ({ ...img, originalIndex }))
  if (!useSplitColumns.value) return [indexedImages]

  const columns: IndexedGalleryImage[][] = [[], []]
  const estimatedColumnHeights = [0, 0]

  indexedImages.forEach((img) => {
    const columnIndex = estimatedColumnHeights[0] <= estimatedColumnHeights[1] ? 0 : 1
    columns[columnIndex].push(img)
    estimatedColumnHeights[columnIndex] += estimatedImageHeight(img) + 0.08
  })

  return columns
})

let columnMediaQuery: MediaQueryList | null = null
let fancyboxApi: typeof import('@fancyapps/ui')['Fancybox'] | null = null
let lightboxRequestId = 0
let componentMounted = false
let pageRequestGeneration = 0

function updateColumnMode() {
  useSplitColumns.value = Boolean(columnMediaQuery?.matches)
}

function handleColumnMediaQueryChange() {
  updateColumnMode()
}

function setupColumnMediaQuery() {
  if (typeof window === 'undefined') return
  columnMediaQuery = window.matchMedia('(min-width: 768px)')
  updateColumnMode()
  columnMediaQuery.addEventListener?.('change', handleColumnMediaQueryChange)
}

function cleanupColumnMediaQuery() {
  columnMediaQuery?.removeEventListener?.('change', handleColumnMediaQueryChange)
  columnMediaQuery = null
}

async function loadPage() {
  if (!props.galleryId) {
    error.value = 'Missing gallery id.'
    return
  }

  const generation = ++pageRequestGeneration
  const requestedGalleryId = props.galleryId
  const requestedPage = currentPage.value
  loading.value = true
  error.value = ''
  try {
    const pageData = await fetchMiletGalleryPage(
      requestedGalleryId,
      requestedPage,
      props.articlePreviewId && props.articlePreviewSession
        ? { previewId: props.articlePreviewId, previewSession: props.articlePreviewSession }
        : props.articleSlug
          ? { articleSlug: props.articleSlug, lang: props.lang === 'ja' ? 'ja' : 'zh' }
        : undefined,
    )
    if (generation !== pageRequestGeneration || requestedGalleryId !== props.galleryId) return
    totalPages.value = pageData.maxPage
    if (pageData.album) albumMetadata.value = pageData.album
    imgList.value.push(...pageData.images)
    if (currentPage.value === 1 && !props.embedded) {
      appState.miletGalleryPageData = {
        key: props.galleryId,
        payload: {
          album: pageData.album,
          images: [...imgList.value],
          maxPage: totalPages.value,
        },
      }
    }
    isLastPage.value = currentPage.value >= totalPages.value
    await nextTick()
    setupObserver()
  } catch (err) {
    if (generation !== pageRequestGeneration || requestedGalleryId !== props.galleryId) return
    error.value = err instanceof Error ? err.message : 'Album load failed.'
    if (currentPage.value === 1 && !props.embedded) {
      appState.miletGalleryPageData = { key: props.galleryId, payload: { images: [], maxPage: 1, error: error.value } }
    }
  } finally {
    if (generation === pageRequestGeneration) loading.value = false
  }
}

function lightboxOptions(
  startIndex: number,
  clickAction: import('@fancyapps/ui').PanzoomAction,
) {
  return {
    startIndex,
    Hash: false as const,
    wheel: 'slide' as const,
    Carousel: {
      Zoomable: {
        Panzoom: {
          clickAction,
          wheelAction: false as const,
        },
      },
      Toolbar: {
        display: {
          left: ['counter'],
          middle: [],
          right: ['download', 'thumbs', 'close'],
        },
      },
    },
    on: {
      'Carousel.ready': (fancybox) => {
        const downloadBtn = (fancybox as any).Toolbar?.querySelector('[data-fancybox-download]')
        downloadBtn?.setAttribute('download', '')
      },
    },
  }
}

async function openLightbox(event: MouseEvent, startIndex: number) {
  event.preventDefault()
  const fallbackHref = (event.currentTarget as HTMLAnchorElement | null)?.href
  const requestId = ++lightboxRequestId

  try {
    const { Fancybox, PanzoomAction } = await import('@fancyapps/ui')
    if (!componentMounted || requestId !== lightboxRequestId) return

    fancyboxApi = Fancybox
    const slides = imgList.value.map((img, index) => ({
      src: img.link,
      thumbSrc: img.prelink || img.link,
      alt: imageCaption(img, index),
      caption: imageCaption(img, index),
      width: img.w || img.weight,
      height: img.h || img.height,
      downloadSrc: buildStaticAssetDownloadUrl(img.link),
    }))
    Fancybox.show(
      slides,
      withPetPhotoOptions(lightboxOptions(startIndex, PanzoomAction.ToggleFull)),
    )
  } catch {
    if (componentMounted && requestId === lightboxRequestId && fallbackHref) {
      window.location.assign(fallbackHref)
    }
  }
}

function setupObserver() {
  observer.value?.disconnect()
  observer.value = null
  if (typeof IntersectionObserver === 'undefined' || isLastPage.value || !observerTarget.value) return

  observer.value = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting) delayFetchData()
  })
  observer.value.observe(observerTarget.value)
}

function throttle(fn: () => void, delay: number) {
  let lastCall = 0
  return function throttled() {
    const now = Date.now()
    if (now - lastCall > delay) {
      lastCall = now
      fn()
    }
  }
}

const delayFetchData = throttle(() => {
  if (isLastPage.value || loading.value) return
  currentPage.value += 1
  loadPage()
}, 1500)

function downloadImage(event: MouseEvent, src: string) {
  event.stopPropagation()
  event.preventDefault()
  const a = document.createElement('a')
  a.href = buildStaticAssetDownloadUrl(src)
  a.download = ''
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

function resetAndLoad() {
  observer.value?.disconnect()
  observer.value = null
  imgList.value = []
  albumMetadata.value = null
  currentPage.value = 1
  totalPages.value = 1
  isLastPage.value = true
  loadPage()
}

onServerPrefetch(() => props.embedded || cachedPage ? Promise.resolve() : loadPage())

onMounted(() => {
  componentMounted = true
  setupColumnMediaQuery()
  if (cachedPage && !cachedPage.error) setupObserver()
  else resetAndLoad()
})

watch(
  () => props.galleryId,
  () => resetAndLoad(),
)

onUnmounted(() => {
  pageRequestGeneration += 1
  componentMounted = false
  lightboxRequestId += 1
  observer.value?.disconnect()
  cleanupColumnMediaQuery()
  fancyboxApi?.close(false)
  fancyboxApi = null
})
</script>
