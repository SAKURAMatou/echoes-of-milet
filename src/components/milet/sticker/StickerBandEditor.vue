<template>
  <div
    ref="boxRef"
    class="relative mx-auto w-fit max-w-full cursor-ns-resize touch-none select-none"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="held = null"
    @pointercancel="held = null"
  >
    <canvas
      ref="canvasRef"
      class="block h-auto max-h-80 max-w-full rounded-control"
      aria-hidden="true"
    ></canvas>
    <!-- 后面几张用不到的部分调暗，第一张连这部分一起保留 -->
    <div
      class="pointer-events-none absolute inset-x-0 top-0 bg-black/65"
      :style="{ height: percent(band.top) }"
    ></div>
    <div
      class="pointer-events-none absolute inset-x-0 bg-black/30"
      :style="{ top: percent(band.top), height: percent(band.line - band.top) }"
    ></div>
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 bg-black/65"
      :style="{ height: percent(1 - band.bottom) }"
    ></div>
    <div
      v-for="edge in EDGES"
      :key="edge"
      class="absolute inset-x-0 h-0.5 -translate-y-1/2 focus-visible:outline-3 focus-visible:outline-echo-sky"
      :class="edge === 'top' ? 'bg-white' : 'bg-echo-teal'"
      :style="{ top: `clamp(1px, ${percent(band[edge])}, calc(100% - 1px))` }"
      role="slider"
      tabindex="0"
      aria-orientation="vertical"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(band[edge] * 100)"
      :aria-label="text.lines.edges[edge]"
      @keydown="onKey($event, edge)"
    >
      <i
        class="absolute h-4 w-9 -translate-y-1/2 rounded-full border border-black/30"
        :class="HANDLES[edge]"
      ></i>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import { useStickerText } from '@/composables/lang/sticker'
import { moveEdge, type LineBand, type LineEdge } from '@/composables/sticker/lineStrips'
import { context2d } from '@/composables/wallpaper/photoSource'

const EDGES: LineEdge[] = ['top', 'line', 'bottom']
const PREVIEW_EDGE = 720
/** 把手左右错开，两条线靠近时也分得清 */
const HANDLES: Record<LineEdge, string> = {
  top: 'left-3 bg-white',
  line: 'right-15 bg-echo-teal',
  bottom: 'right-3 bg-echo-teal',
}

const props = defineProps<{ source: HTMLCanvasElement }>()
const band = defineModel<LineBand>({ required: true })

const text = useStickerText()
const percent = (value: number) => `${value * 100}%`

const canvasRef = ref<HTMLCanvasElement | null>(null)
function paint() {
  const canvas = canvasRef.value
  const { width, height } = props.source
  if (!canvas || !width) return
  const scale = Math.min(1, PREVIEW_EDGE / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  context2d(canvas).drawImage(props.source, 0, 0, canvas.width, canvas.height)
}
onMounted(paint)
watch(() => props.source, paint)

const boxRef = ref<HTMLElement | null>(null)
const held = ref<{ id: number; edge: LineEdge; offset: number } | null>(null)

function heightOf(event: PointerEvent) {
  const rect = boxRef.value!.getBoundingClientRect()
  return (event.clientY - rect.top) / rect.height
}

/** 按下时抓住最近的一条线；两条线重合时，往哪边按就抓哪条 */
function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || held.value) return
  const at = heightOf(event)
  const [edge] = [...EDGES].sort((a, b) => {
    const gap = Math.abs(band.value[a] - at) - Math.abs(band.value[b] - at)
    return gap || (at < band.value[a] ? 1 : -1) * (EDGES.indexOf(b) - EDGES.indexOf(a))
  })
  boxRef.value!.setPointerCapture(event.pointerId)
  held.value = { id: event.pointerId, edge, offset: band.value[edge] - at }
}

function onPointerMove(event: PointerEvent) {
  if (!held.value || event.pointerId !== held.value.id) return
  const { edge, offset } = held.value
  band.value = moveEdge(band.value, edge, heightOf(event) + offset)
}

function onKey(event: KeyboardEvent, edge: LineEdge) {
  const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]
  if (!step) return
  event.preventDefault()
  const size = event.shiftKey ? 0.05 : 0.005
  band.value = moveEdge(band.value, edge, band.value[edge] + step * size)
}
</script>
