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

/** 识别到人物后自动构图：头部和上半身放在格子中间偏上 */
export function framePhoto(photo: WallpaperPhoto, cell: WallpaperRect) {
  if (!photo.subject || photo.placement.touched) return
  const { x, y, width, height } = photo.subject
  const focus = photoToCanvas(placePhoto(photo, cell), x + width / 2, y + height * 0.36)
  panPhoto(photo, cell, cell.x + cell.width / 2 - focus.x, cell.y + cell.height * 0.46 - focus.y)
  photo.placement.touched = false
}

/** 一条可以拖动的分割线：移动时，两侧相接的格子一起变 */
export interface WallpaperDivider {
  id: string
  /** x 表示竖线（左右拖），y 表示横线（上下拖） */
  axis: 'x' | 'y'
  position: number
  /** 线段在另一个方向上的范围 */
  start: number
  end: number
  /** 线的左侧或上方的格子、右侧或下方的格子 */
  before: number[]
  after: number[]
  min: number
  max: number
}

const EPSILON = 0.002
const MIN_CELL = 0.12

export function findDividers(cells: readonly WallpaperCell[]): WallpaperDivider[] {
  const dividers: WallpaperDivider[] = []
  for (const axis of ['x', 'y'] as const) {
    const main = axis === 'x' ? 0 : 1
    const cross = 1 - main
    const near = (cell: WallpaperCell) => cell[main]
    const far = (cell: WallpaperCell) => cell[main] + cell[main + 2]
    const positions: number[] = []
    for (const cell of cells) {
      for (const edge of [near(cell), far(cell)]) {
        const interior = edge > EPSILON && edge < 1 - EPSILON
        if (interior && !positions.some((item) => Math.abs(item - edge) < EPSILON)) {
          positions.push(edge)
        }
      }
    }

    for (const position of positions.sort((a, b) => a - b)) {
      const touching = cells.flatMap((cell, index) => {
        const before = Math.abs(far(cell) - position) < EPSILON
        const after = Math.abs(near(cell) - position) < EPSILON
        if (!before && !after) return []
        return [{ index, before, start: cell[cross], end: cell[cross] + cell[cross + 2] }]
      })
      // 同一条直线上互不重叠的线段可以分别拖动，例如田字格的上半截和下半截
      touching.sort((a, b) => a.start - b.start)
      const groups: (typeof touching)[] = []
      for (const item of touching) {
        const last = groups[groups.length - 1]
        const reach = last ? Math.max(...last.map((entry) => entry.end)) : -1
        if (last && item.start < reach - EPSILON) last.push(item)
        else groups.push([item])
      }
      groups.forEach((group, order) => {
        const before = group.filter((item) => item.before).map((item) => item.index)
        const after = group.filter((item) => !item.before).map((item) => item.index)
        dividers.push({
          id: `${axis}-${before.join('.')}-${after.join('.')}-${order}`,
          axis,
          position,
          start: Math.min(...group.map((item) => item.start)),
          end: Math.max(...group.map((item) => item.end)),
          before,
          after,
          min: Math.max(0.03, ...before.map((index) => near(cells[index]) + MIN_CELL)),
          max: Math.min(0.97, ...after.map((index) => far(cells[index]) - MIN_CELL)),
        })
      })
    }
  }
  return dividers
}

export function moveDivider(
  cells: readonly WallpaperCell[],
  divider: WallpaperDivider,
  target: number,
): WallpaperCell[] {
  const position = Math.min(divider.max, Math.max(divider.min, target))
  const main = divider.axis === 'x' ? 0 : 1
  return cells.map((cell, index) => {
    const next: [number, number, number, number] = [...cell]
    if (divider.before.includes(index)) next[main + 2] = position - cell[main]
    if (divider.after.includes(index)) {
      next[main] = position
      next[main + 2] = cell[main] + cell[main + 2] - position
    }
    return next
  })
}
