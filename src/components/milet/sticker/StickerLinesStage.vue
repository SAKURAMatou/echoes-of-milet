<template>
  <div
    class="max-h-[46dvh] overflow-y-auto rounded-lg border border-echo-line-soft bg-echo-mist lg:max-h-[62dvh]"
    tabindex="0"
    role="group"
    :aria-label="text.lines.stage"
  >
    <canvas v-show="source.shots.value.length" ref="canvasRef" class="block h-auto w-full"></canvas>
    <p
      v-if="!source.shots.value.length"
      class="grid aspect-square place-items-center p-4 text-center text-[0.86rem] font-bold text-echo-teal-deep"
    >
      {{ text.lines.empty }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import { useStickerText } from '@/composables/lang/sticker'
import type { StickerLines } from '@/composables/sticker/useStickerLines'

const PREVIEW_WIDTH = 640

const props = defineProps<{ source: StickerLines; mark: string }>()
const text = useStickerText()
const canvasRef = ref<HTMLCanvasElement | null>(null)

function paint() {
  const { shots, draw } = props.source
  if (canvasRef.value && shots.value.length) draw(canvasRef.value, props.mark, PREVIEW_WIDTH)
}

watch(
  () => [
    props.source.shots.value,
    props.source.band.value,
    props.source.style,
    [...props.source.layouts],
    props.mark,
  ],
  paint,
  { deep: true, flush: 'post' },
)
onMounted(paint)
</script>
