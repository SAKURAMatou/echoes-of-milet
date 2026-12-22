<template>
  <div class="grid gap-3">
    <div class="flex items-end gap-3">
      <WallpaperSlider v-model="sticker.outline" class="flex-1" :label="text.sticker.outline" />
      <input
        v-model="sticker.outlineColor"
        type="color"
        class="h-11 w-14 cursor-pointer"
        :aria-label="text.sticker.outlineColor"
      />
    </div>
    <WallpaperSlider
      v-if="sticker.outline"
      v-model="sticker.outlineSoft"
      :label="text.sticker.outlineSoft"
    />
  </div>
</template>

<script setup lang="ts">
import { useWallpaperText } from '@/composables/lang/wallpaper'
import type { WallpaperSticker } from '@/composables/wallpaper/types'
import WallpaperSlider from './WallpaperSlider.vue'

/** 直接修改传入图层的描边设置 */
defineProps<{ sticker: WallpaperSticker }>()
const text = useWallpaperText()
</script>
