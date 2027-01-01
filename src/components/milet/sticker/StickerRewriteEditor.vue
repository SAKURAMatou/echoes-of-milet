<template>
  <WallpaperDialog
    :title="text.rewrite.title"
    :close-label="text.crop.cancel"
    @close="$emit('close')"
  >
    <p class="shrink-0 px-4 py-2 text-[0.82rem] text-echo-muted sm:px-5">{{ text.rewrite.hint }}</p>
    <div
      ref="roomRef"
      class="rewrite-room relative min-h-0 flex-1 touch-none select-none overflow-hidden bg-echo-night-water-deep"
      :style="{ cursor }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @wheel.prevent="onWheel"
    >
      <div
        ref="frameRef"
        class="rewrite-frame absolute left-1/2 top-1/2"
        :style="{
          '--aspect': aspect,
          '--zoom': view.zoom,
          aspectRatio: aspect,
          transform: `translate(${-view.x * 100}%, ${-view.y * 100}%)`,
        }"
      >
        <canvas
          ref="canvasRef"
          class="pointer-events-none h-full w-full"
          role="img"
          :aria-label="text.rewrite.canvas"
        ></canvas>
        <div
          v-for="(patch, index) in patches"
          :key="patch.id"
          class="absolute outline outline-1 outline-black/40"
          :class="
            patch.id === selectedId
              ? 'border-2 border-echo-teal'
              : 'border border-dashed border-echo-teal/80'
          "
          :style="styleOf(patch.id === held?.id && held.box ? held.box : patch.box)"
          role="group"
          tabindex="0"
          :aria-label="fillText(text.rewrite.box, { no: index + 1 })"
          @focus="selectedId = patch.id"
          @keydown="onKey($event, patch)"
        >
          <template v-if="patch.id === selectedId">
            <i
              v-for="place in CORNERS"
              :key="place"
              class="absolute h-2.5 w-2.5 rounded-[3px] border border-black/40 bg-white"
              :class="place"
            ></i>
          </template>
        </div>
        <div
          v-if="held && !held.id && held.box"
          class="absolute border-2 border-white outline outline-1 outline-black/40"
          :style="styleOf(held.box)"
        ></div>
      </div>
      <div class="absolute bottom-2 right-2 flex gap-1.5" @pointerdown.stop>
        <button
          v-for="(factor, name) in ZOOM_STEPS"
          :key="name"
          type="button"
          class="h-11 w-11 cursor-pointer rounded-full bg-white/90 text-[1.3rem] leading-none text-echo-text-strong shadow disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="name === 'out' ? view.zoom <= 1 : view.zoom >= MAX_VIEW"
          :aria-label="text.rewrite.zoom[name]"
          :title="text.rewrite.zoom[name]"
          @click="zoomBy(factor)"
        >
          {{ name === 'out' ? '−' : '+' }}
        </button>
      </div>
    </div>
    <footer
      class="grid max-h-[48dvh] shrink-0 gap-3 overflow-y-auto border-t border-echo-line-soft px-4 py-3 sm:px-5"
    >
      <template v-if="patch && caption">
        <p v-if="note" role="status" class="text-[0.82rem] font-bold text-echo-rose">{{ note }}</p>
        <div class="grid gap-1.5 text-[0.86rem]">
          <div class="flex items-center justify-between gap-3">
            <label :for="inputId">{{ text.rewrite.input }}</label>
            <button
              type="button"
              class="min-h-9 cursor-pointer text-[0.8rem] text-echo-muted underline underline-offset-4 hover:text-echo-teal-deep"
              @click="removePatch(patch.id)"
            >
              {{ text.rewrite.remove }}
            </button>
          </div>
          <textarea
            :id="inputId"
            ref="inputRef"
            :value="caption.text"
            :rows="lines > 1 ? 2 : 1"
            :maxlength="MAX_CAPTION_LENGTH"
            :placeholder="text.rewrite.placeholder"
            class="resize-none rounded-control border border-echo-line bg-white px-3 py-2 text-base"
            @input="onInput"
          ></textarea>
        </div>
        <div class="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <div class="grid content-start gap-1.5">
            <p class="text-[0.86rem]">{{ text.rewrite.cover }}</p>
            <div class="flex items-center gap-2">
              <WallpaperSegmented
                v-model="patch.cover"
                class="flex-1"
                :label="text.rewrite.cover"
                :items="COVERS.map((id) => ({ id, label: text.rewrite.covers[id] }))"
              />
              <input
                v-if="patch.cover === 'color'"
                v-model="patch.color"
                type="color"
                class="h-11 w-12 shrink-0 cursor-pointer"
                :aria-label="text.rewrite.coverColor"
                :title="text.rewrite.coverColor"
              />
            </div>
          </div>
          <div class="grid content-start gap-1.5">
            <p class="text-[0.86rem]">{{ text.caption.font }}</p>
            <div class="flex items-center gap-2">
              <WallpaperSegmented
                v-model="caption.font"
                class="min-w-0 flex-1"
                :label="text.caption.font"
                :items="FONTS.map((id) => ({ id, label: text.caption.fonts[id] }))"
              />
              <StickerChip :active="caption.bold" @click="caption.bold = !caption.bold">
                {{ text.rewrite.bold }}
              </StickerChip>
              <input
                :value="caption.color"
                type="color"
                class="h-11 w-12 shrink-0 cursor-pointer"
                :aria-label="text.caption.color"
                :title="text.caption.color"
                @input="setColor"
              />
            </div>
          </div>
          <WallpaperSlider
            :model-value="caption.size"
            :label="text.caption.size"
            :min="1"
            :max="40"
            :step="0.1"
            class="sm:col-span-2"
            @update:model-value="setSize"
          />
        </div>
      </template>
      <div class="flex items-center justify-between gap-3">
        <p class="text-[0.8rem] text-echo-muted">
          <template v-if="patches.length >= MAX_PATCHES">
            {{ fillText(text.rewrite.full, { max: MAX_PATCHES }) }}
          </template>
        </p>
        <EchoButton @click="save">{{ text.crop.done }}</EchoButton>
      </div>
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { drawCaption } from '@/composables/sticker/caption'
import {
  actionAt,
  moveBox,
  resizeBox,
  spanBox,
  type CropAction,
} from '@/composables/sticker/cropBox'
import { toHex } from '@/composables/sticker/eraseText'
import { shapeOf } from '@/composables/sticker/framing'
import {
  applyPatches,
  matchStyle,
  MAX_PATCHES,
  readBox,
  type PatchCache,
  type PatchCover,
  type TextPatch,
} from '@/composables/sticker/textPatch'
import {
  MAX_CAPTION_LENGTH,
  type StickerCaption,
  type StickerFont,
} from '@/composables/sticker/types'
import { createCaption, useCaptionLayouts } from '@/composables/sticker/useStickerCaptions'
import { limitLines } from '@/composables/sticker/wrapCaption'
import { context2d } from '@/composables/wallpaper/photoSource'
import { createId, type WallpaperRect } from '@/composables/wallpaper/types'
import StickerChip from './StickerChip.vue'

