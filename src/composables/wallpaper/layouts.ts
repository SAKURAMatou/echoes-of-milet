import { randomLayout, seededRandom, type LineStyle } from './cells'
import { cellSpan, createSplit, type ResolvedCell } from './dividers'
import type {
  WallpaperDevice,
  WallpaperLayout,
  WallpaperPhoto,
  WallpaperRect,
  WallpaperSize,
  WallpaperSplit,
} from './types'

/** 格子拼接最多几张照片；触屏设备内存小，少放一些 */
export const MAX_PHOTOS = 9
export const MAX_TOUCH_PHOTOS = 4

export const WALLPAPER_SIZES: Record<WallpaperDevice, WallpaperSize[]> = {
  phone: [
    { id: 'phone-1290', label: '1290 × 2796', width: 1290, height: 2796 },
    { id: 'phone-1170', label: '1170 × 2532', width: 1170, height: 2532 },
    { id: 'phone-1080', label: '1080 × 2400', width: 1080, height: 2400 },
    { id: 'phone-1440', label: '1440 × 3200', width: 1440, height: 3200 },
  ],
  pc: [
    { id: 'pc-2560', label: '2560 × 1440', width: 2560, height: 1440 },
    { id: 'pc-1920', label: '1920 × 1080', width: 1920, height: 1080 },
    { id: 'pc-2880', label: '2880 × 1800', width: 2880, height: 1800 },
    { id: 'pc-3840', label: '3840 × 2160', width: 3840, height: 2160 },
  ],
}

type SplitArguments = [
  position: number,
  before: WallpaperLayout,
  after: WallpaperLayout,
  shape?: Partial<WallpaperSplit>,
]
const vertical = (...options: SplitArguments) => createSplit('x', ...options)
const horizontal = (...options: SplitArguments) => createSplit('y', ...options)

/** 按设备和照片数量给出的版式，第一个是默认版式 */
const LAYOUTS: Record<WallpaperDevice, Record<number, WallpaperLayout[]>> = {
  phone: {
    1: [0, horizontal(0.3, null, 0), horizontal(0.22, null, horizontal(0.78, 0, null))],
    2: [
      horizontal(0.5, 0, 1),
      horizontal(0.36, 0, 1),
      vertical(0.5, 0, 1),
      horizontal(0.5, 0, 1, { slant: -0.09 }),
      horizontal(0.46, 0, 1, { curve: 'arc', bend: 0.08 }),
    ],
    3: [
      horizontal(1 / 3, 0, horizontal(2 / 3, 1, 2)),
      horizontal(0.36, vertical(0.5, 0, 1), 2),
      horizontal(0.58, 0, vertical(0.5, 1, 2)),
      horizontal(0.33, 0, horizontal(0.67, 1, 2, { slant: 0.06 }), { slant: -0.06 }),
      horizontal(0.57, 0, vertical(0.5, 1, 2, { slant: -0.12 }), { slant: 0.05 }),
    ],
    4: [
      horizontal(0.5, vertical(0.5, 0, 1), vertical(0.5, 2, 3)),
      vertical(0.5, horizontal(0.42, 0, 2), horizontal(0.3, 1, 3)),
      horizontal(0.25, 0, horizontal(0.5, 1, horizontal(0.75, 2, 3))),
      horizontal(0.5, vertical(0.5, 0, 1, { slant: -0.12 }), vertical(0.5, 2, 3, { slant: 0.12 }), {
        slant: -0.06,
      }),
    ],
  },
  pc: {
    1: [
      0,
      vertical(0.42, null, 0),
      vertical(0.25, null, vertical(0.75, horizontal(0.12, null, 0), null)),
    ],
    2: [
      vertical(0.5, 0, 1),
      vertical(0.64, 0, 1),
      vertical(0.36, 0, 1),
      vertical(0.5, 0, 1, { slant: -0.08 }),
      vertical(0.48, 0, 1, { curve: 'arc', bend: 0.07 }),
    ],
    3: [
      vertical(1 / 3, 0, vertical(2 / 3, 1, 2)),
      vertical(0.6, 0, horizontal(0.5, 1, 2)),
      vertical(0.27, 0, vertical(0.73, 1, 2)),
      vertical(0.34, 0, vertical(0.66, 1, 2, { slant: -0.06 }), { slant: -0.06 }),
      vertical(0.58, 0, horizontal(0.5, 1, 2, { slant: 0.08 }), { slant: -0.07 }),
    ],
    4: [
      vertical(0.25, 0, vertical(0.5, 1, vertical(0.75, 2, 3))),
      horizontal(0.5, vertical(0.5, 0, 1), vertical(0.5, 2, 3)),
      vertical(0.46, 0, horizontal(0.5, vertical(0.73, 1, 2), 3)),
      vertical(
        0.26,
        0,
        vertical(0.5, 1, vertical(0.74, 2, 3, { slant: -0.05 }), { slant: -0.05 }),
        { slant: -0.05 },
      ),
    ],
  },
}

