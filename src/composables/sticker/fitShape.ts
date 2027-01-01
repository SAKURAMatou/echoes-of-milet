/** 选区自动贴合：有气泡、牌子时贴着它的轮廓，没有时贴着字 */

import { findPanels, type FoundPanel } from './colorPanel'
import { readText } from './eraseText'
import { dropThin, fillNicks, swell, type PixelArea, type PixelRect } from './pixels'
import {
  boundsOf,
  isUpright,
  maskHull,
  polygonArea,
  rectQuad,
  simplify,
  tightRect,
  tiltedRect,
  traceOutline,
  wrapQuad,
  type Point,
  type Quad,
} from './quad'

export interface FittedShape {
  quad: Quad
  /** 色块的实际轮廓；贴着字时为 null */
  outline: Point[] | null
}

/** 这一边是不是图片的边缘；不是的话，外面还有画面没看到 */
export interface AreaSides {
  left: boolean
  top: boolean
  right: boolean
  bottom: boolean
}

/** 框出来的范围和色块大小相差太多时，多半是整个页面，不是气泡 */
const MAX_TIMES = 10
/** 点一下时没有框可以比较，按占图片的比例算 */
const MAX_SHARE = 0.6

/** 图片压缩会在色块边缘咬出小缺口 */
const NICK = 5

const touching = ({ rect }: FoundPanel, { width, height }: PixelArea) => ({
  left: rect.x <= 0,
  top: rect.y <= 0,
  right: rect.x + rect.width >= width,
  bottom: rect.y + rect.height >= height,
})
const SIDES = ['left', 'top', 'right', 'bottom'] as const

/** 气泡的小尾巴、牌子的挂绳不算主体：先缩小再放大，细的部分就没了 */
function mainBody({ inside, hull }: FoundPanel, { width, height }: PixelArea) {
  const { quad } = tightRect(hull)
  const side = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
  const short = Math.min(side(quad[0], quad[1]), side(quad[1], quad[2]))
  const radius = short * 0.2
  const body = dropThin(inside, width, height, radius)
  // 普通的角只会被磨掉一点；伸出去很远的才是尾巴。没有尾巴时用原来的外形，角更准
  const around = swell(body, width, height, radius)
  const sticking = inside.reduce((sum, value, index) => sum + (value && !around[index] ? 1 : 0), 0)
  if (sticking < 4) return hull
  const core = maskHull(dropThin(inside, width, height, short * 0.3), width, height)
  return core.length > 2 && polygonArea(core) > polygonArea(hull) * 0.5 ? core : hull
}

/** 字的倾斜角度；字太少、看不出方向时为 0 */
function textTilt(letters: Uint8Array, width: number, height: number) {
  const hull = maskHull(letters, width, height)
  if (hull.length < 3) return 0
  const { angle, quad, area } = tightRect(hull)
  const [along, across] = [0, 1].map((index) =>
    Math.hypot(quad[index + 1].x - quad[index].x, quad[index + 1].y - quad[index].y),
  )
  const long = Math.max(along, across) / Math.max(1, Math.min(along, across))
  const upright = polygonArea(tiltedRect(hull, 0))
  return long >= 1.8 && Math.abs(angle) > 0.04 && area < upright * 0.9 ? angle : 0
}

/** 四个角：圆角长方形和牌子贴着四条边，圆形、椭圆的气泡跟着字的方向 */
function cornersOf(hull: Point[], tilt: () => number): Quad {
  const size = polygonArea(hull)
  const upright = tiltedRect(hull, 0)
  if (size >= polygonArea(upright) * 0.9) return upright
  const tight = tightRect(hull)
  const wrapped = wrapQuad(hull)
  const loose = wrapped ? polygonArea(wrapped) : Infinity
  if (Math.min(loose, tight.area) > size * 1.12) return tiltedRect(hull, tilt())
  return wrapped && loose < tight.area * 0.97 ? wrapped : tight.quad
}

