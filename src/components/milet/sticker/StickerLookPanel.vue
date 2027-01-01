<template>
  <div class="grid gap-4">
    <div v-if="ratioReady" class="grid gap-1.5">
      <p class="text-[0.86rem]">{{ text.look.ratio }}</p>
      <WallpaperSegmented v-model="ratio" :label="text.look.ratio" :items="ratios" />
    </div>
    <slot />
    <div>
      <p class="text-[0.86rem]">{{ text.look.background }}</p>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <StickerSwatch
          v-for="(color, index) in BACKGROUNDS"
          :key="index"
          :fill="color"
          :label="color ? fillText(text.look.backgroundNo, { no: index }) : text.look.transparent"
          :active="look.background === color"
          @click="look.background = color"
        />
        <input
          type="color"
          class="h-11 w-12 cursor-pointer"
          :value="look.background ?? '#ffffff'"
          :aria-label="text.look.customColor"
          :title="text.look.customColor"
          @input="look.background = ($event.target as HTMLInputElement).value"
        />
      </div>
    </div>
    <WallpaperSlider v-model="look.outline" :label="text.look.outline" :max="40" />
    <WallpaperSlider
      :model-value="Math.round(placement.zoom * 100)"
      :label="text.look.zoom"
      :min="MIN_ZOOM * 100"
      :max="MAX_ZOOM * 100"
      suffix="%"
      @update:model-value="zoomPlacement(placement, $event / 100 / placement.zoom)"
    />
    <div class="flex flex-wrap items-center gap-3">
      <StickerChip :active="false" @click="$emit('reset')">{{ text.look.reset }}</StickerChip>
      <p class="min-w-0 flex-1 basis-52 text-[0.78rem] leading-relaxed text-echo-muted">
        {{ text.look.hint }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { MAX_ZOOM, MIN_ZOOM, zoomPlacement } from '@/composables/sticker/framing'
import { BACKGROUNDS } from '@/composables/sticker/palette'
import type { StickerLook, StickerPlacement, StickerRatio } from '@/composables/sticker/types'
import StickerChip from './StickerChip.vue'
import StickerSwatch from './StickerSwatch.vue'

/** 直接修改传入的画面设置和位置 */
defineProps<{
  look: Omit<StickerLook, 'captions' | 'mark'>
  placement: StickerPlacement
  /** 素材有自己的比例时才能选 */
  ratioReady: boolean
}>()
const ratio = defineModel<StickerRatio>('ratio', { required: true })
defineEmits<{ reset: [] }>()

const text = useStickerText()
const ratios = computed(() =>
  (['square', 'original'] as StickerRatio[]).map((id) => ({
    id,
    label: text.value.look.ratios[id],
  })),
)
</script>
