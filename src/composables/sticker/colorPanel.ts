/** 找出字下面的色块：聊天气泡、对话框、牌子、字幕条 */

import { edgePixels, spread, type PixelArea, type PixelRect, type Rgb } from './pixels'
import { maskHull, polygonArea, type Point } from './quad'

export interface TextPanel {
  /** 色块的范围；碰到画面边缘时可能还有一部分在外面 */
  rect: PixelRect
  /** 色块和它围住的字，长度为宽 × 高 */
  inside: Uint8Array
  /** 色块本身的像素 */
  ground: number[]
}

export interface FoundPanel extends TextPanel {
  /** 色块围住的、颜色明显不同的像素，多半是字 */
  held: number[]
  hull: Point[]
  /** 底色占了框的一大半 */
  large: boolean
  /** 确实围着字 */
  framed: boolean
}

/** 和色块颜色差这么多以内都算同一种颜色 */
const TOLERANCE = 12
/** 牌子上有明暗变化时，相邻像素差得很少就一直跟过去，但总共不能差太多 */
const DRIFT = 72
const DRIFT_STEP = 3
/** 差这么多以内仍可能是色块上的压缩杂色 */
const SPECK = 40

/** 框里最多的几种颜色，彼此有明显差别 */
function commonColors({ data, width }: PixelArea, box: PixelRect): Rgb[] {
  const bins = new Map<number, { count: number; sum: Rgb }>()
  for (let y = box.y; y < box.y + box.height; y += 1) {
    for (let x = box.x; x < box.x + box.width; x += 1) {
      const at = (y * width + x) * 4
      if (data[at + 3] < 250) continue
      const key = ((data[at] >> 3) << 10) | ((data[at + 1] >> 3) << 5) | (data[at + 2] >> 3)
      let bin = bins.get(key)
      if (!bin) bins.set(key, (bin = { count: 0, sum: [0, 0, 0] }))
      bin.count += 1
      for (let c = 0; c < 3; c += 1) bin.sum[c] += data[at + c]
    }
  }
  const colors: Rgb[] = []
  for (const { count, sum } of [...bins.values()].sort((m, n) => n.count - m.count).slice(0, 12)) {
    const color = sum.map((value) => value / count) as Rgb
    const known = colors.some((other) =>
      other.every((value, c) => Math.abs(value - color[c]) <= TOLERANCE),
    )
    if (!known) colors.push(color)
    if (colors.length === 3) break
  }
  return colors
}

/** 以 base 为底色的色块；和外面没有清楚的界线时返回 null */
function panelOf(
  { data, width, height }: PixelArea,
  box: PixelRect,
  base: Rgb,
  drift: number,
): FoundPanel | null {
  const off = new Uint8Array(width * height)
  for (let index = 0; index < off.length; index += 1) {
    const at = index * 4
    off[index] =
      data[at + 3] < 250
        ? 255
        : Math.max(
            Math.abs(data[at] - base[0]),
            Math.abs(data[at + 1] - base[1]),
            Math.abs(data[at + 2] - base[2]),
          )
  }
  const step = (a: number, b: number) =>
    Math.max(
      Math.abs(data[a * 4] - data[b * 4]),
      Math.abs(data[a * 4 + 1] - data[b * 4 + 1]),
      Math.abs(data[a * 4 + 2] - data[b * 4 + 2]),
    )
  const open = (index: number, from: number) =>
    off[index] <= TOLERANCE ||
    (off[index] <= drift && from !== index && step(index, from) <= DRIFT_STEP)
  // 同样颜色的可能有好几块，取在框里占得最多的那块
  const seen = new Uint8Array(width * height)
  let ground: number[] = []
  let most = 0
  for (let y = box.y; y < box.y + box.height; y += 1) {
    for (let x = box.x; x < box.x + box.width; x += 1) {
      const start = y * width + x
      if (seen[start] || off[start] > TOLERANCE) continue
      const part = spread(width, height, [start], open, seen)
      if (part.length <= most) continue
      let count = 0
      for (const index of part) {
        const px = index % width
        const py = (index - px) / width
        if (px >= box.x && px < box.x + box.width && py >= box.y && py < box.y + box.height) {
          count += 1
        }
      }
      if (count > most) [ground, most] = [part, count]
    }
  }
  if (most < box.width * box.height * 0.08) return null
  const solid = new Uint8Array(width * height)
  for (const index of ground) solid[index] = 1

  // 从四边走进来能到的都在色块外面；到不了的是色块围住的字
  const outside = new Uint8Array(width * height)
  const border = edgePixels(width, height)
  if (!spread(width, height, border, (index) => !solid[index], outside).length) return null

  // 界线两侧颜色相差明显才是色块；渐变里的颜色是慢慢变的
  const jumps: number[] = []
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (const index of ground) {
    const x = index % width
    const y = (index - x) / width
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
    // 左右看 1 个像素，上下看一行；两侧各退开一点再比较，避开边缘的过渡色
    if (x >= 1 && x < width - 3 && outside[index + 1]) jumps.push(step(index + 3, index - 1))
    if (x >= 3 && x < width - 1 && outside[index - 1]) jumps.push(step(index - 3, index + 1))
    if (y >= 1 && y < height - 3 && outside[index + width]) {
      jumps.push(step(index + width * 3, index - width))
    }
    if (y >= 3 && y < height - 1 && outside[index - width]) {
      jumps.push(step(index - width * 3, index + width))
    }
  }
  // 字压在界线上时，字的边也会算进来，所以要求大部分界线都清楚
  jumps.sort((a, b) => a - b)
  if (jumps.length < 8 || jumps[Math.floor(jumps.length * 0.2)] < 8) return null

  const inside = outside.map((value) => 1 - value)
  const held: number[] = []
  let plain = 0
  for (let index = 0; index < inside.length; index += 1) {
    if (!inside[index]) continue
    if (!solid[index] && off[index] > SPECK) held.push(index)
    else plain += 1
  }
  const hull = maskHull(inside, width, height)
  // “国”“口”这样的字也围着一块地方，但笔画占不到这么多
  const full = plain >= polygonArea(hull) * 0.58
  return {
    rect: { x: left, y: top, width: right - left, height: bottom - top },
    inside,
    ground,
    held,
    hull,
    large: full && most >= box.width * box.height * 0.3,
    framed: full && held.length > ground.length * 0.005,
  }
}

/** 碰到了几条边 */
const reached = ({ rect }: FoundPanel, { width, height }: PixelArea) =>
  [rect.x <= 0, rect.y <= 0, rect.x + rect.width >= width, rect.y + rect.height >= height].filter(
    Boolean,
  ).length

/**
 * 框里可能的色块，从里到外排列：一层套一层时，最里面、确实围着字的排在前面，
 * 没有字的空牌子排在最后。整片都是同一种背景、渐变或花纹时为空
 */
export function findPanels(area: PixelArea, box: PixelRect): FoundPanel[] {
  const found = commonColors(area, box).map((color) => {
    const loose = panelOf(area, box, color, DRIFT)
    if (loose && reached(loose, area) < 3) return loose
    // 顺着柔和的阴影跟到了外面，改用严格的标准再找一次
    return panelOf(area, box, color, 0) ?? loose
  })
  const framed = found
    .filter((panel): panel is FoundPanel => Boolean(panel?.framed))
    .sort((m, n) => polygonArea(m.hull) - polygonArea(n.hull))
  const [first] = found
  return first?.large && !first.framed ? [...framed, first] : framed
}
