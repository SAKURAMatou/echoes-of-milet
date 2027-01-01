<template>
  <!-- 透明用一条斜线表示 -->
  <button
    type="button"
    class="relative grid h-11 w-11 cursor-pointer place-items-center overflow-hidden rounded-control border text-[1.05rem] font-black"
    :class="
      active ? 'border-white ring-3 ring-echo-teal' : 'border-echo-line hover:border-echo-teal'
    "
    :style="{ background: fill ?? '#ffffff', color: ink }"
    :aria-pressed="active"
    :aria-label="label"
    :title="label"
  >
    <span v-if="ink" aria-hidden="true">あ</span>
    <svg
      v-else-if="!fill"
      viewBox="0 0 44 44"
      class="absolute inset-0 stroke-echo-rose"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="M4 40 40 4" />
    </svg>
  </button>
</template>

<script setup lang="ts">
/** 颜色方块；传 ink 时显示一个示例字，用来选文字配色 */
defineProps<{ fill: string | null; ink?: string; label: string; active: boolean }>()
</script>