/** 5 张以上不再逐个手写，用固定的随机种子生成，每次打开都一样 */
const MANY_STYLES: LineStyle[] = ['line', 'line', 'line', 'slant', 'curve']

export function layoutsFor(device: WallpaperDevice, count: number): WallpaperLayout[] {
  const cells = Math.min(MAX_PHOTOS, Math.max(1, count))
  const ratio = device === 'phone' ? 9 / 19.5 : 16 / 9
  return (LAYOUTS[device][cells] ??= MANY_STYLES.map((style, index) =>
    randomLayout(cells, ratio, [], style, seededRandom(cells * 31 + index * 7)),
  ))
}

/** 照片在画布上的实际位置：以 centerX/centerY 为中心旋转 angle（弧度）后绘制 */
export interface PlacedPhoto {
  centerX: number
  centerY: number
  width: number
  height: number
  angle: number
  flip: boolean
  /** 照片坐标系里相对格子中心的偏移，拖动时换算用 */
  offsetX: number
  offsetY: number
  /** 格子投影到照片坐标系里的尺寸 */
  needX: number
  needY: number
}

export const MIN_ZOOM = 0.2
export const MAX_ZOOM = 4
/** 拖得再远也留这么多在格子里，不会找不到照片 */
const KEEP_VISIBLE = 0.25
/** 位置数值的上限，由 KEEP_VISIBLE 决定 */
export const MAX_PLACE = 1 + 2 * (1 - KEEP_VISIBLE)

const clampTo = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value))
const slackOf = (size: number, need: number) => Math.max(0, (size - need) / 2)
/** 照片边缘与格子边缘对齐时的偏移；照片比格子大时是铺满的极限，比格子小时是完整露出的极限 */
const edgeOf = (size: number, need: number) => Math.abs(size - need) / 2
const limitOf = (size: number, need: number) =>
  (need + size) / 2 - KEEP_VISIBLE * Math.min(need, size)

function offsetFrom(value: number, size: number, need: number) {
  const inside = clampTo(value, 1)
  const offset = inside * slackOf(size, need) + ((value - inside) * need) / 2
  return clampTo(offset, limitOf(size, need))
}

function valueFrom(offset: number, previous: number, size: number, need: number) {
  const slack = slackOf(size, need)
  const beyond = Math.abs(offset) - slack
  if (beyond > 0.01) return Math.sign(offset) * (1 + (beyond * 2) / need)
  // 这个方向刚好贴合、没有余量时保留原来的位置，换版式后还能用上
  return slack > 0.5 ? clampTo(offset / slack, 1) : clampTo(previous, 1)
}