const COVERS: PatchCover[] = ['text', 'box', 'color']
const FONTS: StickerFont[] = ['sans', 'hand', 'display']
const CORNERS = [
  '-left-1.5 -top-1.5',
  '-right-1.5 -top-1.5',
  '-bottom-1.5 -left-1.5',
  '-bottom-1.5 -right-1.5',
]
const CURSORS: Partial<Record<CropAction, string>> = {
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
/** 框最小的边长，屏幕像素 */
const MIN_SIDE = 14
/** 移动不到这么远算点了一下 */
const TAP = 5

const props = defineProps<{
  image: { id: string; preview: HTMLCanvasElement; patches: TextPatch[] }
  /** 已经换在这张图上的文字 */
  captions: StickerCaption[]
}>()
const emit = defineEmits<{
  close: []
  save: [patches: TextPatch[], captions: StickerCaption[], patched: HTMLCanvasElement | null]
}>()

const text = useStickerText()
const inputId = useId()
// 在副本上改，关掉窗口就当没改过
const captions = ref<StickerCaption[]>(props.captions.map((item) => ({ ...item })))
const patches = ref<TextPatch[]>(
  props.image.patches.map((item) => {
    // 文字在页面上被删掉过，补一段空的
    if (captions.value.some(({ id }) => id === item.captionId)) return { ...item }
    const blank = createCaption({ imageId: props.image.id })
    Object.assign(blank, styleFor(item.box).style)
    captions.value.push(blank)
    return { ...item, captionId: blank.id }
  }),
)
const selectedId = ref(patches.value[0]?.id ?? '')
const patch = computed(() => patches.value.find(({ id }) => id === selectedId.value) ?? null)
const caption = computed(
  () => captions.value.find(({ id }) => id === patch.value?.captionId) ?? null,
)
const layouts = useCaptionLayouts(() => captions.value)
const lines = computed(() => caption.value?.text.split('\n').length ?? 1)
/** 认出来的情况；改成别的去除方式后不再提示 */
const notes = reactive(new Map<string, 'busy' | 'nothing'>())
const note = computed(() => {
  const kind = patch.value && notes.get(patch.value.id)
  return kind ? text.value.rewrite[kind] : ''
})
/** 自己调过字号、颜色后，再动框时保留 */
const tuned = new Map<string, Set<'size' | 'color'>>()

const aspect = props.image.preview.width / props.image.preview.height

function styleOf({ x, y, width, height }: WallpaperRect) {
  const percent = (value: number) => `${value * 100}%`
  return { left: percent(x), top: percent(y), width: percent(width), height: percent(height) }
}

/* ---------- 画面 ---------- */

const canvasRef = ref<HTMLCanvasElement | null>(null)
const cache: PatchCache = new Map()
let patched: HTMLCanvasElement | null = null

function paint() {
  const canvas = canvasRef.value
  if (!canvas) return
  const { width, height } = canvas
  const context = context2d(canvas)
  context.drawImage(patched ?? props.image.preview, 0, 0)
  const area = { x: 0, y: 0, ...shapeOf(width, height) }
  for (const item of captions.value) {
    const layout = layouts.get(item.id)
    if (layout) drawCaption(context, Math.min(width, height), item, layout, area)
  }
}

function rebuild() {
  if (patched) patched.width = patched.height = 0
  patched = applyPatches(props.image.preview, patches.value, cache)
  paint()
}

watch(patches, rebuild, { deep: true, flush: 'post' })
watch([captions, () => [...layouts]], paint, { deep: true, flush: 'post' })

onMounted(() => {
  const canvas = canvasRef.value!
  canvas.width = props.image.preview.width
  canvas.height = props.image.preview.height
  rebuild()
})
onBeforeUnmount(() => {
  for (const { canvas } of cache.values()) canvas.width = canvas.height = 0
  if (patched) patched.width = patched.height = 0
})

/* ---------- 认字 ---------- */

function styleFor(box: WallpaperRect) {
  const { preview } = props.image
  const { inner, outer, reading } = readBox(preview, box)
  return {
    reading,
    style: matchStyle(reading, box, inner, outer, preview.width, preview.height),
  }
}

/** 新画了一个框 */
function addPatch(box: WallpaperRect) {
  const { reading, style } = styleFor(box)
  const added = createCaption({ imageId: props.image.id, ...style })
  const next: TextPatch = {
    id: createId('patch'),
    box,
    cover: reading.flat ? 'text' : 'color',
    color: toHex(reading.background),
    captionId: added.id,
  }
  captions.value.push(added)
  patches.value.push(next)
  selectedId.value = next.id
  setNote(next.id, reading)
  // 手机上弹出键盘会挡住画面，让用户自己点
  if (window.matchMedia('(pointer: fine)').matches) {
    void nextTick(() => inputRef.value?.focus())
  }
}

/** 框移动或改了大小，重新认一遍 */
function reshape(item: TextPatch, box: WallpaperRect) {
  const { reading, style } = styleFor(box)
  item.box = box
  const target = captions.value.find(({ id }) => id === item.captionId)
  const kept = tuned.get(item.id)
  if (target) {
    Object.assign(target, style, {
      ...(kept?.has('size') && { size: target.size }),
      ...(kept?.has('color') && { color: target.color }),
      bold: target.bold,
    })
  }
  setNote(item.id, reading)
}

function setNote(id: string, { flat, ink }: { flat: boolean; ink: unknown }) {
  if (!flat) notes.set(id, 'busy')
  else if (!ink) notes.set(id, 'nothing')
  else notes.delete(id)
}

function removePatch(id: string) {
  const index = patches.value.findIndex((item) => item.id === id)
  if (index < 0) return
  const [removed] = patches.value.splice(index, 1)
  captions.value = captions.value.filter((item) => item.id !== removed.captionId)
  selectedId.value = patches.value[patches.value.length - 1]?.id ?? ''
}

/* ---------- 放大查看 ---------- */

const MAX_VIEW = 6
const ZOOM_STEPS = { out: 1 / 1.6, in: 1.6 }
const roomRef = ref<HTMLElement | null>(null)
const frameRef = ref<HTMLElement | null>(null)
/** x、y 是图片的哪个位置对着窗口中心；zoom 1 为完整显示 */
const view = reactive({ zoom: 1, x: 0.5, y: 0.5 })

/** 图片比窗口小的方向居中，比窗口大的方向不留空边 */
function settle(x: number, y: number) {
  const [room, frame] = [roomRef.value!, frameRef.value!].map((el) => el.getBoundingClientRect())
  const keep = (value: number, shown: number) =>
    shown >= 1 ? 0.5 : Math.min(1 - shown / 2, Math.max(shown / 2, value))
  view.x = keep(x, room.width / frame.width)
  view.y = keep(y, room.height / frame.height)
}

/** 以屏幕上的 at 为中心缩放，那里的画面不动；不给时以窗口中心为准 */
async function zoomBy(factor: number, at?: { x: number; y: number }) {
  const zoom = Math.min(MAX_VIEW, Math.max(1, view.zoom * factor))
  const ratio = view.zoom / zoom
  const rect = frameRef.value!.getBoundingClientRect()
  const spot = at
    ? { x: (at.x - rect.left) / rect.width, y: (at.y - rect.top) / rect.height }
    : { x: view.x, y: view.y }
  const [x, y] = [spot.x + (view.x - spot.x) * ratio, spot.y + (view.y - spot.y) * ratio]
  view.zoom = zoom
  // 等图片按新的大小排好，再算能移动到哪里
  await nextTick()
  if (roomRef.value) settle(x, y)
}

function onWheel(event: WheelEvent) {
  void zoomBy(Math.exp(-event.deltaY * 0.0015), { x: event.clientX, y: event.clientY })
}

/** 手机上选中后设置栏会变高、画面变矮，把正在改的框移回看得见的地方 */
watch(
  selectedId,
  async () => {
    await nextTick()
    const box = patch.value?.box
    if (!box || !roomRef.value || view.zoom === 1) return
    settle(box.x + box.width / 2, box.y + box.height / 2)
  },
  { flush: 'post' },
)

/* ---------- 画框 ---------- */

const inputRef = ref<HTMLTextAreaElement | null>(null)
const cursor = ref('crosshair')

interface Held {
  pointer: number
  /** 正在改的框；空字符串表示在画新框 */
  id: string
  action: CropAction
  x: number
  y: number
  from: WallpaperRect | null
  box: WallpaperRect | null
}
const held = ref<Held | null>(null)

function locate(event: PointerEvent) {
  const rect = frameRef.value!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    width: rect.width,
    height: rect.height,
  }
}

