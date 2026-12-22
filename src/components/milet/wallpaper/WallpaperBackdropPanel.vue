<template>
  <fieldset class="grid gap-3">
    <legend class="mb-2 text-[0.86rem]">{{ text.backdrop }}</legend>
    <div class="flex flex-wrap items-center gap-2">
      <button
        v-for="item in MODES"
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
import { useWallpaperText } from '@/composables/lang/wallpaper'
import { backdropPhotoOf } from '@/composables/wallpaper/composeWallpaper'
import { photoCornerColors } from '@/composables/wallpaper/photoSource'
import type { WallpaperPhoto, WallpaperSettings } from '@/composables/wallpaper/types'
import WallpaperSlider from './WallpaperSlider.vue'

const MODES = ['color', 'gradient', 'photo'] as const

const props = defineProps<{ photos: WallpaperPhoto[]; active: WallpaperPhoto | undefined }>()
/** 与主页面共用同一份设置，直接修改 */
const settings = defineModel<WallpaperSettings>('settings', { required: true })
const text = useWallpaperText()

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
