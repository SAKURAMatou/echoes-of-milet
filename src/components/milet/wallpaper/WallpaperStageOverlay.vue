<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden">
    <button
      v-for="divider in shownDividers"
      :key="divider.id"
      type="button"
      role="separator"
      class="group pointer-events-auto absolute grid touch-none place-items-center"
      :class="divider.axis === 'x' ? 'h-14 w-7 cursor-col-resize' : 'h-7 w-14 cursor-row-resize'"
      :style="dividerStyle(divider)"
      :aria-label="text.divider"
      :aria-orientation="divider.axis === 'x' ? 'vertical' : 'horizontal'"
      :aria-valuenow="Math.round(divider.position * 100)"
      :aria-valuemin="Math.round(divider.min * 100)"
      :aria-valuemax="Math.round(divider.max * 100)"
      @pointerdown="startDivider($event, divider)"
      @pointermove="dragDivider"
      @pointerup="endDivider"
      @pointercancel="endDivider"
      @keydown="nudgeDivider($event, divider)"
    >
      <span
        class="block rounded-full border border-echo-navy/45 bg-white shadow-md transition-transform group-hover:scale-125 group-focus-visible:scale-125"
        :class="divider.axis === 'x' ? 'h-9 w-2' : 'h-2 w-9'"
      ></span>
    </button>

    <div
      v-if="stickerFrame"
      class="absolute border-2 border-dashed border-white shadow-[0_0_0_1px_rgba(26,44,80,0.55)]"
      :style="stickerFrame"
    >
      <button
        type="button"
        class="pointer-events-auto absolute -bottom-5 -right-5 grid h-10 w-10 cursor-grab touch-none place-items-center active:cursor-grabbing"
        :aria-label="text.sticker.handle"
        @pointerdown="startTransform"
        @pointermove="dragTransform"
        @pointerup="transform = null"
        @pointercancel="transform = null"
      >
        <span
          class="block h-5 w-5 rounded-full border-2 border-white bg-echo-teal-deep shadow-md"
        ></span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { findDividers, moveDivider, type WallpaperDivider } from '@/composables/wallpaper/layouts'
import { normalizeRotation, stickerBox } from '@/composables/wallpaper/stickers'
import type { WallpaperCell, WallpaperSticker } from '@/composables/wallpaper/types'

const props = defineProps<{
  width: number
  height: number
  /** 外边距，画面短边的百分比 */
  margin: number
  cells: WallpaperCell[]
  showDividers: boolean
  sticker: WallpaperSticker | null
}>()
const emit = defineEmits<{
  cells: [cells: WallpaperCell[]]
  sticker: [size: number, rotation: number]
  dragging: [active: boolean]
}>()

const text = useWallpaperText()

/* ---------- 分割线 ---------- */

/** 拖动期间固定手柄列表：两条线对齐的瞬间分组会变，手柄若被重建就会断开手势 */
const drag = shallowRef<{
  divider: WallpaperDivider
  list: WallpaperDivider[]
  cells: WallpaperCell[]
  position: number
  origin: number
} | null>(null)

const dividers = computed(() => findDividers(props.cells))
const shownDividers = computed(() => {
  if (!props.showDividers) return []
  const active = drag.value
  if (!active) return dividers.value
  return active.list.map((item) =>
    item.id === active.divider.id ? { ...item, position: active.position } : item,
  )
})

const area = computed(() => {
  const margin = (props.margin / 100) * Math.min(props.width, props.height)
  return { margin, width: props.width - margin * 2, height: props.height - margin * 2 }
})

function dividerStyle(divider: WallpaperDivider) {
  const { margin, width, height } = area.value
  const middle = (divider.start + divider.end) / 2
  const x = divider.axis === 'x' ? divider.position : middle
  const y = divider.axis === 'x' ? middle : divider.position
  return {
    left: `${margin + x * width}px`,
    top: `${margin + y * height}px`,
    transform: 'translate(-50%, -50%)',
  }
}

const along = (event: PointerEvent, axis: 'x' | 'y') =>
  axis === 'x' ? event.clientX / area.value.width : event.clientY / area.value.height

function startDivider(event: PointerEvent, divider: WallpaperDivider) {
  if (event.button !== 0 || drag.value) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag.value = {
    divider,
    list: dividers.value,
    cells: props.cells,
    position: divider.position,
    origin: along(event, divider.axis),
  }
  emit('dragging', true)
}

function dragDivider(event: PointerEvent) {
  const active = drag.value
  if (!active) return
  const { divider, origin, cells } = active
  const target = divider.position + along(event, divider.axis) - origin
  const position = Math.min(divider.max, Math.max(divider.min, target))
  drag.value = { ...active, position }
  emit('cells', moveDivider(cells, divider, position))
}

function endDivider() {
  drag.value = null
  emit('dragging', false)
}

function nudgeDivider(event: KeyboardEvent, divider: WallpaperDivider) {
  const back = divider.axis === 'x' ? 'ArrowLeft' : 'ArrowUp'
  const forward = divider.axis === 'x' ? 'ArrowRight' : 'ArrowDown'
  if (event.key !== back && event.key !== forward) return
  event.preventDefault()
  const step = event.key === back ? -0.01 : 0.01
  emit('cells', moveDivider(props.cells, divider, divider.position + step))
}

/* ---------- 贴图 ---------- */

const stickerFrame = computed(() => {
  if (!props.sticker) return null
  const box = stickerBox(props.sticker, props.width, props.height)
  return {
    left: `${box.x - box.width / 2}px`,
    top: `${box.y - box.height / 2}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    transform: `rotate(${props.sticker.rotation}deg)`,
  }
})

const transform = shallowRef<{
  x: number
  y: number
  distance: number
  angle: number
  size: number
  rotation: number
} | null>(null)

function startTransform(event: PointerEvent) {
  if (event.button !== 0 || !props.sticker) return
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  // 旋转后的外接矩形中心不变，正好是贴图中心
  const frame = handle.parentElement!.getBoundingClientRect()
  const x = frame.left + frame.width / 2
  const y = frame.top + frame.height / 2
  transform.value = {
    x,
    y,
    distance: Math.max(8, Math.hypot(event.clientX - x, event.clientY - y)),
    angle: Math.atan2(event.clientY - y, event.clientX - x),
    size: props.sticker.size,
    rotation: props.sticker.rotation,
  }
}

function dragTransform(event: PointerEvent) {
  const start = transform.value
  if (!start) return
  const dx = event.clientX - start.x
  const dy = event.clientY - start.y
  const turned = ((Math.atan2(dy, dx) - start.angle) * 180) / Math.PI
  emit(
    'sticker',
    Math.min(200, Math.max(6, (start.size * Math.hypot(dx, dy)) / start.distance)),
    normalizeRotation(start.rotation + turned),
  )
}
</script>