/** 缩放为 1 时旋转后的照片刚好铺满格子：把格子投影到照片坐标系里，按投影尺寸计算 */
export function placePhoto(photo: WallpaperPhoto, cell: WallpaperRect): PlacedPhoto {
  const { placement, source } = photo
  const angle = ((placement.quarter + placement.tilt) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const needWidth = cell.width * Math.abs(cos) + cell.height * Math.abs(sin)
  const needHeight = cell.width * Math.abs(sin) + cell.height * Math.abs(cos)
  const scale = Math.max(needWidth / source.width, needHeight / source.height) * placement.zoom
  const width = source.width * scale
  const height = source.height * scale
  const offsetX = offsetFrom(placement.x, width, needWidth)
  const offsetY = offsetFrom(placement.y, height, needHeight)
  return {
    centerX: cell.x + cell.width / 2 + offsetX * cos - offsetY * sin,
    centerY: cell.y + cell.height / 2 + offsetX * sin + offsetY * cos,
    width,
    height,
    angle,
    flip: placement.flip,
    offsetX,
    offsetY,
    needX: needWidth,
    needY: needHeight,
  }
}

/** 照片没有盖住整个格子 */
export function isExposed({ width, height, offsetX, offsetY, needX, needY }: PlacedPhoto) {
  return (
    Math.abs(offsetX) > (width - needX) / 2 + 0.5 || Math.abs(offsetY) > (height - needY) / 2 + 0.5
  )
}

/** 照片上的一点（0–1 比例）落在画布的哪里 */
export function photoToCanvas(placed: PlacedPhoto, u: number, v: number) {
  const x = (u - 0.5) * placed.width * (placed.flip ? -1 : 1)
  const y = (v - 0.5) * placed.height
  const cos = Math.cos(placed.angle)
  const sin = Math.sin(placed.angle)
  return { x: placed.centerX + x * cos - y * sin, y: placed.centerY + x * sin + y * cos }
}

function canvasToPhoto(placed: PlacedPhoto, x: number, y: number) {
  const dx = x - placed.centerX
  const dy = y - placed.centerY
  const cos = Math.cos(placed.angle)
  const sin = Math.sin(placed.angle)
  const localX = (dx * cos + dy * sin) * (placed.flip ? -1 : 1)
  return { u: localX / placed.width + 0.5, v: (dy * cos - dx * sin) / placed.height + 0.5 }
}

function moveTo(photo: WallpaperPhoto, placed: PlacedPhoto, offsetX: number, offsetY: number) {
  const { placement } = photo
  const { width, height, needX, needY } = placed
  placement.x = valueFrom(clampTo(offsetX, limitOf(width, needX)), placement.x, width, needX)
  placement.y = valueFrom(clampTo(offsetY, limitOf(height, needY)), placement.y, height, needY)
  placement.touched = true
}

function toLocal({ angle }: PlacedPhoto, dx: number, dy: number) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: dx * cos + dy * sin, y: dy * cos - dx * sin }
}

/** 移动后仍守住原来的边界：没露底的方向不会因此露底，已经拖出去的方向不受限制 */
function shiftInside(
  photo: WallpaperPhoto,
  cell: WallpaperRect,
  before: PlacedPhoto,
  dx: number,
  dy: number,
) {
  const now = placePhoto(photo, cell)
  const step = toLocal(now, dx, dy)
  const keep = (offset: number, was: number, size: number, need: number, oldSize: number) =>
    Math.abs(was) <= edgeOf(oldSize, need) + 0.5 ? clampTo(offset, edgeOf(size, need)) : offset
  moveTo(
    photo,
    now,
    keep(now.offsetX + step.x, before.offsetX, now.width, now.needX, before.width),
    keep(now.offsetY + step.y, before.offsetY, now.height, now.needY, before.height),
  )
}

/** 按画布像素平移，不会让原本铺满的格子露底 */
export function panPhoto(photo: WallpaperPhoto, cell: WallpaperRect, dx: number, dy: number) {
  shiftInside(photo, cell, placePhoto(photo, cell), dx, dy)
}

