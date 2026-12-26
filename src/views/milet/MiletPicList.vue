<template>
  <section>
    <header
      class="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-2 px-4 pb-4 pt-4 sm:gap-4 sm:px-0 sm:pt-6"
    >
      <div class="min-w-0 justify-self-start">
        <a
          :href="albumListHref"
          v-echo-press
          class="group relative inline-flex min-h-12 max-w-full cursor-pointer items-stretch overflow-hidden rounded-r-[1.375rem] rounded-tl-[0.875rem] rounded-bl-[0.45rem] border border-l-2 border-sky-200/80 border-l-sky-300/80 bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(240,249,255,0.82))] text-sm font-semibold text-echo-teal shadow-[0_16px_38px_-30px_color-mix(in_srgb,var(--color-echo-ink)_78%,transparent)] backdrop-blur-xl transition-[border-color,background-color,box-shadow] duration-200 ease-out hover:border-sky-300 hover:bg-[linear-gradient(135deg,rgba(255,255,255,1),rgba(224,242,254,0.78))] hover:shadow-[0_18px_40px_-28px_color-mix(in_srgb,var(--color-echo-ink)_72%,transparent)] active:bg-sky-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white/60 motion-reduce:transition-none"
          :aria-label="pageText.backToAlbums"
          @click="returnToAlbumList"
        >
          <span
            class="grid w-11 shrink-0 place-items-center border-r border-sky-100/90 bg-[linear-gradient(180deg,rgba(240,249,255,0.92),rgba(255,255,255,0.62))]"
          >
            <svg
              class="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-active:-translate-x-1 motion-reduce:transform-none motion-reduce:transition-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </span>
          <span class="hidden min-w-0 items-center px-4 py-3 sm:flex sm:px-5">
            <span class="truncate">{{ pageText.backToAlbums }}</span>
          </span>
        </a>
      </div>
      <h1
        class="min-w-0 break-words text-center text-xl font-semibold leading-snug text-echo-ink sm:text-2xl"
      >
        {{ albumTitle }}
      </h1>
      <span aria-hidden="true"></span>
      <p
        v-if="albumDescription"
        class="col-span-3 mx-auto max-w-2xl whitespace-pre-line text-balance break-words text-center text-sm leading-relaxed text-echo-ink/80 sm:text-[0.9375rem]"
      >
        {{ albumDescription }}
      </p>
    </header>
    <MiletAlbumViewer :gallery-id="galleryId" :lang="routeLang" :album-title="albumTitle" />
  </section>
</template>

<script setup lang="ts">
import { computed, onServerPrefetch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MiletAlbumViewer from '@/components/milet/gallery/MiletAlbumViewer.vue'
import { MILET_PIC_TEXT } from '@/composables/lang/miletPic'
import { fetchMiletGalleryPage } from '@/composables/miletGalleryPage'
import { useAppState } from '@/composables/useAppState'
import { pageSeoOptions } from '@/server/page-seo'

const route = useRoute()
const router = useRouter()
const appState = useAppState()
const galleryId = computed(() => String(route.params.galleryId || ''))
const routeLang = computed(() => (String(route.params.lang) === 'ja' ? 'ja' : 'zh'))
const pageText = computed(() => MILET_PIC_TEXT[routeLang.value === 'ja' ? 'jp' : 'zh'])
const albumSeo = computed(() => pageSeoOptions(route.fullPath, appState))
const albumTitle = computed(
  () =>
    albumSeo.value.galleryTitle ||
    `${routeLang.value === 'ja' ? 'milet フォトアルバム' : 'milet 照片相册'} ${galleryId.value}`,
)
// 有些相册的简介只是重复标题，不再显示一遍
const albumDescription = computed(() => {
  const description = albumSeo.value.galleryDescription?.trim() || ''
  return description === albumTitle.value.trim() ? '' : description
})
const albumListHref = computed(
  () => router.resolve({ name: 'miletPicAlbum', params: { lang: routeLang.value } }).href,
)

async function prefetchAlbumPage() {
  const requestedGalleryId = galleryId.value
  if (
    !requestedGalleryId ||
    (appState.miletGalleryPageData?.key === requestedGalleryId &&
      appState.miletGalleryPageData.payload.album)
  ) {
    return
  }

  try {
    const payload = await fetchMiletGalleryPage(requestedGalleryId, 1)
    if (requestedGalleryId !== galleryId.value) return
    appState.miletGalleryPageData = { key: requestedGalleryId, payload }
  } catch (error) {
    if (requestedGalleryId !== galleryId.value) return
    appState.miletGalleryPageData = {
      key: requestedGalleryId,
      payload: {
        error: error instanceof Error ? error.message : 'Album load failed.',
        images: [],
        maxPage: 1,
      },
    }
  }
}

onServerPrefetch(prefetchAlbumPage)

function returnToAlbumList(event: MouseEvent) {
  // 新标签页打开等操作交给浏览器
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()

  const previousLocation = router.options.history.state.back
  if (typeof previousLocation === 'string') {
    const previousRoute = router.resolve(previousLocation)
    if (
      previousRoute.name === 'miletPicAlbum' &&
      String(previousRoute.params.lang) === routeLang.value
    ) {
      router.back()
      return
    }
  }

  router.push({ name: 'miletPicAlbum', params: { lang: routeLang.value } })
}
</script>
