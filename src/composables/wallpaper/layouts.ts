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
  /** 照片坐标系里的可移动距离，拖动时换算用 */
  slackX: number
  slackY: number
}

/** 旋转后的照片仍然铺满格子：把格子投影到照片坐标系里，按投影尺寸计算缩放 */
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
  const slackX = Math.max(0, (width - needWidth) / 2)
  const slackY = Math.max(0, (height - needHeight) / 2)
  const offsetX = placement.x * slackX
  const offsetY = placement.y * slackY
  return {
    centerX: cell.x + cell.width / 2 + offsetX * cos - offsetY * sin,
    centerY: cell.y + cell.height / 2 + offsetX * sin + offsetY * cos,
    width,
    height,
    angle,
    flip: placement.flip,
    slackX,
    slackY,
  }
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

const clampUnit = (value: number) => Math.min(1, Math.max(-1, value))

/** 按画布像素平移，自动限制在可移动范围内 */
export function panPhoto(photo: WallpaperPhoto, cell: WallpaperRect, dx: number, dy: number) {
  const { angle, slackX, slackY } = placePhoto(photo, cell)
  const localX = dx * Math.cos(angle) + dy * Math.sin(angle)
  const localY = dy * Math.cos(angle) - dx * Math.sin(angle)
  if (slackX > 0.5) photo.placement.x = clampUnit(photo.placement.x + localX / slackX)
  if (slackY > 0.5) photo.placement.y = clampUnit(photo.placement.y + localY / slackY)
  photo.placement.touched = true
}

/** 以画布上的一点为中心缩放 */
export function zoomPhoto(
  photo: WallpaperPhoto,
  cell: WallpaperRect,
  factor: number,
  focusX = cell.x + cell.width / 2,
  focusY = cell.y + cell.height / 2,
) {
  const { u, v } = canvasToPhoto(placePhoto(photo, cell), focusX, focusY)
  photo.placement.zoom = Math.min(4, Math.max(1, photo.placement.zoom * factor))
  const after = photoToCanvas(placePhoto(photo, cell), u, v)
  panPhoto(photo, cell, focusX - after.x, focusY - after.y)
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
