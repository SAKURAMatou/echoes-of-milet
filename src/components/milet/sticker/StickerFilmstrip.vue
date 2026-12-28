<template>
  <div class="overflow-hidden bg-echo-night-water-deep" aria-hidden="true">
    <canvas ref="canvasRef" class="block h-full w-full"></canvas>
    <!-- iPhone 只给页面上的播放器解码，所以不能放在页面外 -->
    <video
      ref="videoRef"
      muted
      playsinline
      preload="auto"
      class="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
      tabindex="-1"
    ></video>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { openVideo, seekVideo } from '@/composables/sticker/videoClip'
import { context2d } from '@/composables/wallpaper/photoSource'

/** 胶片格数和每格的像素尺寸 */
const CELLS = 8
const CELL_WIDTH = 160
const CELL_HEIGHT = 112
/** 连续移动时等停下来再取图，毫秒 */
const SETTLE = 160

const props = defineProps<{ url: string; from: number; span: number }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const videoRef = ref<HTMLVideoElement | null>(null)
let ready = false
/** 每次重画加一，旧的一轮看到数字变了就停下 */
let round = 0
let timer = 0

/** 逐格取图，取到一格画一格；取不到时留空，不影响选片段 */
async function draw() {
  const [video, canvas] = [videoRef.value, canvasRef.value]
  if (!ready || !video || !canvas) return
  const current = (round += 1)
  const context = context2d(canvas)
  context.clearRect(0, 0, canvas.width, canvas.height)
  const { videoWidth, videoHeight } = video
  const scale = Math.max(CELL_WIDTH / videoWidth, CELL_HEIGHT / videoHeight)
  const [width, height] = [CELL_WIDTH / scale, CELL_HEIGHT / scale]
  try {
    for (let cell = 0; cell < CELLS; cell += 1) {
      await seekVideo(video, props.from + ((cell + 0.5) / CELLS) * props.span)
      if (current !== round) return
      const [x, y] = [(videoWidth - width) / 2, (videoHeight - height) / 2]
      context.drawImage(video, x, y, width, height, cell * CELL_WIDTH, 0, CELL_WIDTH, CELL_HEIGHT)
    }
  } catch {
    // 胶片只是辅助，失败就停在这里
  }
}

watch(
  () => [props.from, props.span],
  () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void draw(), SETTLE)
  },
)

onMounted(async () => {
  const canvas = canvasRef.value!
  canvas.width = CELLS * CELL_WIDTH
  canvas.height = CELL_HEIGHT
  try {
    await openVideo(videoRef.value!, props.url)
    ready = true
    await draw()
  } catch {
    // 同上
  }
})

onBeforeUnmount(() => {
  window.clearTimeout(timer)
  round += 1
  ready = false
  const video = videoRef.value
  video?.removeAttribute('src')
  video?.load()
})
</script>
