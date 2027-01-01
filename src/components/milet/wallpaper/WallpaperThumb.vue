<template>
  <canvas ref="canvasRef" class="h-full w-full"></canvas>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

/** width、height 决定缩略图的比例，要和显示的格子一致 */
const props = withDefaults(
  defineProps<{
    source: HTMLCanvasElement
    contain?: boolean
    width?: number
    height?: number
  }>(),
  { contain: false, width: 112, height: 128 },
)
const canvasRef = ref<HTMLCanvasElement | null>(null)

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const { source, width, height } = props
  const scales = [width / source.width, height / source.height]
  const scale = props.contain ? Math.min(...scales) : Math.max(...scales)
  canvas.width = width
  canvas.height = height
  canvas
    .getContext('2d')
    ?.drawImage(
      source,
      (width - source.width * scale) / 2,
      (height - source.height * scale) / 2,
      source.width * scale,
      source.height * scale,
    )
}

onMounted(draw)
watch(() => props.source, draw)
</script>
