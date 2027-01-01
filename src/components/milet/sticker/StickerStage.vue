<template>
  <div>
    <div
      ref="boxRef"
      class="stage-box relative mx-auto touch-none select-none overflow-hidden rounded-lg border border-echo-line-soft"
      :style="{ '--aspect': shape.width / shape.height }"
      :class="[
        backdrop === 'dark' ? 'bg-echo-night-sky-top' : 'bg-white',
        backdrop === 'checker' && 'sticker-checker',
        frames.length && (grabbing ? 'cursor-grabbing' : 'cursor-grab'),
      ]"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @pointerenter="hovering = true"
      @pointerleave="hovering = false"
      @wheel="onWheel"
    >
      <canvas
        ref="canvasRef"
        class="h-full w-full"
        role="img"
        :aria-label="text.stage.label"
      ></canvas>
      <!-- 有几段文字时，标出正在编辑的是哪一段 -->
      <div
        v-if="marker && (hovering || grabbing)"
        class="pointer-events-none absolute border border-dashed border-echo-teal outline outline-1 outline-white/70"
        :style="marker"
      ></div>
      <slot />
    </div>
    <div v-if="frames.length > 1" class="mt-2 flex items-center gap-2">
      <StickerPlayButton :playing="playing" @click="toggle" />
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
import { hasText, hitsCaption, placeCaption } from '@/composables/sticker/caption'
import { shapePixels } from '@/composables/sticker/framing'
import {
  areaOf,
  showsOn,
  StickerRenderer,
  type CaptionLayouts,
} from '@/composables/sticker/renderSticker'
import { stepAt } from '@/composables/sticker/timeline'
import type {
  StageShape,
  StickerCaption,
  StickerFrame,
  StickerLook,
} from '@/composables/sticker/types'
import { context2d } from '@/composables/wallpaper/photoSource'
import StickerPlayButton from './StickerPlayButton.vue'

/** 预览的长边，约为屏幕上大小的两倍，高分屏上也清楚 */
const PREVIEW_EDGE = { square: 480, wide: 960 }

const props = defineProps<{
  frames: StickerFrame[]
  look: StickerLook
  layouts: CaptionLayouts
  shape: StageShape
  selectedId: string
  backdrop: 'checker' | 'light' | 'dark'
}>()
/** 距离和位置都以画面短边为单位 */
const emit = defineEmits<{
  move: [dx: number, dy: number]
  zoom: [factor: number, point: { x: number; y: number }]
  select: [id: string]
  moveCaption: [id: string, dx: number, dy: number]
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
  const frame = shownFrame()
  if (frame) renderer.draw(context, frame, props.look, props.layouts)
  else context.clearRect(0, 0, canvas.width, canvas.height)
}

const shownFrame = (): StickerFrame | undefined =>
  props.frames[Math.min(current.value, props.frames.length - 1)]

/** 画面形状变化时换一套画布 */
function resize() {
  const canvas = canvasRef.value
  if (!canvas) return
  const edge = props.shape.width === props.shape.height ? PREVIEW_EDGE.square : PREVIEW_EDGE.wide
  const { width, height } = shapePixels(props.shape, edge)
  if (renderer && canvas.width === width && canvas.height === height) return
  renderer?.release()
  canvas.width = width
  canvas.height = height
  renderer = new StickerRenderer(width, height)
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
  // 展开 Map 才能察觉里面的变化
  () => [props.frames, props.look, [...props.layouts], props.shape],
  () => {
    resize()
    paint()
    schedule()
  },
  { deep: true, flush: 'post' },
)

/* ---------- 拖动和缩放 ---------- */

const grabbing = ref(false)
const pointers = new Map<number, { x: number; y: number }>()
/** 正在拖的文字；null 表示在拖画面 */
let target: string | null = null
const hovering = ref(false)

function pointOf(event: MouseEvent) {
  const rect = boxRef.value!.getBoundingClientRect()
  return {
    x: ((event.clientX - rect.left) / rect.width) * props.shape.width,
    y: ((event.clientY - rect.top) / rect.height) * props.shape.height,
  }
}

function placeOf(caption: StickerCaption) {
  const frame = shownFrame()
  const layout = props.layouts.get(caption.id)
  if (!frame || !showsOn(caption, frame) || !hasText(layout)) return null
  return placeCaption(caption, layout, areaOf(caption, frame, props.shape))
}

const marker = computed(() => {
  const caption = props.look.captions.find(({ id }) => id === props.selectedId)
  const place = caption && props.look.captions.length > 1 ? placeOf(caption) : null
  if (!place) return null
  const percent = (value: number, span: number) => `${(value / span) * 100}%`
  return {
    left: percent(place.x - place.width / 2, props.shape.width),
    top: percent(place.y - place.height / 2, props.shape.height),
    width: percent(place.width, props.shape.width),
    height: percent(place.height, props.shape.height),
    transform: `rotate(${place.rotate}rad)`,
  }
})

/** 点中的文字；重叠时取最上面一段，正在编辑的优先 */
function captionAt(point: { x: number; y: number }, reach: number) {
  const hits = props.look.captions.filter((caption) => {
    const place = placeOf(caption)
    return place && hitsCaption(place, point, reach)
  })
  return hits.find(({ id }) => id === props.selectedId) ?? hits[hits.length - 1] ?? null
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || !props.frames.length) return
  // 提示和按钮叠在预览上时，点它们不算拖动
  if ((event.target as HTMLElement).closest('button')) return
  boxRef.value?.setPointerCapture(event.pointerId)
  const point = pointOf(event)
  if (!pointers.size) {
    const rect = boxRef.value!.getBoundingClientRect()
    const reach = event.pointerType === 'mouse' ? 6 : 18
    target = captionAt(point, reach / Math.min(rect.width, rect.height))?.id ?? null
    if (target) emit('select', target)
  }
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
    if (target) emit('moveCaption', target, dx, dy)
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
  resize()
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
/* 竖长的画面按高度收窄，不把保存按钮顶出屏幕 */
.stage-box {
  --stage-max: 46dvh;
  width: min(100%, calc(var(--stage-max) * var(--aspect)));
  aspect-ratio: var(--aspect);
}

@media (min-width: 64rem) {
  .stage-box {
    --stage-max: 58dvh;
  }
}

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
