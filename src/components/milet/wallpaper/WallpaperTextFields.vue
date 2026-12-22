<template>
  <div class="grid gap-3">
    <label class="grid gap-1.5 text-[0.86rem]">
      {{ text.sticker.text }}
      <textarea
        v-model="sticker.text"
        rows="2"
        maxlength="60"
        class="rounded-control border border-echo-line bg-white px-3 py-2 text-base"
      ></textarea>
    </label>
    <div class="flex flex-wrap items-center gap-2">
      <button
        v-for="font in FONTS"
        :key="font"
        type="button"
        class="min-h-11 cursor-pointer rounded-full border px-4 text-[0.86rem] font-bold"
        :class="
          sticker.font === font
            ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
            : 'border-echo-line bg-white hover:border-echo-teal'
        "
        :aria-pressed="sticker.font === font"
        @click="sticker.font = font"
      >
        {{ text.sticker.fonts[font] }}
      </button>
      <input
        v-model="sticker.color"
        type="color"
        class="h-11 w-14 cursor-pointer"
        :aria-label="text.color"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { renderStickerText } from '@/composables/wallpaper/stickers'
import type { WallpaperSticker, WallpaperStickerFont } from '@/composables/wallpaper/types'

const FONTS: WallpaperStickerFont[] = ['display', 'hand', 'sans']

/** 直接修改传入的文字图层，并在内容变化后重新生成图片 */
const props = defineProps<{ sticker: WallpaperSticker }>()
const text = useWallpaperText()

let generation = 0
watch(
  () => {
    const item = props.sticker
    return [item.id, item.text, item.color, item.font] as const
  },
  async (next, previous) => {
    const current = ++generation
    const item = props.sticker
    // 只是切换选中的图层时不用重画
    if (next[0] !== previous[0]) return
    const source = await renderStickerText(item.text, item.color, item.font)
    if (current === generation) item.source = source
  },
)
</script>
