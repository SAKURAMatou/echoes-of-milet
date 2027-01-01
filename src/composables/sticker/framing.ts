import type { WallpaperRect } from '@/composables/wallpaper/types'
import { SQUARE, type StageShape, type StickerFit, type StickerPlacement } from './types'

/** 人物四周留出的空隙，给白边和动效用 */
const MARGIN = 0.05

export interface Framing {
  /** 素材的 1 个像素对应多长，以画面短边为单位 */
  scale: number
  /** 素材中心所在的位置，同样以画面短边为单位 */
  x: number
  y: number
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/**
 * 自动取景：
 * - cover 铺满画面，竖幅照片偏上取景，避免切掉头
 * - contain 完整放进画面
 * - subject 让抠出的人物占满画面；照片里被下边缘截断的身体贴着底边，不会悬空
 */
export function frameOf(
  width: number,
  height: number,
  fit: StickerFit,
  subject: WallpaperRect | null,
  placement: StickerPlacement,
  stage: StageShape = SQUARE,
): Framing {
  const [middleX, middleY] = [stage.width / 2, stage.height / 2]
  let scale = Math.max(stage.width / width, stage.height / height)
  let x = middleX
  let y = middleY
  if (fit === 'contain') scale = Math.min(stage.width / width, stage.height / height)
  else if (fit === 'subject' && subject) {
    const boxWidth = subject.width * width
    const boxHeight = subject.height * height
    const cropped = subject.y + subject.height > 0.97
    scale = Math.min(
      (stage.width - MARGIN * 2) / boxWidth,
      (stage.height - MARGIN * (cropped ? 1 : 2)) / boxHeight,
    )
    x = middleX + (0.5 - (subject.x + subject.width / 2)) * width * scale
    const top = cropped ? stage.height - boxHeight * scale : (stage.height - boxHeight * scale) / 2
    y = top + (0.5 - subject.y) * height * scale
  } else if (height > width) y = middleY + (height * scale - stage.height) * 0.3
  // 以画面中心为基准缩放，再加上手动移动的距离
  return {
    scale: scale * placement.zoom,
    x: middleX + (x - middleX) * placement.zoom + placement.x,
    y: middleY + (y - middleY) * placement.zoom + placement.y,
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
  point?: { x: number; y: number },
  stage: StageShape = SQUARE,
) {
  const zoom = clamp(placement.zoom * factor, MIN_ZOOM, MAX_ZOOM)
  const ratio = zoom / placement.zoom
  const [fromX, fromY] = point ? [point.x - stage.width / 2, point.y - stage.height / 2] : [0, 0]
  placement.x = fromX * (1 - ratio) + placement.x * ratio
  placement.y = fromY * (1 - ratio) + placement.y * ratio
  placement.zoom = zoom
}

/** 按素材的比例定出画面形状 */
export function shapeOf(width: number, height: number): StageShape {
  const short = Math.min(width, height)
  return { width: width / short, height: height / short }
}

/** 成品的像素尺寸 */
export function shapePixels(shape: StageShape, longEdge: number) {
  const scale = longEdge / Math.max(shape.width, shape.height)
  return {
    width: Math.max(1, Math.round(shape.width * scale)),
    height: Math.max(1, Math.round(shape.height * scale)),
  }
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
