import type {
  WallpaperCell,
  WallpaperDevice,
  WallpaperPhoto,
  WallpaperRect,
  WallpaperSettings,
  WallpaperSize,
} from './types'

export const MAX_PHOTOS = 4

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

const T = 1 / 3

/** 按设备和照片数量给出的版式，第一个是默认版式 */
const LAYOUTS: Record<WallpaperDevice, Record<number, WallpaperCell[][]>> = {
  phone: {
    1: [[[0, 0, 1, 1]], [[0, 0.3, 1, 0.7]], [[0, 0.22, 1, 0.56]]],
    2: [
      [
        [0, 0, 1, 0.5],
        [0, 0.5, 1, 0.5],
      ],
      [
        [0, 0, 1, 0.36],
        [0, 0.36, 1, 0.64],
      ],
      [
        [0, 0, 0.5, 1],
        [0.5, 0, 0.5, 1],
      ],
    ],
    3: [
      [
        [0, 0, 1, T],
        [0, T, 1, T],
        [0, 2 * T, 1, T],
      ],
      [
        [0, 0, 0.5, 0.36],
        [0.5, 0, 0.5, 0.36],
        [0, 0.36, 1, 0.64],
      ],
      [
        [0, 0, 1, 0.58],
        [0, 0.58, 0.5, 0.42],
        [0.5, 0.58, 0.5, 0.42],
      ],
    ],
    4: [
      [
        [0, 0, 0.5, 0.5],
        [0.5, 0, 0.5, 0.5],
        [0, 0.5, 0.5, 0.5],
        [0.5, 0.5, 0.5, 0.5],
      ],
      [
        [0, 0, 0.5, 0.42],
        [0.5, 0, 0.5, 0.3],
        [0, 0.42, 0.5, 0.58],
        [0.5, 0.3, 0.5, 0.7],
      ],
      [
        [0, 0, 1, 0.25],
        [0, 0.25, 1, 0.25],
        [0, 0.5, 1, 0.25],
        [0, 0.75, 1, 0.25],
      ],
    ],
  },
  pc: {
    1: [[[0, 0, 1, 1]], [[0.42, 0, 0.58, 1]], [[0.25, 0.12, 0.5, 0.88]]],
    2: [
      [
        [0, 0, 0.5, 1],
        [0.5, 0, 0.5, 1],
      ],
      [
        [0, 0, 0.64, 1],
        [0.64, 0, 0.36, 1],
      ],
      [
        [0, 0, 0.36, 1],
        [0.36, 0, 0.64, 1],
      ],
    ],
    3: [
      [
        [0, 0, T, 1],
        [T, 0, T, 1],
        [2 * T, 0, T, 1],
      ],
      [
        [0, 0, 0.6, 1],
        [0.6, 0, 0.4, 0.5],
        [0.6, 0.5, 0.4, 0.5],
      ],
      [
        [0, 0, 0.27, 1],
        [0.27, 0, 0.46, 1],
        [0.73, 0, 0.27, 1],
      ],
    ],
    4: [
      [
        [0, 0, 0.25, 1],
        [0.25, 0, 0.25, 1],
        [0.5, 0, 0.25, 1],
        [0.75, 0, 0.25, 1],
      ],
      [
        [0, 0, 0.5, 0.5],
        [0.5, 0, 0.5, 0.5],
        [0, 0.5, 0.5, 0.5],
        [0.5, 0.5, 0.5, 0.5],
      ],
      [
        [0, 0, 0.46, 1],
        [0.46, 0, 0.27, 0.5],
        [0.73, 0, 0.27, 0.5],
        [0.46, 0.5, 0.54, 0.5],
      ],
    ],
  },
}

export function layoutsFor(device: WallpaperDevice, count: number): WallpaperCell[][] {
  return LAYOUTS[device][Math.min(MAX_PHOTOS, Math.max(1, count))]
}

/** 把比例换算成像素；靠画布边缘的一侧不留间距，由外边距控制 */
export function resolveCells(
  cells: WallpaperCell[],
  width: number,
  height: number,
  settings: WallpaperSettings,
): WallpaperRect[] {
  const unit = Math.min(width, height) / 100
  const margin = settings.margin * unit
  const half = (settings.gap * unit) / 2
  const areaWidth = width - margin * 2
  const areaHeight = height - margin * 2
  const inset = (edge: number) => (edge < 0.001 || edge > 0.999 ? 0 : half)

  return cells.map(([x, y, w, h]) => {
    const left = margin + x * areaWidth + inset(x)
    const top = margin + y * areaHeight + inset(y)
    const right = margin + (x + w) * areaWidth - inset(x + w)
    const bottom = margin + (y + h) * areaHeight - inset(y + h)
    return { x: left, y: top, width: right - left, height: bottom - top }
  })
}

/** 照片在画布上的实际范围，始终铺满格子 */
export function placePhoto(photo: WallpaperPhoto, cell: WallpaperRect): WallpaperRect {
  const { width, height } = photo.source
  const scale = Math.max(cell.width / width, cell.height / height) * photo.placement.zoom
  const drawnWidth = width * scale
  const drawnHeight = height * scale
  return {
    x: cell.x + (cell.width - drawnWidth) / 2 + (photo.placement.x * (drawnWidth - cell.width)) / 2,
    y:
      cell.y +
      (cell.height - drawnHeight) / 2 +
      (photo.placement.y * (drawnHeight - cell.height)) / 2,
    width: drawnWidth,
    height: drawnHeight,
  }
}

const clampUnit = (value: number) => Math.min(1, Math.max(-1, value))

/** 按画布像素平移，自动限制在可移动范围内 */
export function panPhoto(photo: WallpaperPhoto, cell: WallpaperRect, dx: number, dy: number) {
  const drawn = placePhoto(photo, cell)
  const slackX = (drawn.width - cell.width) / 2
  const slackY = (drawn.height - cell.height) / 2
  if (slackX > 0.5) photo.placement.x = clampUnit(photo.placement.x + dx / slackX)
  if (slackY > 0.5) photo.placement.y = clampUnit(photo.placement.y + dy / slackY)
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
  const before = placePhoto(photo, cell)
  const u = (focusX - before.x) / before.width
  const v = (focusY - before.y) / before.height
  photo.placement.zoom = Math.min(4, Math.max(1, photo.placement.zoom * factor))
  const after = placePhoto(photo, cell)
  panPhoto(photo, cell, focusX - (after.x + u * after.width), focusY - (after.y + v * after.height))
}

/** 识别到人物后自动构图：头部和上半身放在格子中间偏上 */
export function framePhoto(photo: WallpaperPhoto, cell: WallpaperRect) {
  if (!photo.subject || photo.placement.touched) return
  const drawn = placePhoto(photo, cell)
  const { x, y, width, height } = photo.subject
  const focusX = drawn.x + (x + width / 2) * drawn.width
  const focusY = drawn.y + (y + height * 0.36) * drawn.height
  panPhoto(photo, cell, cell.x + cell.width / 2 - focusX, cell.y + cell.height * 0.46 - focusY)
  photo.placement.touched = false
}