/** 先看正在改的框，再看别的框，都不在上面就画新的 */
function pick(event: PointerEvent): { id: string; action: CropAction } {
  const point = locate(event)
  const reach = event.pointerType === 'mouse' ? 8 : 18
  const size = { width: reach / point.width, height: reach / point.height }
  if (patch.value) {
    const action = actionAt(patch.value.box, point, size)
    if (action !== 'draw') return { id: patch.value.id, action }
  }
  const other = patches.value.find(
    ({ box }) => actionAt(box, point, { width: 0, height: 0 }) !== 'draw',
  )
  return other ? { id: other.id, action: 'move' } : { id: '', action: 'draw' }
}

/** 按在画面上的手指；两指时缩放和移动画面 */
const touches = new Map<number, { x: number; y: number }>()

function pinch(event: PointerEvent) {
  const before = [...touches.values()]
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
  const after = [...touches.values()]
  const spread = ([a, b]: typeof before) => Math.max(20, Math.hypot(a.x - b.x, a.y - b.y))
  const middle = ([a, b]: typeof before) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const [from, to] = [middle(before), middle(after)]
  const rect = frameRef.value!.getBoundingClientRect()
  settle(view.x - (to.x - from.x) / rect.width, view.y - (to.y - from.y) / rect.height)
  void zoomBy(spread(after) / spread(before), to)
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || touches.size > 1) return
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  // 第二根手指放上来：刚才画的不算，改为缩放
  if (touches.size > 1) {
    held.value = null
    return
  }
  const { id, action } = pick(event)
  if (!id && patches.value.length >= MAX_PATCHES) return
  if (id) selectedId.value = id
  const from = patches.value.find((item) => item.id === id)?.box ?? null
  const { x, y } = locate(event)
  held.value = { pointer: event.pointerId, id, action, x, y, from, box: null }
}

