import type { WallpaperRect } from '@/composables/wallpaper/types'
import type { PopAdjust, PopCut } from './types'

/** 场景里的尺寸，画框中心是原点 */
export const FRAME = { width: 2.5, height: 3.5 }
/** 画框里露出画面的开口；下面留出说明区 */
export const OPENING = { left: -1.02, right: 1.02, top: 1.52, bottom: -1 }

/** 照片边缘截断的地方，至少藏到画框后面这么多，转动时才不会露出断口 */
const HIDDEN = 0.2
/** 完整的人物脚下留的空隙 */
const FLOOR = 0.08
/** 头顶探出开口的高度 */
const POP = 0.2
/** 人物最多是开口宽度的几倍；下面被截断的照片要窄一些，转动时平直的断口才不会伸到画框外 */
const SPREAD = { whole: 1.16, cut: 0.97 }
/**
 * 人物贴着照片边缘的长度占人物宽高的多少，就算被截断。
 * 透明底的图常常贴着轮廓裁切，鼻尖、脚底碰到边缘不算
 */
const TOUCH = {
  photo: { side: 0.02, bottom: 0.03 },
  transparent: { side: 0.12, bottom: 0.2 },
}

export interface PopPlacement {
  /** 整张照片的中心和大小 */
  x: number
  y: number
  width: number
  height: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** 沿照片的三条边找最长的一段接触；alpha 是缩小后的遮罩 */
export function measureCut(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  subject: WallpaperRect,
  kind: keyof typeof TOUCH,
): PopCut {
  const longest = (count: number, at: (index: number) => number) => {
    let best = 0
    let run = 0
    for (let i = 0; i < count; i += 1) {
      run = alpha[at(i)] > 110 ? run + 1 : 0
      best = Math.max(best, run)
    }
    return best / count
  }
  const { side, bottom } = TOUCH[kind]
  return {
    left: longest(height, (y) => y * width) > subject.height * side,
    right: longest(height, (y) => y * width + width - 1) > subject.height * side,
    bottom: longest(width, (x) => (height - 1) * width + x) > subject.width * bottom,
  }
}

/** 自动构图：人物站在画框里，头顶探出去；ratio 是照片的宽高比 */
export function placeSubject(
  subject: WallpaperRect,
  cut: PopCut,
  ratio: number,
  adjust: PopAdjust,
): PopPlacement {
  const openWidth = OPENING.right - OPENING.left
  const openHeight = OPENING.top - OPENING.bottom
  const tall = (openHeight + POP + (cut.bottom ? HIDDEN : -FLOOR)) / subject.height
  const wide = (openWidth * (cut.bottom ? SPREAD.cut : SPREAD.whole)) / (ratio * subject.width)
  let height = Math.min(tall, wide) * adjust.scale
  if (cut.left && cut.right) {
    height = Math.max(height, (openWidth + HIDDEN * 2) / (ratio * subject.width))
  }
  const width = height * ratio
  const half = (width * subject.width) / 2
  const middle = clamp(
    adjust.x,
    cut.right ? OPENING.right + HIDDEN - half : -Infinity,
    cut.left ? OPENING.left - HIDDEN + half : Infinity,
  )
  const foot = cut.bottom
    ? Math.min(OPENING.bottom - HIDDEN + adjust.y, OPENING.bottom - HIDDEN)
    : OPENING.bottom + FLOOR + adjust.y
  return {
    x: middle - (subject.x + subject.width / 2 - 0.5) * width,
    y: foot + (subject.y + subject.height - 0.5) * height,
    width,
    height,
  }
}
