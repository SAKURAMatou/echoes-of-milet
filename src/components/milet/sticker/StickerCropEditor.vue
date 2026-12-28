<template>
  <WallpaperDialog :title="text.crop.title" :close-label="text.crop.cancel" @close="$emit('close')">
    <p class="shrink-0 px-4 py-2 text-[0.82rem] text-echo-muted sm:px-5">{{ text.crop.hint }}</p>
    <!-- 画面四周的空白也能起手，方便从最边上开始框 -->
    <div
      class="crop-room relative grid min-h-0 flex-1 touch-none select-none place-items-center overflow-hidden bg-echo-night-water-deep p-4"
      :style="{ cursor: CURSORS[action] }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
    >
      <div
        ref="frameRef"
        class="crop-frame relative"
        :style="{ '--aspect': aspect, aspectRatio: aspect }"
      >
        <video
          ref="videoRef"
          muted
          playsinline
          preload="auto"
          class="pointer-events-none h-full w-full"
          aria-hidden="true"
          tabindex="-1"
          @ended="loop"
        ></video>
        <template v-if="box">
          <div class="pointer-events-none absolute inset-0 overflow-hidden">
            <div class="absolute shadow-[0_0_0_4000px_rgb(5_12_28/0.62)]" :style="boxStyle"></div>
          </div>
          <div
            class="absolute border-2 border-white outline outline-1 outline-black/40 focus-visible:border-echo-teal"
            :style="boxStyle"
            role="group"
            tabindex="0"
            :aria-label="text.crop.box"
            @keydown="onKey"
          >
            <i
              v-for="[handle, place] in HANDLES"
              :key="handle"
              class="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-[3px] border border-black/40 bg-white"
              :style="place"
            ></i>
          </div>
        </template>
      </div>
      <p
        v-if="note"
        role="status"
        class="absolute inset-0 grid place-items-center p-6 text-center text-[0.9rem] font-bold text-white"
      >
        {{ note }}
      </p>
    </div>
    <footer class="grid shrink-0 gap-3 border-t border-echo-line-soft px-4 py-3 sm:px-5">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-echo-line-soft bg-white text-echo-teal-deep hover:border-echo-teal disabled:opacity-40"
          :aria-label="playing ? text.stage.pause : text.stage.play"
          :disabled="status !== 'ready'"
          @click="toggle"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
            <path :d="playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'" />
          </svg>
        </button>
        <input
          type="range"
          class="h-11 min-w-0 flex-1 cursor-pointer accent-echo-teal"
          :min="start"
          :max="end"
          step="0.05"
          :value="time"
          :disabled="status !== 'ready'"
          :aria-label="text.crop.time"
          @input="scrub"
        />
        <output class="shrink-0 font-accent text-[0.78rem] tabular-nums text-echo-muted">
          {{ pixels.width }} × {{ pixels.height }}
        </output>
      </div>
      <p v-if="tiny" class="text-[0.8rem] font-bold text-echo-rose">{{ text.crop.small }}</p>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex gap-2">
          <StickerChip :active="!box" @click="box = null">{{ text.crop.whole }}</StickerChip>
          <StickerChip :active="isSquare" @click="box = squareBox(box, aspect)">
            {{ text.crop.square }}
          </StickerChip>
        </div>
        <EchoButton :disabled="status !== 'ready'" @click="save">{{ text.crop.done }}</EchoButton>
      </div>
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import { useStickerText } from '@/composables/lang/sticker'
import {
  actionAt,
  cropPixels,
  moveBox,
  resizeBox,
  spanBox,
  squareBox,
  type CropAction,
  type CropHandle,
} from '@/composables/sticker/cropBox'
import { GIF_SIZE } from '@/composables/sticker/types'
import { createSeeker, openVideo } from '@/composables/sticker/videoClip'
import type { WallpaperRect } from '@/composables/wallpaper/types'
import StickerChip from './StickerChip.vue'

/** 框最小的边长，屏幕像素；再小手指就按不准了 */
const MIN_SIDE = 28
/** 视频原画里至少框这么多像素 */
const MIN_PIXELS = 16
/** 移动不到这么远算点了一下，不画新框 */
const TAP = 6

const CURSORS: Record<CropAction, string> = {
  draw: 'crosshair',
  move: 'move',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
}
const HANDLES: [CropHandle, { left: string; top: string }][] = [
  ['nw', { left: '0%', top: '0%' }],
  ['n', { left: '50%', top: '0%' }],
  ['ne', { left: '100%', top: '0%' }],
  ['e', { left: '100%', top: '50%' }],
  ['se', { left: '100%', top: '100%' }],
  ['s', { left: '50%', top: '100%' }],
  ['sw', { left: '0%', top: '100%' }],
  ['w', { left: '0%', top: '50%' }],
]

const props = defineProps<{
  url: string
  /** 视频原画的尺寸 */
  frame: { width: number; height: number }
  crop: WallpaperRect | null
  /** 正在截取的这一段，秒 */
  start: number
  length: number
}>()
const emit = defineEmits<{ close: []; save: [crop: WallpaperRect | null] }>()

const text = useStickerText()
const box = shallowRef<WallpaperRect | null>(props.crop)
const aspect = computed(() => props.frame.width / props.frame.height)
const pixels = computed(() => cropPixels(box.value, props.frame.width, props.frame.height))
const isSquare = computed(
  () => box.value !== null && Math.abs(pixels.value.width - pixels.value.height) <= 2,
)
const tiny = computed(() => Math.max(pixels.value.width, pixels.value.height) < GIF_SIZE * 0.75)
const boxStyle = computed(() => {
  const { x, y, width, height } = box.value!
  const percent = (value: number) => `${value * 100}%`
  return { left: percent(x), top: percent(y), width: percent(width), height: percent(height) }
})

