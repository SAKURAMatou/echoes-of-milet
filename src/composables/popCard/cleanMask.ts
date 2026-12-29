import { boxBlur } from '@/composables/wallpaper/boxBlur'
import { distanceField, label } from './outline'

/** 边缘最多收紧到这个程度 */
const MAX_CRISP = 6
/** 主体外面保留几个像素的半透明过渡；没有收紧过的遮罩可能带着细发丝，多留一些 */
const FRINGE = { crisp: 3, soft: 12 }

/**
 * 印刷前整理放大后的遮罩：抹平放大露出的锯齿，再收紧发虚的边缘，最后去掉飘着的小碎片。
 * zoom 是遮罩被放大的倍数，speck 是碎片的面积上限（像素）
 */
export function cleanMask(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  zoom: number,
  speck: number,
): Uint8ClampedArray {
  let field = Float32Array.from(alpha, (value) => value / 255)
  const enlarged = zoom > 1.2
  if (enlarged) {
    // 锯齿的宽度就是放大的倍数，抹两遍接近高斯模糊
    const radius = Math.max(1, Math.round(zoom * 0.7))
    field = boxBlur(boxBlur(field, width, height, radius), width, height, radius)
    const crisp = Math.min(MAX_CRISP, zoom * 1.5)
    field = field.map((value) => Math.min(1, Math.max(0, (value - 0.5) * crisp + 0.5)))
  }
  const { labels, areas } = label(field, width)
  const largest = Math.max(...areas)
  const kept = Uint8ClampedArray.from(labels, (id) =>
    id && (areas[id] >= speck || areas[id] === largest) ? 255 : 0,
  )
  // 很淡的碎片不会被算成一块，所以按离主体的距离来去掉
  const distance = distanceField(kept, width, height)
  const fringe = enlarged ? FRINGE.crisp : FRINGE.soft
  field = field.map((value, index) => (distance[index] > fringe ? 0 : value))
  return Uint8ClampedArray.from(field, (value) => value * 255)
}
