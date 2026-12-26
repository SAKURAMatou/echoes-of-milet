<template>
  <WallpaperDialog :title="text.picker.title" :close-label="text.close" @close="$emit('close')">
    <form class="flex shrink-0 gap-2 px-4 py-3 sm:px-5" role="search" @submit.prevent="search">
      <input
        v-model="query"
        type="search"
        maxlength="80"
        class="h-11 min-w-0 flex-1 rounded-control border border-echo-line bg-white px-3 text-base"
        :placeholder="text.picker.search"
        :aria-label="text.picker.search"
      />
      <EchoButton type="submit" variant="outline">{{ text.picker.searchButton }}</EchoButton>
    </form>

    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5">
      <button
        v-if="mode !== 'albums'"
        type="button"
        class="mb-2 min-h-11 cursor-pointer text-sm font-bold text-echo-teal-deep"
        @click="showAlbums"
      >
        ← {{ text.picker.back }}
      </button>

      <div v-if="mode === 'albums'" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          v-for="album in albums"
          :key="album.id"
          type="button"
          class="cursor-pointer text-left"
          @click="openAlbum(album.id)"
        >
          <img
            :src="album.cover"
            alt=""
            loading="lazy"
            decoding="async"
            class="aspect-square w-full rounded-control bg-echo-mist object-cover"
          />
          <span class="mt-1.5 line-clamp-2 text-[0.82rem] leading-snug">{{ album.title }}</span>
          <span class="font-accent text-[0.7rem] text-echo-muted">{{ album.count }}</span>
        </button>
      </div>

      <div v-else class="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <button
          v-for="image in images"
          :key="image.url"
          type="button"
          class="relative cursor-pointer overflow-hidden rounded-control outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          :class="orderOf(image) ? 'ring-3 ring-echo-teal' : ''"
          :aria-pressed="orderOf(image) > 0"
          :aria-label="image.name"
          :disabled="!orderOf(image) && selected.length >= remaining"
          @click="toggle(image)"
        >
          <img
            :src="image.thumb"
            alt=""
            loading="lazy"
            decoding="async"
            class="aspect-[3/4] w-full bg-echo-mist object-cover"
          />
          <span
            v-if="orderOf(image)"
            class="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-echo-teal-deep text-xs font-bold text-white"
          >
            {{ orderOf(image) }}
          </span>
        </button>
      </div>

      <p v-if="loading" class="py-6 text-center text-sm text-echo-muted">
        {{ text.picker.loading }}
      </p>
      <p v-else-if="failed" class="py-6 text-center text-sm text-echo-rose">
        {{ text.picker.error }}
      </p>
      <p
        v-else-if="mode !== 'albums' && !images.length"
        class="py-6 text-center text-sm text-echo-muted"
      >
        {{ text.picker.empty }}
      </p>
      <div v-if="!loading && (failed || page < maxPage)" class="py-4 text-center">
        <EchoButton variant="outline" @click="load(failed ? page : page + 1)">
          {{ text.picker.more }}
        </EchoButton>
      </div>
    </div>

    <footer
      class="flex shrink-0 items-center justify-between gap-3 border-t border-echo-line-soft px-4 py-3 sm:px-5"
    >
      <span class="text-sm text-echo-muted">
        {{ fillText(text.picker.remaining, { count: remaining - selected.length }) }}
      </span>
      <EchoButton :disabled="!selected.length" @click="$emit('pick', selected)">
        {{ fillText(text.picker.add, { count: selected.length }) }}
      </EchoButton>
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import axiosInstance from '@/AxiosUtil'
import EchoButton from '@/components/interaction/EchoButton.vue'
import { fetchMiletGalleryPage } from '@/composables/miletGalleryPage'
import {
  imageSearchQueryLength,
  MILET_IMAGE_SEARCH_MIN_LENGTH,
  searchMiletImages,
} from '@/composables/miletImageSearch'
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import type { GalleryAlbumDescription } from '@/composables/publicPageData'
import { MAX_DECODE_PIXELS } from '@/composables/wallpaper/photoSource'
import { apiRoutes, buildStaticAssetUrl, resolveStaticImageStorage } from '@/config/api'
import { imageCommentText } from '@/utils/galleryImageCaption'
import WallpaperDialog from './WallpaperDialog.vue'

export interface AlbumImage {
  url: string
  thumb: string
  name: string
}

interface AlbumItem {
  id: string
  title: string
  count: number
  cover: string
}

interface GalleryListResponse {
  code: number
  maxPage?: number
  data?: {
    galleryId: string
    imgCount: number
    coverUrl?: string
    coverUrlAccess?: string
    coverAccessRoute?: string
    description: GalleryAlbumDescription[]
  }[]
}

