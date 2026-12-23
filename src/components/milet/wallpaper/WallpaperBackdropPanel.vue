<template>
  <fieldset class="grid gap-3">
    <legend class="mb-2 text-[0.86rem]">{{ text.backdrop }}</legend>
    <div class="flex flex-wrap items-center gap-2">
      <button
        v-for="item in allowTiles ? MODES : MODES.slice(0, 3)"
        :key="item"
        type="button"
        :class="chip(settings.backdropMode === item)"
        :aria-pressed="settings.backdropMode === item"
        @click="settings.backdropMode = item"
      >
        {{ text.backdropModes[item] }}
      </button>
    </div>
    <template v-if="settings.backdropMode === 'photo'">
      <WallpaperSlider v-model="settings.backdropBlur" :label="text.backdropBlur" :min="15" />
      <WallpaperSlider v-model="settings.backdropDim" :label="text.backdropDim" />
      <button
        v-if="photos.length > 1 && active"
        type="button"
        :class="chip()"
        :disabled="backdropPhotoOf(photos, settings)?.id === active.id"
        @click="settings.backdropPhoto = active.id"
      >
        {{ text.backdropSource }}
      </button>
    </template>
    <template v-else-if="settings.backdropMode === 'tiles'">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" :class="chip()" :disabled="blocked" @click="fileInputRef?.click()">
          {{ text.tiles.upload }}
        </button>
        <button type="button" :class="chip()" :disabled="blocked" @click="$emit('add-album')">
          {{ text.addAlbum }}
        </button>
        <button
          v-if="photos.length"
          type="button"
          :class="chip()"
          :disabled="blocked || !freshPhotos.length"
          @click="usePhotos"
        >
          {{ text.tiles.usePhotos }}
        </button>
        <input
          ref="fileInputRef"
          type="file"
          class="hidden"
          multiple
          accept="image/jpeg,image/png,image/webp"
          @change="onFiles"
        />
      </div>
      <p class="text-[0.8rem] leading-relaxed text-echo-muted" role="status">
        {{
          loading
            ? text.tiles.loading
            : fillText(text.tiles.note, { count: tiles.length, max: MAX_TILES })
        }}
      </p>
      <template v-if="tiles.length">
        <div class="flex max-h-40 flex-wrap gap-1.5 overflow-auto">
          <button
            v-for="tile in tiles"
            :key="tile.id"
            type="button"
            class="group relative h-12 w-11 cursor-pointer overflow-hidden rounded"
            :aria-label="`${text.remove} ${tile.name}`"
            :title="`${text.remove} ${tile.name}`"
            @click="tiles = tiles.filter((item) => item !== tile)"
          >
            <WallpaperThumb :source="tile.source" />
            <span
              class="absolute inset-0 grid place-items-center bg-echo-navy/60 text-lg text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
              aria-hidden="true"
              >×</span
            >
          </button>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" :class="chip()" @click="settings.tileSeed += 1">
            {{ text.tiles.shuffle }}
          </button>
          <button type="button" :class="chip()" @click="tiles = []">{{ text.tiles.clear }}</button>
        </div>
        <div class="grid grid-cols-2 gap-x-5 gap-y-2">
          <WallpaperSlider
            v-model="settings.tileCount"
            :label="text.tiles.count"
            :min="6"
            :max="80"
          />
          <WallpaperSlider v-model="settings.tileOverlap" :label="text.tiles.overlap" />
          <WallpaperSlider v-model="settings.tileDim" :label="text.backdropDim" />
          <WallpaperSlider v-model="settings.tileSaturation" :label="text.saturation" :min="-100" />
          <WallpaperSlider
            v-model="settings.tileGap"
            :label="text.gap"
            :max="4"
            :step="0.1"
            suffix="%"
          />
        </div>
        <div class="flex items-end gap-3">
          <WallpaperSlider
            v-model="settings.tileTintAmount"
            class="flex-1"
            :label="text.tiles.tint"
          />
          <input
            v-model="settings.tileTint"
            type="color"
            class="h-11 w-14 cursor-pointer"
            :aria-label="text.layer.tintColor"
          />
        </div>
      </template>
    </template>
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <input
          v-model="settings.backdrop"
          type="color"
          class="h-11 w-14 cursor-pointer"
          :aria-label="text.color"
        />
        <input
          v-if="settings.backdropMode === 'gradient'"
          v-model="settings.backdrop2"
          type="color"
          class="h-11 w-14 cursor-pointer"
          :aria-label="text.gradientTo"
        />
        <button v-if="active" type="button" :class="chip()" @click="pick">
          {{ text.backdropPick }}
        </button>
      </div>
      <WallpaperSlider
        v-if="settings.backdropMode === 'gradient'"
        v-model="settings.backdropAngle"
        :label="text.backdropAngle"
        :max="360"
        suffix="°"
      />
    </template>
    <slot />
  </fieldset>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { tileIdOf } from '@/composables/wallpaper/design'
import { backdropPhotoOf } from '@/composables/wallpaper/composeWallpaper'
import { photoCornerColors } from '@/composables/wallpaper/photoSource'
import { createTileFromPhoto, MAX_TILES } from '@/composables/wallpaper/tiles'
import type {
  WallpaperPhoto,
  WallpaperSettings,
  WallpaperTile,
} from '@/composables/wallpaper/types'
import WallpaperSlider from './WallpaperSlider.vue'
import WallpaperThumb from './WallpaperThumb.vue'

const MODES = ['color', 'gradient', 'photo', 'tiles'] as const

const props = defineProps<{
  photos: WallpaperPhoto[]
  active: WallpaperPhoto | undefined
  /** 多图铺底只在自由图层里提供 */
  allowTiles: boolean
  loading: boolean
}>()
const emit = defineEmits<{ 'add-files': [files: File[]]; 'add-album': [] }>()
/** 与主页面共用同一份设置，直接修改 */
const settings = defineModel<WallpaperSettings>('settings', { required: true })
const tiles = defineModel<WallpaperTile[]>('tiles', { required: true })
const text = useWallpaperText()
const fileInputRef = ref<HTMLInputElement | null>(null)

const blocked = computed(() => props.loading || tiles.value.length >= MAX_TILES)
const freshPhotos = computed(() =>
  props.photos.filter((photo) => !tiles.value.some((tile) => tile.id === tileIdOf(photo))),
)

function usePhotos() {
  tiles.value = [...tiles.value, ...freshPhotos.value.map(createTileFromPhoto)].slice(0, MAX_TILES)
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files || [])]
  input.value = ''
  if (files.length) emit('add-files', files)
}

function chip(selected = false) {
  return [
    'min-h-11 cursor-pointer rounded-full border px-4 text-[0.86rem] font-bold disabled:cursor-not-allowed disabled:opacity-40',
    selected
      ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
      : 'border-echo-line bg-white hover:border-echo-teal',
  ]
}

/** 照片背景边缘的颜色最容易与照片相融 */
function pick() {
  if (!props.active) return
  const [from, to] = photoCornerColors(props.active)
  settings.value.backdrop = from
  settings.value.backdrop2 = to
}
</script>
