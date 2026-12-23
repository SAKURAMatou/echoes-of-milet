<template>
  <div class="grid gap-2 rounded-control bg-echo-paper p-3 text-[0.84rem]" role="status">
    <strong>
      {{ photos ? fillText(text.designs.missing, { count: photos }) : text.designs.almost }}
    </strong>
    <ul class="grid gap-1 leading-relaxed text-echo-muted">
      <li v-if="photos">{{ text.designs.fillNote }}</li>
      <li v-if="images">{{ fillText(text.designs.missingImages, { count: images }) }}</li>
      <li v-if="tiles">{{ fillText(text.designs.missingTiles, { count: tiles }) }}</li>
      <li v-if="texture">{{ text.designs.missingTexture }}</li>
    </ul>
    <div class="flex flex-wrap items-center gap-2">
      <WallpaperToolButton
        v-if="photos && canChoose"
        row
        class="px-3.5"
        icon="photo"
        :label="text.choosePhotos"
        :disabled="loading"
        @click="$emit('choose')"
      />
      <button
        type="button"
        class="min-h-11 cursor-pointer px-2 text-[0.8rem] font-bold text-echo-teal-deep hover:underline"
        @click="$emit('finish')"
      >
        {{ text.designs.finish }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import WallpaperToolButton from './WallpaperToolButton.vue'

/** 套用设计后，提示还差哪些图 */
defineProps<{
  photos: number
  images: number
  tiles: number
  texture: boolean
  loading: boolean
  /** “照片”页里已经有上传按钮，不重复显示 */
  canChoose: boolean
}>()
defineEmits<{ choose: []; finish: [] }>()
const text = useWallpaperText()
</script>
