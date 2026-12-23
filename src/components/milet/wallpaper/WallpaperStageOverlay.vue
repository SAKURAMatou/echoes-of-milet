<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden">
    <svg
      v-if="selectedPath"
      class="absolute inset-0 h-full w-full"
      fill="none"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path class="stroke-echo-navy/50" stroke-width="4" :d="selectedPath" />
      <path class="stroke-white" stroke-width="2" stroke-dasharray="5 5" :d="selectedPath" />
    </svg>
    <button
      v-for="handle in handles"
      :key="handle.key"
      type="button"
      :role="handle.part === 'middle' ? 'separator' : 'slider'"
      class="group pointer-events-auto absolute grid touch-none place-items-center"
      :class="[
        handle.line.split.axis === 'x' ? 'cursor-col-resize' : 'cursor-row-resize',
        handle.part !== 'middle'
          ? 'z-20 h-8 w-8'
          : handle.line.split.axis === 'x'
            ? 'h-14 w-7'
            : 'h-7 w-14',
        handle.part === 'middle' && handle.line.id === selected ? 'z-10' : '',
      ]"
      :style="{
        left: `${handle.x}px`,
        top: `${handle.y}px`,
        transform: `translate(-50%, -50%) rotate(${handle.angle}deg)`,
      }"
      :aria-label="HANDLE_LABELS[handle.part]"
      :aria-orientation="handle.line.split.axis === 'x' ? 'vertical' : 'horizontal'"
      :aria-valuenow="Math.round(handle.value * 100)"
      aria-valuemin="0"
      aria-valuemax="100"
      @pointerdown="startDivider($event, handle)"
      @pointermove="moveHandle"
      @pointerup="endDivider"
      @pointercancel="endDivider"
      @click="openDivider(handle)"
      @keydown="nudgeDivider($event, handle)"
    >
      <span
        class="block border shadow-md transition-transform group-hover:scale-125 group-focus-visible:scale-125"
        :class="[
          handle.part === 'bend'
            ? 'border-white bg-echo-teal-deep'
            : 'border-echo-navy/45 bg-white',
          handle.part !== 'middle'
            ? 'h-4 w-4 rounded-full'
            : handle.line.split.axis === 'x'
              ? 'h-9 w-2 rounded-full'
              : 'h-2 w-9 rounded-full',
        ]"
      ></span>
    </button>

    <div
      v-if="stickerFrame"
      class="absolute border-2 border-dashed border-white shadow-[0_0_0_1px_rgba(26,44,80,0.55)]"
      :style="stickerFrame"
    >
      <button
        v-if="transformCorner && !sticker?.locked"
        type="button"
        class="pointer-events-auto absolute grid h-10 w-10 cursor-grab touch-none place-items-center active:cursor-grabbing"
        :style="transformCorner"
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
import {
  dividerAt,
  dividerCurve,
  dividerSpan,
  dragDivider,
  findDividers,
  layoutArea,
  type DividerLine,
  type DividerPart,
} from '@/composables/wallpaper/dividers'
import { clampSize, normalizeRotation, stickerBox } from '@/composables/wallpaper/stickers'
import type { WallpaperLayout, WallpaperSticker } from '@/composables/wallpaper/types'

const props = defineProps<{
  width: number
  height: number
  /** 外边距，画面短边的百分比 */
  margin: number
  layout: WallpaperLayout
  showDividers: boolean
  sticker: WallpaperSticker | null
}>()
const emit = defineEmits<{
  layout: [layout: WallpaperLayout]
  /** 点了一下手柄，要看这条线的设置 */
  open: []
  sticker: [size: number, rotation: number]
  dragging: [active: boolean]
}>()

/** 选中的分割线，两端和弧度的手柄只在选中后显示 */
const selected = defineModel<string | null>('selected', { required: true })

const text = useWallpaperText()

/* ---------- 分割线 ---------- */

interface Handle {
  key: string
  line: DividerLine
  part: DividerPart
  /** 手柄在线上的位置，和它当前的坐标，都是 0–1 */
  cross: number
  value: number
  x: number
  y: number
  angle: number
}

/** 两端的手柄往里收一点，不会贴着画面边缘难以按住 */
const END_INSET = 18

const HANDLE_LABELS = computed<Record<DividerPart, string>>(() => ({
  middle: text.value.divider,
  start: text.value.dividerPanel.end,
  end: text.value.dividerPanel.end,
  bend: text.value.dividerPanel.bend,
}))

const area = computed(() => layoutArea(props.width, props.height, props.margin))
const lines = computed(() => (props.showDividers ? findDividers(props.layout) : []))

