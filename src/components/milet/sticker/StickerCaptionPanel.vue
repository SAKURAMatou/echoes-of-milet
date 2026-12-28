<template>
  <div class="grid gap-4">
    <label class="grid gap-1.5 text-[0.86rem]">
      {{ text.caption.label }}
      <textarea
        :value="caption.text"
        rows="2"
        :maxlength="MAX_CAPTION_LENGTH"
        :placeholder="text.caption.placeholder"
        class="resize-none rounded-control border border-echo-line bg-white px-3 py-2 text-base"
        @input="onInput"
      ></textarea>
    </label>
    <div class="flex flex-wrap gap-2" role="group" :aria-label="text.caption.phrasesLabel">
      <StickerChip
        v-for="phrase in text.caption.phrases"
        :key="phrase"
        :active="caption.text === phrase"
        @click="caption.text = caption.text === phrase ? '' : phrase"
      >
        {{ phrase }}
      </StickerChip>
    </div>
    <div class="grid gap-1.5">
      <p class="text-[0.86rem]">{{ text.caption.font }}</p>
      <WallpaperSegmented v-model="caption.font" :label="text.caption.font" :items="fonts" />
    </div>
    <div>
      <p class="text-[0.86rem]">{{ text.caption.styles }}</p>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <StickerSwatch
          v-for="([color, stroke], index) in CAPTION_COLORS"
          :key="index"
          :fill="stroke"
          :ink="color"
          :label="fillText(text.caption.styleNo, { no: index + 1 })"
          :active="caption.color === color && caption.stroke === stroke"
          @click="Object.assign(caption, { color, stroke })"
        />
        <input
          v-model="caption.color"
          type="color"
          class="h-11 w-12 cursor-pointer"
          :aria-label="text.caption.color"
          :title="text.caption.color"
        />
        <input
          v-model="caption.stroke"
          type="color"
          class="h-11 w-12 cursor-pointer"
          :aria-label="text.caption.stroke"
          :title="text.caption.stroke"
        />
      </div>
    </div>
    <WallpaperSlider v-model="caption.size" :label="text.caption.size" :min="8" :max="36" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { CAPTION_COLORS } from '@/composables/sticker/palette'
import {
  MAX_CAPTION_LENGTH,
  type StickerCaption,
  type StickerFont,
} from '@/composables/sticker/types'
import StickerChip from './StickerChip.vue'
import StickerSwatch from './StickerSwatch.vue'

/** 直接修改传入的文字设置 */
const props = defineProps<{ caption: StickerCaption }>()

const text = useStickerText()
const fonts = computed(() =>
  (['sans', 'hand', 'display'] as StickerFont[]).map((id) => ({
    id,
    label: text.value.caption.fonts[id],
  })),
)

/** 最多两行，多余的换行去掉 */
function onInput(event: Event) {
  const field = event.target as HTMLTextAreaElement
  const [first, ...rest] = field.value.split('\n')
  const next = rest.length ? `${first}\n${rest.join('')}` : first
  if (next !== field.value) field.value = next
  props.caption.text = next
}
</script>
