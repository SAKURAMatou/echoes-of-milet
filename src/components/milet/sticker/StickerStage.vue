<template>
  <div>
    <div
      ref="boxRef"
      class="relative aspect-square w-full touch-none select-none overflow-hidden rounded-lg border border-echo-line-soft"
      :class="[
        backdrop === 'dark' ? 'bg-echo-night-sky-top' : 'bg-white',
        backdrop === 'checker' && 'sticker-checker',
        frames.length && (grabbing ? 'cursor-grabbing' : 'cursor-grab'),
      ]"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @wheel="onWheel"
    >
      <canvas
        ref="canvasRef"
        class="h-full w-full"
        role="img"
        :aria-label="text.stage.label"
      ></canvas>
      <slot />
    </div>
    <div v-if="frames.length > 1" class="mt-2 flex items-center gap-2">
      <button
        type="button"
        class="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-echo-line-soft bg-white text-echo-teal-deep hover:border-echo-teal"
        :aria-label="playing ? text.stage.pause : text.stage.play"
        @click="toggle"
      >
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
          <path :d="playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'" />
        </svg>
      </button>
      <input
        type="range"
        class="h-11 min-w-0 flex-1 cursor-pointer accent-echo-teal"
        min="0"
        :max="frames.length - 1"
        :value="current"
        :aria-label="text.stage.frame"
        @input="scrub"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useStickerText } from '@/composables/lang/sticker'
import { captionBox, type CaptionLayout } from '@/composables/sticker/caption'
import { StickerRenderer } from '@/composables/sticker/renderSticker'
import { stepAt } from '@/composables/sticker/timeline'
import type { StickerFrame, StickerLook } from '@/composables/sticker/types'
import { context2d } from '@/composables/wallpaper/photoSource'

/** 预览按两倍成品尺寸画，高分屏上也清楚 */
const PREVIEW_SIZE = 480

const props = defineProps<{
  frames: StickerFrame[]
  look: StickerLook
  layout: CaptionLayout | null
  backdrop: 'checker' | 'light' | 'dark'
}>()
const emit = defineEmits<{
  move: [dx: number, dy: number]
  zoom: [factor: number, point: { x: number; y: number }]
  moveCaption: [dx: number, dy: number]
}>()
/** 当前显示的是第几帧；保存静态图时用它 */
const current = defineModel<number>('current', { required: true })

const text = useStickerText()
const boxRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const playing = ref(true)
const delays = computed(() => props.frames.map(({ delay }) => delay))

let renderer: StickerRenderer | null = null
let request = 0
/** 播放到的时刻，毫秒 */
let elapsed = 0
let lastTick = 0

function paint() {
  const canvas = canvasRef.value
  if (!canvas || !renderer) return
  const context = context2d(canvas)
  const frame = props.frames[Math.min(current.value, props.frames.length - 1)]
  if (frame) renderer.draw(context, frame, props.look, props.layout)
  else context.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE)
}

function tick(now: number) {
  request = 0
  if (playing.value && props.frames.length > 1) {
    // 切走再回来时不补播中间的时间
    elapsed += Math.min(200, lastTick ? now - lastTick : 0)
    lastTick = now
    const next = stepAt(delays.value, elapsed)
    if (next !== current.value) {
      current.value = next
      paint()
    }
    schedule()
  } else lastTick = 0
}

function schedule() {
  if (!request) request = requestAnimationFrame(tick)
}

function toggle() {
  playing.value = !playing.value
  if (playing.value) schedule()
}

function scrub(event: Event) {
  playing.value = false
  current.value = Number((event.target as HTMLInputElement).value)
  elapsed = delays.value.slice(0, current.value).reduce((sum, delay) => sum + delay, 0)
  paint()
}

// 换了素材从头播；只改位置和样式时留在当前帧
watch(
  () => props.frames.length,
  (length) => {
    if (current.value >= length) {
      current.value = 0
      elapsed = 0
    }
  },
)
watch(
  () => [props.frames, props.look, props.layout],
  () => {
    paint()
    schedule()
  },
  { deep: true, flush: 'post' },
)

/* ---------- 拖动和缩放 ---------- */

const grabbing = ref(false)
const pointers = new Map<number, { x: number; y: number }>()
let target: 'picture' | 'caption' = 'picture'

function pointOf(event: MouseEvent) {
  const rect = boxRef.value!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  }
}

function onCaption(point: { x: number; y: number }) {
  if (!props.layout?.lines.some(Boolean)) return false
  const box = captionBox(props.look.caption, props.layout)
  return (
    point.x >= box.x &&
    point.x <= box.x + box.width &&
    point.y >= box.y &&
    point.y <= box.y + box.height
  )
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || !props.frames.length) return
  // 提示和按钮叠在预览上时，点它们不算拖动
  if ((event.target as HTMLElement).closest('button')) return
  boxRef.value?.setPointerCapture(event.pointerId)
  const point = pointOf(event)
  if (!pointers.size) target = onCaption(point) ? 'caption' : 'picture'
  pointers.set(event.pointerId, point)
  grabbing.value = true
}

function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  const point = pointOf(event)
  pointers.set(event.pointerId, point)
  if (pointers.size === 1) {
    const [dx, dy] = [point.x - previous.x, point.y - previous.y]
    if (target === 'caption') emit('moveCaption', dx, dy)
    else emit('move', dx, dy)
    return
  }
  const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
  const before = Math.hypot(previous.x - other.x, previous.y - other.y)
  const after = Math.hypot(point.x - other.x, point.y - other.y)
  emit('move', (point.x - previous.x) / 2, (point.y - previous.y) / 2)
  if (before > 0.01) {
    emit('zoom', after / before, { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 })
  }
}

function onPointerEnd(event: PointerEvent) {
  pointers.delete(event.pointerId)
  grabbing.value = pointers.size > 0
}

function onWheel(event: WheelEvent) {
  if (!props.frames.length) return
  event.preventDefault()
  emit('zoom', Math.exp(-event.deltaY * 0.0015), pointOf(event))
}

onMounted(() => {
  const canvas = canvasRef.value!
  canvas.width = canvas.height = PREVIEW_SIZE
  renderer = new StickerRenderer(PREVIEW_SIZE)
  playing.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  paint()
  schedule()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(request)
  renderer?.release()
  renderer = null
})
</script>

<style scoped>
/* 棋盘格表示透明 */
.sticker-checker {
  background-image: conic-gradient(
    var(--color-echo-line-soft) 25%,
    transparent 0 50%,
    var(--color-echo-line-soft) 0 75%,
    transparent 0
  );
  background-size: 20px 20px;
}
</style>
