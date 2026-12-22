import { stickerBox } from './stickers'
import type { WallpaperSticker } from './types'

/** 对齐参考线，at 是相对画面宽或高的比例 */
export interface SnapGuide {
  axis: 'x' | 'y'
  at: number
}

interface Area {
  width: number
  height: number
}

/**
 * 拖动图层时靠近画面中线、边缘或其他图层的中心就对齐过去。
 * x、y 是没有吸附时的位置，reach 是成品像素里的吸附距离。
 */
export function snapPosition(
  sticker: WallpaperSticker,
  position: { x: number; y: number },
  others: WallpaperSticker[],
  { width, height }: Area,
  reach: number,
) {
  const box = stickerBox(sticker, width, height)
  // 转过角度的图层没有水平或垂直的边，只对齐中心
  const straight = sticker.rotation % 180 === 0
  const guides: SnapGuide[] = []

  const snap = (axis: 'x' | 'y', length: number, extent: number) => {
    const value = position[axis]
    const half = extent / 2 / length
    const targets = [
      { value: 0.5, at: 0.5 },
      ...(straight
        ? [
            { value: half, at: 0 },
            { value: 1 - half, at: 1 },
          ]
        : []),
      ...others.map((item) => ({ value: item[axis], at: item[axis] })),
    ]
    let best = reach / length
    let result = value
    let line: number | null = null
    for (const target of targets) {
      const distance = Math.abs(target.value - value)
      // 距离相同时保留靠前的，画面中线优先
      if (distance >= best) continue
      best = distance
      result = target.value
      line = target.at
    }
    if (line !== null) guides.push({ axis, at: line })
    return result
  }

  const x = snap('x', width, box.width)
  const y = snap('y', height, box.height)
  return { x, y, guides }
}
