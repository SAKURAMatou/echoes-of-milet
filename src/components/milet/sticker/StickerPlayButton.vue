<template>
  <button
    type="button"
    class="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-echo-line-soft bg-white text-echo-teal-deep hover:border-echo-teal disabled:cursor-not-allowed disabled:opacity-40"
    :aria-label="playing ? text.stage.pause : text.stage.play"
  >
    <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
      <path :d="playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { useStickerText } from '@/composables/lang/sticker'

defineProps<{ playing: boolean }>()
const text = useStickerText()
</script>