/** 一次拖动中手指走过的位置，包含在边缘处被挡住的那一段 */
export interface PhotoDrag {
  x: number
  y: number
}

/** hold 是边缘的阻尼：再多拖这么远（画布像素）照片才会离开边缘 */
export function startDrag(photo: WallpaperPhoto, cell: WallpaperRect, hold: number): PhotoDrag {
  const { width, height, offsetX, offsetY, needX, needY } = placePhoto(photo, cell)
  const undo = (offset: number, edge: number) =>
    Math.abs(offset) <= edge + 0.5 ? offset : offset + Math.sign(offset) * hold
  return { x: undo(offsetX, edgeOf(width, needX)), y: undo(offsetY, edgeOf(height, needY)) }
}

export function dragPhoto(
  photo: WallpaperPhoto,
  cell: WallpaperRect,
  drag: PhotoDrag,
  dx: number,
  dy: number,
  hold: number,
) {
  const placed = placePhoto(photo, cell)
  const step = toLocal(placed, dx, dy)
  const settle = (raw: number, edge: number) =>
    Math.abs(raw) <= edge ? raw : Math.sign(raw) * Math.max(edge, Math.abs(raw) - hold)
  drag.x = clampTo(drag.x + step.x, limitOf(placed.width, placed.needX) + hold)
  drag.y = clampTo(drag.y + step.y, limitOf(placed.height, placed.needY) + hold)
  moveTo(
    photo,
    placed,
    settle(drag.x, edgeOf(placed.width, placed.needX)),
    settle(drag.y, edgeOf(placed.height, placed.needY)),
  )
}

/** 以画布上的一点为中心缩放 */
export function zoomPhoto(
  photo: WallpaperPhoto,
  cell: WallpaperRect,
  factor: number,
  focusX = cell.x + cell.width / 2,
  focusY = cell.y + cell.height / 2,
) {
  const before = placePhoto(photo, cell)
  const { u, v } = canvasToPhoto(before, focusX, focusY)
  photo.placement.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, photo.placement.zoom * factor))
  const after = photoToCanvas(placePhoto(photo, cell), u, v)
  shiftInside(photo, cell, before, focusX - after.x, focusY - after.y)
}

/** 铺满格子，或缩小到整张都看得见 */
export function fitPhoto(photo: WallpaperPhoto, cell: WallpaperRect, whole: boolean) {
  const { placement } = photo
  if (whole) {
    placement.x = placement.y = 0
    const { width, height, angle } = placePhoto(photo, cell)
    const cos = Math.abs(Math.cos(angle))
    const sin = Math.abs(Math.sin(angle))
    const scale = Math.min(
      cell.width / (width * cos + height * sin),
      cell.height / (width * sin + height * cos),
    )
    placement.zoom = Math.max(MIN_ZOOM, placement.zoom * scale)
  } else {
    placement.zoom = Math.max(1, placement.zoom)
    placement.x = clampTo(placement.x, 1)
    placement.y = clampTo(placement.y, 1)
  }
  placement.touched = true
}

/** 识别到人物后自动构图：头部和上半身放在格子中间偏上，斜切的格子按实际形状取中间 */
export function framePhoto(photo: WallpaperPhoto, cell: ResolvedCell) {
  if (!photo.subject || photo.placement.touched) return
  let targetX = cell.x + cell.width / 2
  let targetY = cell.y + cell.height * 0.46
  for (let i = 0; i < 2; i += 1) {
    const [top, bottom] = cellSpan(cell, 'y', targetX)
    targetY = top + (bottom - top) * 0.46
    const [left, right] = cellSpan(cell, 'x', targetY)
    targetX = (left + right) / 2
  }
  const { x, y, width, height } = photo.subject
  const focus = photoToCanvas(placePhoto(photo, cell), x + width / 2, y + height * 0.36)
  panPhoto(photo, cell, targetX - focus.x, targetY - focus.y)
  photo.placement.touched = false
}
