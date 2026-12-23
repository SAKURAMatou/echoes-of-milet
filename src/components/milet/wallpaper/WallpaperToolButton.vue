<template>
  <button
    type="button"
    class="flex min-w-0 cursor-pointer items-center justify-center rounded-control border font-bold leading-tight disabled:cursor-not-allowed disabled:opacity-40"
    :class="[
      row
        ? 'min-h-11 gap-1.5 px-2 text-[0.8rem]'
        : 'min-h-16 flex-col gap-1 px-1 py-2 text-[0.74rem]',
      active
        ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
        : 'border-echo-line-soft bg-white text-echo-text enabled:hover:border-echo-teal',
    ]"
  >
    <WallpaperIcon
      :name="icon"
      class="h-5 w-5 shrink-0"
      :class="active ? '' : 'text-echo-teal-deep'"
    />
    <span class="min-w-0 text-center [text-wrap:balance]">{{ label }}</span>
  </button>
</template>

<script setup lang="ts">
import WallpaperIcon, { type WallpaperIconName } from './WallpaperIcon.vue'

/** 图标加文字的操作按钮；row 为左右排列，默认上下排列 */
defineProps<{ icon: WallpaperIconName; label: string; active?: boolean; row?: boolean }>()
</script>
