import type { WallpaperRect } from '@/composables/wallpaper/types'

/** 框的四边和四角，按方位命名 */
export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
export type CropAction = CropHandle | 'move' | 'draw'

interface Point {
  x: number
  y: number
}
interface Size {
  width: number
  height: number
}

/** 框的位置和大小都是占整个画面的比例，0 到 1 */
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))

/** 从一点拖到另一点画出的框；拖到画面外时停在边上 */
export function spanBox(from: Point, to: Point): WallpaperRect {
  const [x1, x2] = [clamp(from.x), clamp(to.x)]
  const [y1, y2] = [clamp(from.y), clamp(to.y)]
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  }
}

/** 移动时大小不变，整个框留在画面里 */
export function moveBox(box: WallpaperRect, dx: number, dy: number): WallpaperRect {
  return {
    ...box,
    x: clamp(box.x + dx, 0, 1 - box.width),
    y: clamp(box.y + dy, 0, 1 - box.height),
  }
}

/** 拖动边或角，对面的边不动；最小到 min，不会翻过去 */
export function resizeBox(
  box: WallpaperRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  min: Size,
): WallpaperRect {
  let [left, top, right, bottom] = [box.x, box.y, box.x + box.width, box.y + box.height]
  if (handle.includes('w')) left = clamp(left + dx, 0, Math.max(0, right - min.width))
  if (handle.includes('e')) right = clamp(right + dx, Math.min(1, left + min.width), 1)
  if (handle.includes('n')) top = clamp(top + dy, 0, Math.max(0, bottom - min.height))
  if (handle.includes('s')) bottom = clamp(bottom + dy, Math.min(1, top + min.height), 1)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** 变成正方形：以原来的框为中心，尽量不丢掉已经框住的内容。aspect 是画面的宽除以高 */
export function squareBox(box: WallpaperRect | null, aspect: number): WallpaperRect {
  const from = box ?? { x: 0, y: 0, width: 1, height: 1 }
  // 以画面高度为单位计算边长，不能超过画面的短边
  const side = Math.min(Math.max(from.width * aspect, from.height), aspect, 1)
  const [width, height] = [side / aspect, side]
  const centered = {
    x: from.x + (from.width - width) / 2,
    y: from.y + (from.height - height) / 2,
    width,
    height,
  }
  return moveBox(centered, 0, 0)
}

/** 按下的位置对应什么操作；reach 是边和角的感应范围，框很小时向内缩窄，保证还能移动 */
export function actionAt(box: WallpaperRect | null, point: Point, reach: Size): CropAction {
  if (!box) return 'draw'
  const [right, bottom] = [box.x + box.width, box.y + box.height]
  if (
    point.x < box.x - reach.width ||
    point.x > right + reach.width ||
    point.y < box.y - reach.height ||
    point.y > bottom + reach.height
  )
    return 'draw'
  const inX = Math.min(reach.width, box.width / 4)
  const inY = Math.min(reach.height, box.height / 4)
  const vertical = point.y < box.y + inY ? 'n' : point.y > bottom - inY ? 's' : ''
  const horizontal = point.x < box.x + inX ? 'w' : point.x > right - inX ? 'e' : ''
  return `${vertical}${horizontal}` === '' ? 'move' : (`${vertical}${horizontal}` as CropHandle)
}

/** 以框为中心放大 factor 倍，碰到画面边缘就停 */
export function growBox(box: WallpaperRect, factor: number): WallpaperRect {
  const width = Math.min(1, box.width * factor)
  const height = Math.min(1, box.height * factor)
  const x = box.x + (box.width - width) / 2
  const y = box.y + (box.height - height) / 2
  return moveBox({ x, y, width, height }, 0, 0)
}

/** 换算成视频原画里的像素范围，取整后不超出画面 */
export function cropPixels(box: WallpaperRect | null, width: number, height: number) {
  if (!box) return { x: 0, y: 0, width, height }
  const x = clamp(Math.round(box.x * width), 0, width - 1)
  const y = clamp(Math.round(box.y * height), 0, height - 1)
  return {
    x,
    y,
    width: clamp(Math.round(box.width * width), 1, width - x),
    height: clamp(Math.round(box.height * height), 1, height - y),
  }
}