defineProps<{ remaining: number }>()
defineEmits<{ close: []; pick: [images: AlbumImage[]] }>()

const route = useRoute()
const text = useWallpaperText()
const mode = ref<'albums' | 'album' | 'search'>('albums')
const query = ref('')
const albums = ref<AlbumItem[]>([])
const images = ref<AlbumImage[]>([])
const selected = ref<AlbumImage[]>([])
const page = ref(1)
const maxPage = ref(1)
const loading = ref(false)
const failed = ref(false)
let albumId = ''
let activeQuery = ''
let albumPages = { page: 1, maxPage: 1 }
let generation = 0

const orderOf = (image: AlbumImage) =>
  selected.value.findIndex((item) => item.url === image.url) + 1

function toggle(image: AlbumImage) {
  const order = orderOf(image)
  if (order) selected.value.splice(order - 1, 1)
  else selected.value.push(image)
}

/** 个别扫描图超过一亿像素，直接改用缩略图，避免手机解码崩溃 */
function toAlbumImage(
  url: string,
  thumb: string,
  comment: string | null | undefined,
  width?: number | null,
  height?: number | null,
): AlbumImage {
  const oversized = (width || 0) * (height || 0) > MAX_DECODE_PIXELS
  const lang = route.params.lang === 'ja' ? 'ja' : 'zh'
  return {
    url: oversized ? thumb : url,
    thumb,
    name: imageCommentText(comment, lang) || 'milet',
  }
}

async function fetchAlbums(target: number) {
  const request = (pinned: 0 | 1, number: number) =>
    axiosInstance.get<GalleryListResponse>(`${apiRoutes.miletGallery}/${pinned}/${number}`)
  // 置顶相册单独一个接口，只在第一页合并进来
  const responses = await Promise.all([
    ...(target === 1 ? [request(1, 1)] : []),
    request(0, target),
  ])
  if (responses.some((response) => response.code !== 200)) throw new Error('ALBUMS_FAILED')
  const lang = route.params.lang === 'ja' ? 'ja' : 'zh'
  const items = responses
    .flatMap((response) => response.data || [])
    .map((album) => ({
      id: album.galleryId,
      title:
        album.description.find((item) => item.lang.startsWith(lang))?.title ||
        album.description[0]?.title ||
        album.galleryId,
      count: album.imgCount,
      cover: buildStaticAssetUrl(
        album.coverUrlAccess || album.coverUrl,
        resolveStaticImageStorage(album),
      ),
    }))
  return { items, maxPage: responses[responses.length - 1].maxPage || 1 }
}

async function fetchImages(target: number) {
  if (mode.value === 'album') {
    const result = await fetchMiletGalleryPage(albumId, target)
    return {
      items: result.images.map((image) =>
        toAlbumImage(
          image.link,
          image.prelink,
          image.comment,
          image.w || image.weight,
          image.h || image.height,
        ),
      ),
      maxPage: result.maxPage,
    }
  }
  const result = await searchMiletImages({ query: activeQuery, page: target })
  if (result.code !== 200) throw new Error('SEARCH_FAILED')
  return {
    items: result.data.map((image) =>
      toAlbumImage(
        buildStaticAssetUrl(image.urlOriginal),
        buildStaticAssetUrl(image.urlWebp || image.urlOriginal),
        image.comment,
        image.width,
        image.height,
      ),
    ),
    maxPage: result.maxPage,
  }
}

async function load(target: number) {
  const current = ++generation
  page.value = target
  loading.value = true
  failed.value = false
  try {
    if (mode.value === 'albums') {
      const result = await fetchAlbums(target)
      if (current !== generation) return
      albums.value.push(...result.items)
      maxPage.value = result.maxPage
      albumPages = { page: target, maxPage: result.maxPage }
    } else {
      const result = await fetchImages(target)
      if (current !== generation) return
      images.value.push(...result.items)
      maxPage.value = result.maxPage
    }
  } catch {
    if (current === generation) failed.value = true
  } finally {
    if (current === generation) loading.value = false
  }
}

function openAlbum(id: string) {
  albumId = id
  mode.value = 'album'
  images.value = []
  maxPage.value = 1
  void load(1)
}

function search() {
  const value = query.value.trim()
  if (imageSearchQueryLength(value) < MILET_IMAGE_SEARCH_MIN_LENGTH) return
  activeQuery = value
  mode.value = 'search'
  images.value = []
  maxPage.value = 1
  void load(1)
}

function showAlbums() {
  generation += 1
  mode.value = 'albums'
  loading.value = false
  failed.value = false
  page.value = albumPages.page
  maxPage.value = albumPages.maxPage
  if (!albums.value.length) void load(1)
}

onMounted(() => void load(1))
onUnmounted(() => {
  generation += 1
})
</script>
