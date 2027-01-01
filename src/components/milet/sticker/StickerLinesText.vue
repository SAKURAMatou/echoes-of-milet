<template>
  <div class="grid gap-4">
    <p class="text-[0.8rem] text-echo-muted">{{ text.lines.writeHint }}</p>
    <label
      v-for="(shot, index) in source.shots.value"
      :key="shot.id"
      class="grid gap-1.5 text-[0.86rem]"
    >
      {{ fillText(text.lines.write, { no: index + 1 }) }}
      <input
        v-model="shot.caption.text"
        type="text"
        autocomplete="off"
        :maxlength="MAX_CAPTION_LENGTH"
        class="h-11 min-w-0 rounded-control border border-echo-line bg-white px-3 text-base"
        @focus="source.selectedId.value = shot.id"
      />
    </label>
    <template v-if="source.written.value">
      <div>
        <p class="text-[0.86rem]">{{ text.lines.style }}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <StickerSwatch
            v-for="([color, stroke], index) in CAPTION_COLORS"
            :key="index"
            :fill="stroke"
            :ink="color"
            :label="fillText(text.caption.styleNo, { no: index + 1 })"
            :active="source.style.color === color && source.style.stroke === stroke"
            @click="Object.assign(source.style, { color, stroke })"
          />
        </div>
      </div>
      <WallpaperSlider v-model="source.style.size" :label="text.lines.size" :min="20" :max="90" />
      <slot />
    </template>
  </div>
</template>

<script setup lang="ts">
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { CAPTION_COLORS } from '@/composables/sticker/palette'
import { MAX_CAPTION_LENGTH } from '@/composables/sticker/types'
import type { StickerLines } from '@/composables/sticker/useStickerLines'
import StickerSwatch from './StickerSwatch.vue'

defineProps<{ source: StickerLines }>()
const text = useStickerText()
</script>
