<template>
  <div ref="rootRef" class="pointer-events-none absolute inset-0 overflow-hidden">
    <svg
      class="absolute inset-0 h-full w-full"
      :viewBox="`0 0 ${width} ${height}`"
      fill="none"
      aria-hidden="true"
    >
      <path
        v-for="cell in empty"
        :key="cell.index"
        class="fill-echo-navy/8 stroke-echo-navy/30"
        stroke-width="1.5"
        stroke-dasharray="5 5"
        vector-effect="non-scaling-stroke"
        :d="cell.path"
      />
      <path
        v-if="drag && target >= 0"
        class="fill-echo-teal/25 stroke-echo-teal"
        stroke-width="3"
        vector-effect="non-scaling-stroke"
        :d="cells[target].path"
      />
    </svg>

    <button
      v-for="cell in empty"
      :key="cell.index"
      type="button"
      class="pointer-events-auto absolute grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-echo-navy/20 bg-white/90 text-echo-teal-deep shadow-md hover:bg-white"
      :style="{ left: `${cell.x * scale}px`, top: `${cell.y * scale}px` }"
      :aria-label="text.cells.add"
      :title="text.cells.add"
      @click="$emit('add', cell.index)"
    >
      <WallpaperIcon name="plus" class="h-5 w-5" />
      <span
        class="absolute left-1/2 top-full mt-0.5 -translate-x-1/2 font-accent text-[0.78rem] font-bold text-echo-navy/55"
        aria-hidden="true"
      >
        {{ cell.index + 1 }}
      </span>
    </button>

    <button
      v-if="grip"
      type="button"
      class="pointer-events-auto absolute grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full border border-echo-navy/20 bg-white/90 text-echo-navy shadow-md hover:bg-white"
      :class="drag ? 'cursor-grabbing opacity-0' : 'cursor-grab'"
      :style="{ left: `${grip.x}px`, top: `${grip.y}px` }"
      :aria-label="text.cells.swap"
      :title="text.cells.swap"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="end(true)"
      @pointercancel="end(false)"
    >
      <WallpaperIcon name="move" class="h-5 w-5" />
    </button>

    <div
      v-if="drag && photos[active]"
      class="absolute h-20 w-16 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-control border-2 border-white opacity-90 shadow-xl"
      :style="{ left: `${drag.x * scale}px`, top: `${drag.y * scale}px` }"
    >
      <WallpaperThumb :source="photos[active].preview" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { cellSpan, insideCell, type ResolvedCell } from '@/composables/wallpaper/dividers'
import type { WallpaperPhoto } from '@/composables/wallpaper/types'
import WallpaperIcon from './WallpaperIcon.vue'
import WallpaperThumb from './WallpaperThumb.vue'

/** 按钮和手柄中心的最小距离，屏幕像素 */
const GRIP_CLEARANCE = 48

const props = defineProps<{
  /** 成品像素为坐标的格子和画面尺寸，乘以 scale 是页面上的位置 */
  cells: ResolvedCell[]
  width: number
  height: number
  scale: number
  photos: WallpaperPhoto[]
  /** 分割线手柄的位置，按钮要避开 */
  handles: { x: number; y: number }[]
  /** 选中的格子 */
  active: number
}>()
const emit = defineEmits<{
  add: [cell: number]
  swap: [from: number, to: number]
  dragging: [active: boolean]
}>()

const text = useWallpaperText()
const rootRef = ref<HTMLElement | null>(null)

/** 斜边格子按实际形状取中间，按钮不会落到隔壁 */
function middle(cell: ResolvedCell) {
  const y = cell.y + cell.height / 2
  const [left, right] = cellSpan(cell, 'x', y)
  return { x: (left + right) / 2, y }
}

const empty = computed(() =>
  props.cells
    .map((cell, index) => ({ index, path: cell.path, ...middle(cell) }))
    .filter(({ index }) => index >= props.photos.length),
)

/** 换位按钮放在格子的角上；斜边、弧线版式里依次试各个角，直到离分割线手柄足够远 */
const grip = computed(() => {
  const cell = props.cells[props.active]
  if (!cell || props.cells.length < 2 || !props.photos[props.active]) return null
  const inset = Math.min(26 / props.scale, cell.height * 0.3, cell.width * 0.3)
  const spots = [cell.y + inset, cell.y + cell.height - inset, cell.y + cell.height / 2].flatMap(
    (y) => {
      const [left, right] = cellSpan(cell, 'x', y)
      // 很尖的一头放不下按钮
      if (right - left < inset * 1.9) return []
      return [left + inset, right - inset, (left + right) / 2].map((x) => ({ x, y }))
    },
  )
  let best = middle(cell)
  let clearance = -1
  for (const spot of spots) {
    const near = Math.min(
      ...props.handles.map((handle) => Math.hypot(handle.x - spot.x, handle.y - spot.y)),
    )
    if (near <= clearance) continue
    best = spot
    clearance = near
    if (near * props.scale >= GRIP_CLEARANCE) break
  }
  return { x: best.x * props.scale, y: best.y * props.scale }
})

const drag = shallowRef<{ x: number; y: number } | null>(null)
const target = computed(() => {
  const point = drag.value
  if (!point) return -1
  const index = props.cells.findIndex((cell) => insideCell(cell, point.x, point.y))
  return index === props.active ? -1 : index
})

function pointOf(event: PointerEvent) {
  const box = rootRef.value!.getBoundingClientRect()
  return { x: (event.clientX - box.left) / props.scale, y: (event.clientY - box.top) / props.scale }
}

function start(event: PointerEvent) {
  if (event.button !== 0) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag.value = pointOf(event)
  emit('dragging', true)
}

function move(event: PointerEvent) {
  if (drag.value) drag.value = pointOf(event)
}

function end(apply: boolean) {
  if (!drag.value) return
  const to = target.value
  drag.value = null
  if (apply && to >= 0) emit('swap', props.active, to)
  emit('dragging', false)
}
</script>
