<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden">
    <!-- 渐隐、混合后的占位色块可能看不清，用虚线标出范围 -->
    <span
      v-for="frame in frames"
      :key="frame.id"
      class="absolute border border-dashed border-echo-navy/55 outline-1 outline-dashed outline-white/70"
      :style="frame.style"
      aria-hidden="true"
    ></span>
    <button
      v-for="sticker in waiting"
      :key="sticker.id"
      type="button"
      class="pointer-events-auto absolute grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-echo-navy/20 bg-white/90 text-echo-teal-deep shadow-md hover:bg-white"
      :style="{ left: `${place(sticker.x)}%`, top: `${place(sticker.y)}%` }"
      :aria-label="`${text.designs.fill} ${sticker.name}`"
      :title="text.designs.fill"
      @click="$emit('fill', sticker)"
    >
      <WallpaperIcon name="plus" class="h-5 w-5" />
      <span
        class="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[0.72rem] font-bold leading-tight text-echo-text"
        aria-hidden="true"
      >
        {{ sticker.name }}
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { stickerBox } from '@/composables/wallpaper/stickers'
import type { WallpaperSticker } from '@/composables/wallpaper/types'
import WallpaperIcon from './WallpaperIcon.vue'

const props = defineProps<{
  stickers: WallpaperSticker[]
  /** 画面在屏幕上的大小 */
  width: number
  height: number
  busy: boolean
}>()
defineEmits<{ fill: [sticker: WallpaperSticker] }>()
const text = useWallpaperText()

/** 已经有照片、正在抠图的先不显示加号 */
const waiting = computed(() =>
  props.stickers.filter((item) => item.slot && item.visible && !(props.busy && item.photoId)),
)
const frames = computed(() =>
  waiting.value
    .filter(({ kind }) => kind !== 'subject')
    .map((sticker) => {
      const box = stickerBox(sticker, props.width, props.height)
      return {
        id: sticker.id,
        style: {
          left: `${box.x - box.width / 2}px`,
          top: `${box.y - box.height / 2}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
          transform: `rotate(${sticker.rotation}deg)`,
        },
      }
    }),
)
/** 中心在画面外的图层，按钮仍留在画面里 */
const place = (value: number) => Math.min(94, Math.max(6, value * 100))
</script>
