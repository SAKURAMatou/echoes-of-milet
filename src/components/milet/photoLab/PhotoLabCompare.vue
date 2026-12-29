<template>
  <div
    ref="stageRef"
    class="relative h-full min-h-[18rem] w-full touch-none select-none overflow-hidden rounded-panel bg-echo-mist"
    :class="view.zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''"
    @wheel.prevent="onWheel"
    @pointerdown="startPan"
    @dblclick="reset"
  >
    <div class="absolute left-1/2 top-1/2" :style="pictureStyle">
      <canvas ref="afterRef" class="absolute inset-0 h-full w-full" />
      <canvas
        ref="beforeRef"
        class="absolute inset-0 h-full w-full"
        :style="{ clipPath: `inset(0 ${100 - split}% 0 0)` }"
      />
      <div
        class="absolute inset-y-0 w-0 border-l-2 border-white shadow-[0_0_4px_rgb(0_0_0/0.5)]"
        :style="{ left: `${split}%` }"
      />
    </div>
    <span class="absolute left-3 top-3 max-w-[45%] truncate" :class="tag">{{ beforeLabel }}</span>
    <span class="absolute right-3 top-3 max-w-[45%] truncate" :class="tag">{{ afterLabel }}</span>
    <div class="absolute bottom-3 right-3 flex items-center gap-1" @pointerdown.stop @dblclick.stop>
      <button type="button" :class="button" aria-label="缩小" @click="zoomBy(1 / 1.5)">－</button>
      <button type="button" :class="button" @click="reset">
        {{ Math.round(view.zoom * 100) }}%
      </button>
      <button type="button" :class="button" aria-label="放大" @click="zoomBy(1.5)">＋</button>
      <button type="button" :class="button" @click="toggleFull">全屏</button>
    </div>
    <input
      v-model.number="split"
      type="range"
      min="0"
      max="100"
      step="0.1"
      aria-label="左右对比的分界位置"
      class="absolute bottom-4 left-4 w-[min(45%,16rem)] cursor-pointer accent-echo-teal"
      @pointerdown.stop
      @dblclick.stop
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import { createAdjuster, type Adjust } from '@/composables/photoLab/adjust'

const props = defineProps<{
  before: ImageBitmap
  after: ImageBitmap
  beforeLabel: string
  afterLabel: string
  /** 只作用在右边 */
  adjust: Adjust
}>()

const tag = 'rounded-full bg-echo-navy/75 px-3 py-1 text-[0.76rem] text-white'
const button =
  'h-8 min-w-8 cursor-pointer rounded-full bg-white/90 px-2 text-[0.78rem] font-bold tabular-nums text-echo-text shadow-sm hover:bg-white'
const MAX_ZOOM = 16

const stageRef = ref<HTMLElement>()
const beforeRef = ref<HTMLCanvasElement>()
const afterRef = ref<HTMLCanvasElement>()
const split = ref(50)
const stage = reactive({ width: 0, height: 0 })
/** x、y 是画面中心偏离舞台中心的距离 */
const view = reactive({ zoom: 1, x: 0, y: 0 })

const fitted = computed(() => {
  const scale = Math.min(stage.width / props.after.width, stage.height / props.after.height)
  return { width: props.after.width * scale, height: props.after.height * scale }
})
const pictureStyle = computed(() => ({
  width: `${fitted.value.width * view.zoom}px`,
  height: `${fitted.value.height * view.zoom}px`,
  transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px)`,
}))

/** 画面不会被拖到看不见的地方 */
function clampView() {
  const limitX = Math.max(0, (fitted.value.width * view.zoom - stage.width) / 2)
  const limitY = Math.max(0, (fitted.value.height * view.zoom - stage.height) / 2)
  view.x = Math.min(limitX, Math.max(-limitX, view.x))
  view.y = Math.min(limitY, Math.max(-limitY, view.y))
}

function zoomBy(factor: number, x = 0, y = 0) {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom * factor))
  const change = zoom / view.zoom
  view.x = x - (x - view.x) * change
  view.y = y - (y - view.y) * change
  view.zoom = zoom
  clampView()
}

function onWheel(event: WheelEvent) {
  const box = stageRef.value.getBoundingClientRect()
  const x = event.clientX - box.left - box.width / 2
  const y = event.clientY - box.top - box.height / 2
  zoomBy(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0016)), x, y)
}

function reset() {
  Object.assign(view, { zoom: 1, x: 0, y: 0 })
}

/** 全屏时更容易看清细节；再按一次或按 Esc 退出 */
function toggleFull() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void stageRef.value.requestFullscreen()
}

/** 按在分界线附近是移动分界线，其他地方是拖动画面 */
function startPan(event: PointerEvent) {
  if (event.button !== 0) return
  const element = stageRef.value
  const box = beforeRef.value.getBoundingClientRect()
  const onLine = Math.abs(event.clientX - (box.left + (box.width * split.value) / 100)) < 16
  const start = { x: event.clientX - view.x, y: event.clientY - view.y }
  const move = (next: PointerEvent) => {
    if (onLine || view.zoom === 1) {
      split.value = Math.min(100, Math.max(0, ((next.clientX - box.left) / box.width) * 100))
      return
    }
    view.x = next.clientX - start.x
    view.y = next.clientY - start.y
    clampView()
  }
  const stop = () => {
    element.removeEventListener('pointermove', move)
    element.removeEventListener('pointerup', stop)
    element.removeEventListener('pointercancel', stop)
  }
  element.setPointerCapture(event.pointerId)
  element.addEventListener('pointermove', move)
  element.addEventListener('pointerup', stop)
  element.addEventListener('pointercancel', stop)
}

let adjuster: ReturnType<typeof createAdjuster> | null = null
let frame = 0
function render() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => adjuster?.render(props.adjust))
}
function drawBefore() {
  const canvas = beforeRef.value
  canvas.width = props.before.width
  canvas.height = props.before.height
  canvas.getContext('2d').drawImage(props.before, 0, 0)
}
function setAfter() {
  adjuster?.setPicture(props.after)
  adjuster?.render(props.adjust)
}

const observer =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(([{ contentRect }]) => {
        stage.width = contentRect.width
        stage.height = contentRect.height
        clampView()
      })
onMounted(() => {
  observer?.observe(stageRef.value)
  adjuster = createAdjuster(afterRef.value)
  drawBefore()
  setAfter()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
  adjuster?.dispose()
})
watch(() => props.before, drawBefore)
watch(() => props.after, setAfter)
watch(() => props.adjust, render, { deep: true })

/** 右边画面按原尺寸导出，包含快速调整 */
function toBlob(type: string, quality?: number) {
  adjuster.render(props.adjust)
  return new Promise<Blob | null>((resolve) => afterRef.value.toBlob(resolve, type, quality))
}
defineExpose({ toBlob })
</script>
