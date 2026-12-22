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
      <input
        v-if="sticker.gradient"
        v-model="sticker.color2"
        type="color"
        class="h-11 w-14 cursor-pointer"
        :aria-label="text.gradientTo"
      />
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-[0.86rem]">
        <input v-model="sticker.gradient" type="checkbox" class="h-5 w-5 accent-echo-teal" />
        {{ text.sticker.gradient }}
      </label>
    </div>
    <p
      v-if="sticker.font === 'script' || sticker.font === 'formal'"
      class="text-[0.8rem] text-echo-muted"
    >
      {{ text.sticker.scriptNote }}
    </p>
    <WallpaperSlider
      v-model="sticker.spacing"
      :label="text.sticker.spacing"
      :max="120"
      suffix="%"
    />
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { renderStickerText } from '@/composables/wallpaper/stickerText'
import type { WallpaperSticker, WallpaperStickerFont } from '@/composables/wallpaper/types'
import WallpaperSlider from './WallpaperSlider.vue'

const FONTS: WallpaperStickerFont[] = ['script', 'formal', 'display', 'hand', 'sans']

/** 直接修改传入的文字图层，并在内容变化后重新生成图片 */
const props = defineProps<{ sticker: WallpaperSticker }>()
const text = useWallpaperText()

let generation = 0
watch(
  () => {
    const item = props.sticker
    return [
      item.id,
      item.text,
      item.font,
      item.color,
      item.gradient,
      item.color2,
      item.spacing,
    ].join('\u0000')
  },
  async (next, previous) => {
    const owner = (key: string) => key.split('\u0000')[0]
    const current = ++generation
    const item = props.sticker
    // 只是切换选中的图层时不用重画
    if (owner(next) !== owner(previous)) return
    const source = await renderStickerText(item)
    if (current === generation) item.source = source
  },
)
</script>