function onPointerMove(event: PointerEvent) {
  if (touches.size > 1) {
    if (touches.has(event.pointerId)) pinch(event)
    return
  }
  if (!held.value) {
    if (event.pointerType === 'mouse') cursor.value = CURSORS[pick(event).action] ?? 'crosshair'
    return
  }
  const grab = held.value
  if (event.pointerId !== grab.pointer) return
  const point = locate(event)
  const [dx, dy] = [point.x - grab.x, point.y - grab.y]
  if (!grab.box && Math.hypot(dx * point.width, dy * point.height) < TAP) return
  const min = { width: MIN_SIDE / point.width, height: MIN_SIDE / point.height }
  if (!grab.from) grab.box = spanBox(grab, point)
  else if (grab.action === 'move') grab.box = moveBox(grab.from, dx, dy)
  else if (grab.action !== 'draw') grab.box = resizeBox(grab.from, grab.action, dx, dy, min)
}

function onPointerEnd(event: PointerEvent) {
  touches.delete(event.pointerId)
  const grab = held.value
  if (!grab || event.pointerId !== grab.pointer) return
  held.value = null
  if (!grab.box || event.type === 'pointercancel') return
  const target = patches.value.find((item) => item.id === grab.id)
  if (target) return reshape(target, grab.box)
  const { width, height } = locate(event)
  // 太小多半是误触
  if (grab.box.width * width >= MIN_SIDE && grab.box.height * height >= MIN_SIDE) addPatch(grab.box)
}