/* ---------- 画框 ---------- */

const frameRef = ref<HTMLElement | null>(null)
const action = ref<CropAction>('draw')
/** 按下时的状态，拖动过程都从这里算，不会累积误差 */
let grab: { id: number; x: number; y: number; box: WallpaperRect | null } | null = null

function locate(event: PointerEvent) {
  const rect = frameRef.value!.getBoundingClientRect()
  return {
    point: {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    },
    width: rect.width,
    height: rect.height,
  }
}

function minSize(width: number, height: number) {
  return {
    width: Math.min(1, Math.max(MIN_SIDE / width, MIN_PIXELS / props.frame.width)),
    height: Math.min(1, Math.max(MIN_SIDE / height, MIN_PIXELS / props.frame.height)),
  }
}

function pickAction(event: PointerEvent) {
  const { point, width, height } = locate(event)
  const reach = event.pointerType === 'mouse' ? 10 : 24
  action.value = actionAt(box.value, point, { width: reach / width, height: reach / height })
  return point
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || grab || status.value !== 'ready') return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  grab = { id: event.pointerId, ...pickAction(event), box: box.value }
}

function onPointerMove(event: PointerEvent) {
  if (!grab) {
    if (event.pointerType === 'mouse') pickAction(event)
    return
  }
  if (event.pointerId !== grab.id) return
  const { point, width, height } = locate(event)
  const [dx, dy] = [point.x - grab.x, point.y - grab.y]
  if (action.value === 'draw') {
    if (Math.hypot(dx * width, dy * height) < TAP) return
    box.value = spanBox(grab, point)
  } else if (!grab.box) return
  else if (action.value === 'move') box.value = moveBox(grab.box, dx, dy)
  else box.value = resizeBox(grab.box, action.value, dx, dy, minSize(width, height))
}

function onPointerEnd(event: PointerEvent) {
  if (!grab || event.pointerId !== grab.id) return
  if (action.value === 'draw' && box.value !== grab.box) {
    const { width, height } = locate(event)
    const min = minSize(width, height)
    const drawn = box.value!
    // 两边都太小多半是误触，保留原来的框；只有一边太窄时补足
    box.value =
      drawn.width < min.width && drawn.height < min.height
        ? grab.box
        : moveBox(
            {
              ...drawn,
              width: Math.max(drawn.width, min.width),
              height: Math.max(drawn.height, min.height),
            },
            0,
            0,
          )
  }
  grab = null
}

/** 方向键移动，按住 Shift 改大小 */
function onKey(event: KeyboardEvent) {
  const steps: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }
  const step = steps[event.key]
  if (!step || !box.value) return
  event.preventDefault()
  const { width, height } = frameRef.value!.getBoundingClientRect()
  const [dx, dy] = [step[0] * 0.01, step[1] * 0.01]
  box.value = event.shiftKey
    ? resizeBox(box.value, 'se', dx, dy, minSize(width, height))
    : moveBox(box.value, dx, dy)
}

function save() {
  const { width, height } = pixels.value
  const whole = width >= props.frame.width - 1 && height >= props.frame.height - 1
  emit('save', whole ? null : box.value)
}

/* ---------- 播放选中的这一段 ---------- */

const videoRef = ref<HTMLVideoElement | null>(null)
const status = ref<'opening' | 'ready' | 'failed'>('opening')
const playing = ref(false)
const time = ref(props.start)
const end = computed(() => props.start + props.length)
const note = computed(() =>
  status.value === 'opening'
    ? text.value.video.statuses.opening
    : status.value === 'failed'
      ? text.value.video.issues.read
      : '',
)
const seek = createSeeker(() => videoRef.value)
let request = 0

function tick() {
  request = 0
  const video = videoRef.value
  if (!video || !playing.value) return
  if (video.currentTime >= end.value && !video.seeking) video.currentTime = props.start
  time.value = Math.min(end.value, Math.max(props.start, video.currentTime))
  request = requestAnimationFrame(tick)
}

/** 选中的一段到视频末尾时，浏览器会自己停下，从头接着播 */
function loop() {
  if (!playing.value) return
  videoRef.value!.currentTime = props.start
  void play()
}

async function play() {
  try {
    await videoRef.value?.play()
  } catch {
    playing.value = false
  }
}

function toggle() {
  playing.value = !playing.value
  if (!playing.value) return videoRef.value?.pause()
  void play()
  if (!request) request = requestAnimationFrame(tick)
}

function scrub(event: Event) {
  playing.value = false
  videoRef.value?.pause()
  time.value = Number((event.target as HTMLInputElement).value)
  void seek(time.value)
}

onMounted(async () => {
  const video = videoRef.value!
  try {
    await openVideo(video, props.url)
    await seek(props.start)
    status.value = 'ready'
  } catch {
    status.value = 'failed'
  }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(request)
  playing.value = false
  const video = videoRef.value
  video?.removeAttribute('src')
  video?.load()
})
</script>

<style scoped>
/* 画面按原比例放到最大，框的百分比位置才能和画面对上 */
.crop-room {
  container-type: size;
}

.crop-frame {
  width: min(100cqw, calc(100cqh * var(--aspect)));
}
</style>
