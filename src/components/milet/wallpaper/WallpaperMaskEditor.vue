<template>
  <WallpaperDialog :title="text.brush.title" :close-label="text.cancel" @close="$emit('close')">
    <p class="shrink-0 px-4 py-2 text-[0.82rem] text-echo-muted sm:px-5">
      {{ brushMode === 'region' ? text.brush.regionHint : text.brush.hint }}
    </p>
    <div
      ref="viewportRef"
      class="relative min-h-0 flex-1 touch-none overflow-hidden bg-echo-night-water-deep"
      :class="brushMode === 'keep' ? 'cursor-crosshair' : 'cursor-cell'"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @wheel.prevent="onWheel"
    >
      <canvas
        ref="canvasRef"
        class="absolute left-0 top-0 origin-top-left"
        :style="{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }"
      ></canvas>
    </div>
    <footer
      class="grid shrink-0 gap-3 border-t border-echo-line-soft px-4 py-3 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:px-5"
    >
      <div class="flex gap-2">
        <button
          v-for="item in ['keep', 'erase', 'region'] as const"
          :key="item"
          type="button"
          class="min-h-11 flex-1 cursor-pointer rounded-full border px-4 text-sm font-bold"
          :class="
            brushMode === item
              ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
              : 'border-echo-line bg-white'
          "
          :aria-pressed="brushMode === item"
          @click="brushMode = item"
        >
          {{ text.brush[item] }}
        </button>
      </div>
      <WallpaperSlider
        v-model="brushSize"
        :class="brushMode === 'region' ? 'invisible' : ''"
        :label="text.brush.size"
        :min="8"
        :max="120"
      />
      <div class="flex justify-end gap-2">
        <EchoButton variant="outline" :disabled="!history.length" @click="undo">
          {{ text.brush.undo }}
        </EchoButton>
        <EchoButton @click="save">{{ text.done }}</EchoButton>
      </div>
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { useWallpaperText } from '@/composables/lang/wallpaper'
import { eraseRegion } from '@/composables/wallpaper/maskShapes'
import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { WallpaperPhoto } from '@/composables/wallpaper/types'
import WallpaperDialog from './WallpaperDialog.vue'
import WallpaperSlider from './WallpaperSlider.vue'

const MAX_HISTORY = 12

const props = defineProps<{ photo: Pick<WallpaperPhoto, 'preview' | 'mask'> }>()
const emit = defineEmits<{ close: []; save: [mask: HTMLCanvasElement] }>()

const text = useWallpaperText()
const viewportRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const brushMode = ref<'keep' | 'erase' | 'region'>('keep')
/** 屏幕像素，放大后画笔相对照片会变细，方便修细节 */
const brushSize = ref(36)
const history = shallowRef<ImageData[]>([])
const view = reactive({ x: 0, y: 0, scale: 1 })

const photo = props.photo.preview
const initial = props.photo.mask
const mask = createCanvas(initial?.width || photo.width, initial?.height || photo.height)
if (initial) context2d(mask, { willReadFrequently: true }).drawImage(initial, 0, 0)
const overlay = createCanvas(photo.width, photo.height)

const pointers = new Map<number, { x: number; y: number }>()
let last: { x: number; y: number } | null = null
let frame = 0

function paint() {
  frame = 0
  const canvas = canvasRef.value
  if (!canvas) return
  const tint = context2d(overlay)
  tint.globalCompositeOperation = 'copy'
  tint.fillStyle = 'rgba(214, 58, 92, 0.62)'
  tint.fillRect(0, 0, overlay.width, overlay.height)
  tint.globalCompositeOperation = 'destination-out'
  tint.drawImage(mask, 0, 0, overlay.width, overlay.height)
  const context = context2d(canvas)
  context.drawImage(photo, 0, 0)
  context.drawImage(overlay, 0, 0)
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(paint)
}

function fit() {
  const viewport = viewportRef.value
  if (!viewport) return
  const { clientWidth, clientHeight } = viewport
  view.scale = Math.min((clientWidth - 16) / photo.width, (clientHeight - 16) / photo.height)
  view.x = (clientWidth - photo.width * view.scale) / 2
  view.y = (clientHeight - photo.height * view.scale) / 2
}