function onKey(event: KeyboardEvent, item: TextPatch) {
  const steps: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }
  const step = steps[event.key]
  if (!step) return
  event.preventDefault()
  const [dx, dy] = [step[0] * 0.005, step[1] * 0.005]
  const min = { width: 0.02, height: 0.01 }
  reshape(item, event.shiftKey ? resizeBox(item.box, 'se', dx, dy, min) : moveBox(item.box, dx, dy))
}

/* ---------- 文字 ---------- */

function onInput(event: Event) {
  const field = event.target as HTMLTextAreaElement
  const next = limitLines(field.value)
  if (next !== field.value) field.value = next
  caption.value!.text = next
}

function tune(key: 'size' | 'color') {
  const id = patch.value!.id
  tuned.set(id, (tuned.get(id) ?? new Set()).add(key))
}

function setSize(size: number) {
  tune('size')
  caption.value!.size = size
}

function setColor(event: Event) {
  tune('color')
  caption.value!.color = (event.target as HTMLInputElement).value
}

function save() {
  // 没写字的只去掉原来的字，不留空的文字
  const written = captions.value.filter((item) => item.text.trim())
  const result = applyPatches(props.image.preview, patches.value, cache)
  emit('save', patches.value, written, result)
}
</script>

<style scoped>
/* 画面按原比例放到最大，框的百分比位置才能和画面对上 */
.rewrite-room {
  container-type: size;
}

.rewrite-frame {
  width: calc(min(100cqw - 1.5rem, (100cqh - 1.5rem) * var(--aspect)) * var(--zoom));
}
</style>