/** 四个角都是尖的，整块也填得满；圆角和圆形的不算 */
function isSharp(quad: Quad, inside: Uint8Array, { width, height }: PixelArea) {
  const filled = inside.reduce((sum, value) => sum + value, 0)
  if (filled < polygonArea(quad) * 0.96) return false
  const { x, y } = quad.reduce((sum, p) => ({ x: sum.x + p.x / 4, y: sum.y + p.y / 4 }), {
    x: 0,
    y: 0,
  })
  return quad.every((corner) => {
    // 从角向中心走几个像素，应当已经在里面
    const step = 5 / Math.hypot(x - corner.x, y - corner.y)
    const px = Math.floor(corner.x + (x - corner.x) * step)
    const py = Math.floor(corner.y + (y - corner.y) * step)
    return px >= 0 && py >= 0 && px < width && py < height && inside[py * width + px] === 1
  })
}

/**
 * 在 area 里找 box 框住的（tap 时是点中的）气泡或牌子，坐标都是 area 的像素。
 * 没有、或者没看全时返回 null
 */
export function fitPanel(
  area: PixelArea,
  box: PixelRect,
  sides: AreaSides,
  tap: boolean,
): FittedShape | null {
  const { width, height } = area
  for (const panel of findPanels(area, box)) {
    const touched = SIDES.filter((side) => touching(panel, area)[side])
    if (touched.some((side) => !sides[side])) return null
    // 三面都到了图片边缘的是页面底色
    if (touched.length > 2) continue
    const size = polygonArea(panel.hull)
    const limit = tap ? width * height * MAX_SHARE : box.width * box.height * MAX_TIMES
    if (size > limit) continue
    if (!tap) {
      // 只框了其中一段字时，不能把整块的字都换掉
      const [rx, ry] = [box.width * 0.08 + 2, box.height * 0.08 + 2]
      const within = panel.held.filter((index) => {
        const [x, y] = [index % width, Math.floor(index / width)]
        return (
          x >= box.x - rx &&
          x < box.x + box.width + rx &&
          y >= box.y - ry &&
          y < box.y + box.height + ry
        )
      })
      if (within.length < panel.held.length * 0.8) continue
    }
    const letters = new Uint8Array(width * height)
    for (const index of panel.held) letters[index] = 1
    const quad = cornersOf(mainBody(panel, area), () => textTilt(letters, width, height))
    const whole = fillNicks(panel.inside, width, height, NICK)
    // 斜放的直边牌子，像素组成的边是锯齿，直接用四条直线
    const outline =
      !isUpright(quad) && isSharp(quad, whole, area)
        ? [...quad]
        : simplify(traceOutline(whole, width, height), 1)
    return { quad, outline }
  }
  return null
}

/** 贴着 box 里的字；背景复杂、认不出字时保持原来的框 */
export function fitText(area: PixelArea, box: PixelRect): FittedShape {
  const reading = readText(area, box)
  const { ink, flat, letters, lineHeight } = reading
  if (!flat || !ink) return { quad: rectQuad(box), outline: null }
  const { width, height } = area
  const tilt = textTilt(letters, width, height)
  const tight = tilt ? tiltedRect(maskHull(letters, width, height), tilt) : rectQuad(ink)
  const local = boundsOf(tilt ? turnBack(tight, tilt) : tight)
  // 字倾斜时 lineHeight 是没转正的高度，会偏大
  const pad = Math.min(lineHeight, local.width, local.height) * 0.22 + 2
  const wide = rectQuad({
    x: local.x - pad,
    y: local.y - pad,
    width: local.width + pad * 2,
    height: local.height + pad * 2,
  })
  return { quad: tilt ? turnBack(wide, -tilt) : wide, outline: null }
}

const turnBack = (quad: Quad, angle: number) =>
  quad.map(({ x, y }) => ({
    x: x * Math.cos(angle) + y * Math.sin(angle),
    y: y * Math.cos(angle) - x * Math.sin(angle),
  })) as Quad