function localPoint(event: MouseEvent) {
  const rect = viewportRef.value!.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function stampLine(from: { x: number; y: number }, to: { x: number; y: number }) {
  const ratio = mask.width / photo.width / view.scale
  const radius = Math.max(1, (brushSize.value / 2) * ratio)
  const start = { x: (from.x - view.x) * ratio, y: (from.y - view.y) * ratio }
  const end = { x: (to.x - view.x) * ratio, y: (to.y - view.y) * ratio }
  const steps = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / (radius / 3)))
  const context = context2d(mask)
  context.globalCompositeOperation = brushMode.value === 'keep' ? 'source-over' : 'destination-out'
  for (let i = 0; i <= steps; i += 1) {
    const x = start.x + ((end.x - start.x) * i) / steps
    const y = start.y + ((end.y - start.y) * i) / steps
    const gradient = context.createRadialGradient(x, y, radius * 0.55, x, y, radius)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  context.globalCompositeOperation = 'source-over'
  schedule()
}

function snapshot() {
  const image = context2d(mask).getImageData(0, 0, mask.width, mask.height)
  history.value = [...history.value.slice(1 - MAX_HISTORY), image]
}

function undo() {
  const previous = history.value[history.value.length - 1]
  if (!previous) return
  context2d(mask).putImageData(previous, 0, 0)
  history.value = history.value.slice(0, -1)
  schedule()
}

/** 点一下擦掉整块不相连的区域，例如旁边的人 */
function eraseAt(point: { x: number; y: number }) {
  const context = context2d(mask)
  const image = context.getImageData(0, 0, mask.width, mask.height)
  const ratio = mask.width / photo.width / view.scale
  const erased = eraseRegion(
    image.data,
    mask.width,
    (point.x - view.x) * ratio,
    (point.y - view.y) * ratio,
  )
  if (!erased) return
  snapshot()
  context.putImageData(image, 0, 0)
  schedule()
}

function zoomAt(point: { x: number; y: number }, factor: number) {
  const next = Math.min(12, Math.max(0.05, view.scale * factor))
  const ratio = next / view.scale
  view.x = point.x - (point.x - view.x) * ratio
  view.y = point.y - (point.y - view.y) * ratio
  view.scale = next
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  viewportRef.value?.setPointerCapture(event.pointerId)
  const point = localPoint(event)
  pointers.set(event.pointerId, point)
  if (brushMode.value === 'region') {
    if (pointers.size === 1) eraseAt(point)
  } else if (pointers.size === 1) {
    snapshot()
    last = point
    stampLine(point, point)
  } else if (last) {
    // 第二根手指落下说明要缩放，撤掉第一根手指误涂的一笔
    last = null
    undo()
  }
}

function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  const point = localPoint(event)
  if (pointers.size >= 2) {
    const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
    const before = Math.hypot(previous.x - other.x, previous.y - other.y)
    const after = Math.hypot(point.x - other.x, point.y - other.y)
    view.x += (point.x - previous.x) / 2
    view.y += (point.y - previous.y) / 2
    if (before > 0)
      zoomAt({ x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 }, after / before)
  } else if (last) {
    stampLine(last, point)
    last = point
  }
  pointers.set(event.pointerId, point)
}

function onPointerEnd(event: PointerEvent) {
  pointers.delete(event.pointerId)
  last = null
}

function onWheel(event: WheelEvent) {
  zoomAt(localPoint(event), Math.exp(-event.deltaY * 0.0015))
}

function save() {
  emit('save', mask)
}

onMounted(async () => {
  await nextTick()
  if (canvasRef.value) {
    canvasRef.value.width = photo.width
    canvasRef.value.height = photo.height
  }
  fit()
  paint()
  window.addEventListener('resize', fit)
})

onUnmounted(() => {
  window.removeEventListener('resize', fit)
  cancelAnimationFrame(frame)
  overlay.width = overlay.height = 0
})
</script>
