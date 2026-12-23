<template>
  <canvas ref="canvasRef" class="h-full w-full"></canvas>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

const WIDTH = 112
const HEIGHT = 128

const props = withDefaults(defineProps<{ source: HTMLCanvasElement; contain?: boolean }>(), {
  contain: false,
})
const canvasRef = ref<HTMLCanvasElement | null>(null)

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const { source } = props
  const scales = [WIDTH / source.width, HEIGHT / source.height]
  const scale = props.contain ? Math.min(...scales) : Math.max(...scales)
  canvas.width = WIDTH
  canvas.height = HEIGHT
  canvas
    .getContext('2d')
    ?.drawImage(
      source,
      (WIDTH - source.width * scale) / 2,
      (HEIGHT - source.height * scale) / 2,
      source.width * scale,
      source.height * scale,
    )
}

onMounted(draw)
watch(() => props.source, draw)
</script>