function handleOf(line: DividerLine, part: DividerPart, cross: number): Handle {
  const { margin, width, height } = area.value
  const vertical = line.split.axis === 'x'
  const value = dividerAt(line, cross)
  const curve = dividerCurve(line, area.value)
  const along = margin + cross * (vertical ? height : width)
  const slope = (Math.atan((curve(along + 1) - curve(along - 1)) / 2) * 180) / Math.PI
  return {
    key: `${line.id}-${part}`,
    line,
    part,
    cross,
    value,
    x: vertical ? curve(along) : along,
    y: vertical ? along : curve(along),
    angle: vertical ? -slope : slope,
  }
}

const handles = computed(() =>
  lines.value.flatMap((line) => {
    const span = dividerSpan(line)
    if (!span) return []
    const [from, to] = span
    const result = [handleOf(line, 'middle', (from + to) / 2)]
    if (line.id === selected.value) {
      const size = line.split.axis === 'x' ? area.value.height : area.value.width
      const inset = Math.min(END_INSET / size, (to - from) * 0.15)
      result.push(handleOf(line, 'start', from + inset), handleOf(line, 'end', to - inset))
      if (line.split.curve === 'arc') result.push(handleOf(line, 'bend', from + (to - from) * 0.3))
    }
    return result
  }),
)

const selectedPath = computed(() => {
  const line = lines.value.find((item) => item.id === selected.value)
  const span = line && dividerSpan(line)
  if (!line || !span) return ''
  const points = Array.from({ length: 41 }, (_, i) => {
    const { x, y } = handleOf(line, 'middle', span[0] + ((span[1] - span[0]) * i) / 40)
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  })
  return `M${points.join('L')}`
})

const drag = shallowRef<{ handle: Handle; layout: WallpaperLayout; origin: number } | null>(null)
/** 拖动结束时浏览器也会触发 click，只有没移动过才算点击 */
let moved = false

const pointerPosition = (event: PointerEvent, line: DividerLine) =>
  line.split.axis === 'x' ? event.clientX / area.value.width : event.clientY / area.value.height

function startDivider(event: PointerEvent, handle: Handle) {
  if (event.button !== 0 || drag.value) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  moved = false
  selected.value = handle.line.id
  drag.value = { handle, layout: props.layout, origin: pointerPosition(event, handle.line) }
  emit('dragging', true)
}

function moveHandle(event: PointerEvent) {
  const active = drag.value
  if (!active) return
  const { handle, layout, origin } = active
  const delta = pointerPosition(event, handle.line) - origin
  if (!moved && Math.abs(delta) * props.width < 3) return
  moved = true
  emit('layout', dragDivider(layout, handle.line, handle.part, handle.cross, handle.value + delta))
}

function endDivider() {
  drag.value = null
  emit('dragging', false)
}

function openDivider(handle: Handle) {
  if (moved) {
    moved = false
    return
  }
  selected.value = handle.line.id
  emit('open')
}

function nudgeDivider(event: KeyboardEvent, handle: Handle) {
  const vertical = handle.line.split.axis === 'x'
  const back = vertical ? 'ArrowLeft' : 'ArrowUp'
  const forward = vertical ? 'ArrowRight' : 'ArrowDown'
  if (event.key !== back && event.key !== forward) return
  event.preventDefault()
  // 端点和弧度的步长要大于自动摆正的范围，否则从直线按不动
  const step = handle.part === 'middle' ? 0.01 : 0.015
  const target = handle.value + (event.key === back ? -step : step)
  emit('layout', dragDivider(props.layout, handle.line, handle.part, handle.cross, target))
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

/** 放大的图层四角常在画面外，挑一个看得见的角放手柄；都看不见时用滚轮或滑块 */
const transformCorner = computed(() => {
  if (!props.sticker) return undefined
  const box = stickerBox(props.sticker, props.width, props.height)
  const angle = (props.sticker.rotation * Math.PI) / 180
  const corner = (
    [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const
  ).find(([sideX, sideY]) => {
    const dx = (sideX * box.width) / 2
    const dy = (sideY * box.height) / 2
    const x = box.x + dx * Math.cos(angle) - dy * Math.sin(angle)
    const y = box.y + dx * Math.sin(angle) + dy * Math.cos(angle)
    return x > -4 && y > -4 && x < props.width + 4 && y < props.height + 4
  })
  if (!corner) return undefined
  return {
    [corner[0] > 0 ? 'right' : 'left']: '-20px',
    [corner[1] > 0 ? 'bottom' : 'top']: '-20px',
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
    clampSize((start.size * Math.hypot(dx, dy)) / start.distance),
    normalizeRotation(start.rotation + turned),
  )
}
</script>
