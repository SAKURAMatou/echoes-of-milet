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
        <svg
          class="absolute inset-0 h-full w-full overflow-visible"
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
        >
          <g
            v-for="(item, index) in patches"
            :key="item.id"
            class="rewrite-shape"
            role="group"
            tabindex="0"
            :aria-label="fillText(text.rewrite.box, { no: index + 1 })"
            @focus="selectedId = item.id"
            @keydown="onKey($event, item)"
          >
            <polygon
              v-if="cornersShown(item)"
              :points="pointsOf(item.quad)"
              class="rewrite-line stroke-echo-teal/70"
              stroke-width="1"
              stroke-dasharray="3 3"
            />
            <polygon
              :points="lineOf(item)"
              class="rewrite-line stroke-black/35"
              :stroke-width="item.id === selectedId ? 4 : 3"
            />
            <polygon
              :points="lineOf(item)"
              class="rewrite-line stroke-echo-teal"
              :stroke-width="item.id === selectedId ? 2 : 1.25"
              :stroke-dasharray="item.id === selectedId ? undefined : '5 4'"
            />
          </g>
          <polygon
            v-if="held?.box"
            :points="pointsOf(rectQuad(held.box))"
            class="rewrite-line stroke-white"
            stroke-width="2"
          />
        </svg>
        <template v-if="patch">
          <i
            v-for="(corner, index) in quadOf(patch)"
            :key="index"
            class="pointer-events-none absolute -ml-[6px] -mt-[6px] h-3 w-3 rounded-[3px] border border-black/40 bg-white"
            :style="{ left: `${corner.x * 100}%`, top: `${corner.y * 100}%` }"
          ></i>
        </template>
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
        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p
            role="status"
            class="min-w-0 flex-1 text-[0.82rem]"
            :class="note && 'font-bold text-echo-rose'"
          >
            {{ note || text.rewrite.shapes[shapeKind] }}
          </p>
          <StickerChip :active="patch.auto" @click="refit(patch)">{{
            text.rewrite.fit
          }}</StickerChip>
        </div>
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
            @update:model-value="setSize"
          />
          <WallpaperSlider
            :model-value="caption.rotate"
            :label="text.rewrite.angle"
            :min="-180"
            :max="180"
            :step="0.5"
            @update:model-value="setAngle"
          />
        </div>
      </template>
      <div class="flex items-center justify-between gap-3">
        <p class="text-[0.8rem] text-echo-muted">
          <template v-if="patches.length >= MAX_PATCHES">
            {{ fillText(text.rewrite.full, { max: MAX_PATCHES }) }}
          </template>
          <span v-else-if="missed" role="status">{{ text.rewrite.missed }}</span>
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
import { spanBox } from '@/composables/sticker/cropBox'
import { toHex } from '@/composables/sticker/eraseText'
import { shapeOf } from '@/composables/sticker/framing'
import {
  boundsOf,
  insidePolygon,
  partAt,
  polygonArea,
  pullQuad,
  rectQuad,
  scalePoints,
  type Point,
  type Quad,
  type QuadPart,
} from '@/composables/sticker/quad'
import {
  applyPatches,
  fitShape,
  matchStyle,
  MAX_PATCHES,
  plainShape,
  readPatch,
  type PatchCache,
  type PatchCover,
  type PatchShape,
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
/** 框最小的边长，屏幕像素 */
const MIN_SIDE = 14
/** 移动不到这么远算点了一下 */
const TAP = 5
/** 点一下时看多大一块，屏幕像素 */
const TAP_SPOT = 9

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
    Object.assign(blank, styleFor(item).style)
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
/** 自己调过字号、颜色、角度后，再动选区时保留 */
const tuned = new Map<string, Set<'size' | 'color' | 'rotate'>>()

const aspect = props.image.preview.width / props.image.preview.height

const pointsOf = (points: Point[]) => points.map(({ x, y }) => `${x},${y}`).join(' ')
/** 正在拖的选区还没定下来，先画拖到的样子 */
const isHeld = (item: TextPatch) => Boolean(held.value?.quad) && item.id === held.value?.id
const quadOf = (item: TextPatch) => (isHeld(item) && held.value?.quad) || item.quad
/** 有轮廓时画轮廓，拖动时画四个角连成的框 */
const lineOf = (item: TextPatch) => pointsOf((!isHeld(item) && item.outline) || quadOf(item))
/** 轮廓是圆的、有尾巴时，再用虚线标出四个角围住的范围 */
const cornersShown = (item: TextPatch) =>
  item.id === selectedId.value &&
  item.outline !== null &&
  !isHeld(item) &&
  polygonArea(item.outline) < polygonArea(item.quad) * 0.92
/** 现在的选区是贴着底板、贴着字，还是自己调的 */
const shapeKind = computed(() => {
  if (!patch.value?.auto) return 'manual'
  return patch.value.outline ? 'panel' : 'text'
})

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

function styleFor(shape: PatchShape) {
  const { preview } = props.image
  const { reading, view: local } = readPatch(preview, shape)
  return { reading, style: matchStyle(reading, local, shape, preview.width, preview.height) }
}

/** 新画了一个框，或点中了一个气泡 */
function addPatch(shape: PatchShape) {
  const { reading, style } = styleFor(shape)
  const added = createCaption({ imageId: props.image.id, ...style })
  const next: TextPatch = {
    ...shape,
    id: createId('patch'),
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

/** 选区变了，重新认一遍 */
function reshape(item: TextPatch, shape: PatchShape) {
  const { reading, style } = styleFor(shape)
  Object.assign(item, shape)
  const target = captions.value.find(({ id }) => id === item.captionId)
  const kept = tuned.get(item.id)
  if (target) {
    Object.assign(target, style, {
      ...(kept?.has('size') && { size: target.size }),
      ...(kept?.has('color') && { color: target.color }),
      ...(kept?.has('rotate') && { rotate: target.rotate }),
      bold: target.bold,
    })
  }
  setNote(item.id, reading)
}

/** 手动调整后的选区照原样用 */
const manual = (quad: Quad): PatchShape => ({ quad, outline: null, auto: false })

/** 按现在的位置重新贴合 */
function refit(item: TextPatch) {
  const { x, y, width, height } = boundsOf(item.quad)
  const box = spanBox({ x, y }, { x: x + width, y: y + height })
  const shape = fitShape(props.image.preview, box) ?? plainShape(box)
  tuned.get(item.id)?.delete('rotate')
  reshape(item, shape)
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
    if (!patch.value || !roomRef.value || view.zoom === 1) return
    const box = boundsOf(patch.value.quad)
    settle(box.x + box.width / 2, box.y + box.height / 2)
  },
  { flush: 'post' },
)

/* ---------- 画框 ---------- */

const inputRef = ref<HTMLTextAreaElement | null>(null)
const cursor = ref('crosshair')

interface Held {
  pointer: number
  /** 正在改的选区；空字符串表示在画新的 */
  id: string
  part: QuadPart
  x: number
  y: number
  from: Quad | null
  /** 正在画的新框 */
  box: WallpaperRect | null
  /** 拖动后的选区 */
  quad: Quad | null
}
const held = ref<Held | null>(null)
/** 点的地方没找到气泡或牌子 */
const missed = ref(false)

function locate(event: PointerEvent) {
  const rect = frameRef.value!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    width: rect.width,
    height: rect.height,
  }
}

/** 先看正在改的选区，再看别的，都不在上面就画新的 */
function pick(event: PointerEvent): { id: string; part: QuadPart } {
  const { x, y, width, height } = locate(event)
  const point = { x: x * width, y: y * height }
  const reach = event.pointerType === 'mouse' ? 8 : 18
  if (patch.value) {
    const part = partAt(scalePoints(patch.value.quad, width, height), point, reach)
    if (part !== 'draw') return { id: patch.value.id, part }
  }
  const other = patches.value.find(({ quad }) => insidePolygon(quad, { x, y }))
  return other ? { id: other.id, part: 'move' } : { id: '', part: 'draw' }
}

/** 拖边时按边的方向给出对应的光标 */
function cursorOf({ id, part }: ReturnType<typeof pick>, width: number, height: number) {
  if (part === 'draw') return 'crosshair'
  if (part === 'move') return 'move'
  if ('corner' in part) return 'grab'
  const quad = scalePoints(patches.value.find((item) => item.id === id)!.quad, width, height)
  const [a, b] = [quad[part.edge], quad[(part.edge + 1) % 4]]
  const turn = Math.round((Math.atan2(b.y - a.y, b.x - a.x) / Math.PI) * 4) & 3
  return ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize'][turn]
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
  missed.value = false
  const { id, part } = pick(event)
  if (!id && patches.value.length >= MAX_PATCHES) return
  if (id) selectedId.value = id
  const from = patches.value.find((item) => item.id === id)?.quad ?? null
  const { x, y } = locate(event)
  held.value = { pointer: event.pointerId, id, part, x, y, from, box: null, quad: null }
}

function onPointerMove(event: PointerEvent) {
  if (touches.size > 1) {
    if (touches.has(event.pointerId)) pinch(event)
    return
  }
  if (!held.value) {
    if (event.pointerType === 'mouse') {
      const { width, height } = locate(event)
      cursor.value = cursorOf(pick(event), width, height)
    }
    return
  }
  const grab = held.value
  if (event.pointerId !== grab.pointer) return
  const point = locate(event)
  const [dx, dy] = [(point.x - grab.x) * point.width, (point.y - grab.y) * point.height]
  if (!grab.box && !grab.quad && Math.hypot(dx, dy) < TAP) return
  if (!grab.from) grab.box = spanBox(grab, point)
  else if (grab.part !== 'draw') {
    const from = scalePoints(grab.from, point.width, point.height)
    const next = pullQuad(from, grab.part, dx, dy, MIN_SIDE)
    if (next)
      grab.quad = keepInside(scalePoints(next, 1 / point.width, 1 / point.height), grab.part)
  }
}

/** 移动时整体留在图片里；拖角和边时不超出图片 */
function keepInside(quad: Quad, part: QuadPart): Quad {
  const clamp = (value: number) => Math.min(1, Math.max(0, value))
  if (part !== 'move') return quad.map(({ x, y }) => ({ x: clamp(x), y: clamp(y) })) as Quad
  const { x, y, width, height } = boundsOf(quad)
  const back = (from: number, size: number) => Math.max(0, Math.min(from, 1 - size)) - from
  return quad.map((point) => ({
    x: point.x + back(x, width),
    y: point.y + back(y, height),
  })) as Quad
}

function onPointerEnd(event: PointerEvent) {
  touches.delete(event.pointerId)
  const grab = held.value
  if (!grab || event.pointerId !== grab.pointer) return
  held.value = null
  if (event.type === 'pointercancel') return
  const target = patches.value.find((item) => item.id === grab.id)
  if (target) {
    if (grab.quad) reshape(target, manual(grab.quad))
    return
  }
  const { width, height } = locate(event)
  const { preview } = props.image
  if (!grab.box) {
    // 点一下：直接选中那里的气泡或牌子
    const [rx, ry] = [TAP_SPOT / width, TAP_SPOT / height]
    const spot = spanBox({ x: grab.x - rx, y: grab.y - ry }, { x: grab.x + rx, y: grab.y + ry })
    const shape = fitShape(preview, spot, true)
    if (shape) addPatch(shape)
    else missed.value = true
  } else if (grab.box.width * width >= MIN_SIDE && grab.box.height * height >= MIN_SIDE) {
    // 太小多半是误触
    addPatch(fitShape(preview, grab.box) ?? plainShape(grab.box))
  }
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
  const { width, height } = props.image.preview
  const unit = Math.min(width, height) * 0.005
  const [dx, dy] = [step[0] * unit, step[1] * unit]
  const quad = scalePoints(item.quad, width, height)
  // 按住 Shift 时移动右边和下边，改变大小
  const part: QuadPart = event.shiftKey ? { edge: dx ? 1 : 2 } : 'move'
  const next = pullQuad(quad, part, dx, dy, unit * 4)
  if (next) reshape(item, manual(keepInside(scalePoints(next, 1 / width, 1 / height), part)))
}

/* ---------- 文字 ---------- */

function onInput(event: Event) {
  const field = event.target as HTMLTextAreaElement
  const next = limitLines(field.value)
  if (next !== field.value) field.value = next
  caption.value!.text = next
}

function tune(key: 'size' | 'color' | 'rotate') {
  const id = patch.value!.id
  tuned.set(id, (tuned.get(id) ?? new Set()).add(key))
}

function setSize(size: number) {
  tune('size')
  caption.value!.size = size
}

function setAngle(angle: number) {
  tune('rotate')
  caption.value!.rotate = angle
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
.rewrite-line {
  fill: none;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.rewrite-shape {
  outline: none;
}

.rewrite-shape:focus-visible .rewrite-line {
  stroke-width: 4;
}
</style>
