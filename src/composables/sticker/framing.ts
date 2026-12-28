import type { WallpaperRect } from '@/composables/wallpaper/types'
import type { StickerFit, StickerPlacement } from './types'

/** 人物四周留出的空隙，给白边和动效用 */
const MARGIN = 0.05

export interface Framing {
  /** 1 个画面像素对应多少个画面边长 */
  scale: number
  /** 画面中心所在的位置，0 到 1 */
  x: number
  y: number
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/**
 * 自动取景：
 * - cover 铺满方格，竖幅照片偏上取景，避免切掉头
 * - contain 完整放进方格
 * - subject 让抠出的人物占满方格；照片里被下边缘截断的身体贴着底边，不会悬空
 */
export function frameOf(
  width: number,
  height: number,
  fit: StickerFit,
  subject: WallpaperRect | null,
  placement: StickerPlacement,
): Framing {
  let scale = Math.max(1 / width, 1 / height)
  let x = 0.5
  let y = 0.5
  if (fit === 'contain') scale = Math.min(1 / width, 1 / height)
  else if (fit === 'subject' && subject) {
    const boxWidth = subject.width * width
    const boxHeight = subject.height * height
    const cropped = subject.y + subject.height > 0.97
    const room = 1 - MARGIN * 2
    scale = Math.min(room / boxWidth, (cropped ? 1 - MARGIN : room) / boxHeight)
    x = 0.5 + (0.5 - (subject.x + subject.width / 2)) * width * scale
    const top = cropped ? 1 - boxHeight * scale : (1 - boxHeight * scale) / 2
    y = top + (0.5 - subject.y) * height * scale
  } else if (height > width) y = 0.5 + (height * scale - 1) * 0.3
  // 以方格中心为基准缩放，再加上手动移动的距离
  return {
    scale: scale * placement.zoom,
    x: 0.5 + (x - 0.5) * placement.zoom + placement.x,
    y: 0.5 + (y - 0.5) * placement.zoom + placement.y,
  }
}

export const MIN_ZOOM = 0.4
export const MAX_ZOOM = 4

export function movePlacement(placement: StickerPlacement, dx: number, dy: number) {
  const limit = Math.max(1, placement.zoom)
  placement.x = clamp(placement.x + dx, -limit, limit)
  placement.y = clamp(placement.y + dy, -limit, limit)
}

/** 以 point 为中心缩放，手指或鼠标指着的地方不动 */
export function zoomPlacement(
  placement: StickerPlacement,
  factor: number,
  point: { x: number; y: number } = { x: 0.5, y: 0.5 },
) {
  const zoom = clamp(placement.zoom * factor, MIN_ZOOM, MAX_ZOOM)
  const ratio = zoom / placement.zoom
  placement.x = (point.x - 0.5) * (1 - ratio) + placement.x * ratio
  placement.y = (point.y - 0.5) * (1 - ratio) + placement.y * ratio
  placement.zoom = zoom
}

/** 多帧人物范围的并集，整段视频用同一个取景，不会一帧一跳 */
export function unionRect(rects: (WallpaperRect | null)[]): WallpaperRect | null {
  const found = rects.filter((rect): rect is WallpaperRect => rect !== null)
  if (!found.length) return null
  const left = Math.min(...found.map((rect) => rect.x))
  const top = Math.min(...found.map((rect) => rect.y))
  const right = Math.max(...found.map((rect) => rect.x + rect.width))
  const bottom = Math.max(...found.map((rect) => rect.y + rect.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}
