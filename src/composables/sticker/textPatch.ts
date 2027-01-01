import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { WallpaperRect } from '@/composables/wallpaper/types'
import { cropPixels } from './cropBox'
import { boxMask, coverPixels, readText, toHex, type TextReading } from './eraseText'
import { fitPanel, fitText, type FittedShape } from './fitShape'
import type { PixelArea, PixelRect, Rgb } from './pixels'
import {
  boundsOf,
  fillPolygon,
  isUpright,
  rectQuad,
  scalePoints,
  tiltOf,
  type Point,
  type Quad,
} from './quad'
import type { StickerCaption } from './types'

export const MAX_PATCHES = 8

/** 怎么盖：只盖字、整块填成四周的颜色、盖一层纯色 */
export type PatchCover = 'text' | 'box' | 'color'

/** 一处选区的形状，坐标都占图片的比例 */
export interface PatchShape {
  quad: Quad
  /** 贴合到气泡、牌子时为它的轮廓，实际只改轮廓里面 */
  outline: Point[] | null
  /** 自动贴合的；手动调整过四个角后为 false */
  auto: boolean
}

export interface TextPatch extends PatchShape {
  id: string
  cover: PatchCover
  /** 盖一层纯色时的颜色 */
  color: string
  /** 换上去的那段文字 */
  captionId: string
}

/* ---------- 自动贴合 ---------- */

/** 找轮廓时缩小到这么大，够准也不卡 */
const SEARCH_EDGE = 480
/** 先在框的附近找，没找到或没看全时再放大范围 */
const SEARCH_STEPS = [0.6, 2, Infinity]

function pixelsOf(
  source: HTMLCanvasElement,
  { x, y, width, height }: PixelRect,
  scale: number,
): PixelArea {
  const canvas = createCanvas(
    Math.max(1, Math.round(width * scale)),
    Math.max(1, Math.round(height * scale)),
  )
  const context = context2d(canvas, { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height)
  const area = context.getImageData(0, 0, canvas.width, canvas.height)
  canvas.width = canvas.height = 0
  return area
}

/** 框的四周多取一些；pad 是多取几倍的边长 */
function around(box: PixelRect, pad: number, width: number, height: number): PixelRect {
  const room = Math.max(24, Math.max(box.width, box.height) * pad)
  const x = Math.max(0, Math.floor(box.x - room))
  const y = Math.max(0, Math.floor(box.y - room))
  return {
    x,
    y,
    width: Math.min(width, Math.ceil(box.x + box.width + room)) - x,
    height: Math.min(height, Math.ceil(box.y + box.height + room)) - y,
  }
}

/**
 * 让选区贴合 box 里的气泡、牌子或文字。tap 为真时 box 只是点中的一小块，
 * 那里没有气泡或牌子时返回 null
 */
export function fitShape(
  source: HTMLCanvasElement,
  box: WallpaperRect,
  tap = false,
): PatchShape | null {
  const { width, height } = source
  const inner = cropPixels(box, width, height)
  const finish = ({ quad, outline }: FittedShape, region: PixelRect, scale: number) => {
    const place = <T extends Point[]>(points: T) =>
      points.map(({ x, y }) => ({
        x: (region.x + x / scale) / width,
        y: (region.y + y / scale) / height,
      })) as T
    return { quad: place(quad), outline: outline && place(outline), auto: true }
  }
  for (const pad of SEARCH_STEPS) {
    const region = around(inner, pad, width, height)
    const scale = Math.min(1, SEARCH_EDGE / Math.max(region.width, region.height))
    const area = pixelsOf(source, region, scale)
    const local = cropPixels(
      {
        x: (inner.x - region.x) / region.width,
        y: (inner.y - region.y) / region.height,
        width: inner.width / region.width,
        height: inner.height / region.height,
      },
      area.width,
      area.height,
    )
    const found = fitPanel(
      area,
      local,
      {
        left: region.x === 0,
        top: region.y === 0,
        right: region.x + region.width === width,
        bottom: region.y + region.height === height,
      },
      tap,
    )
    if (found) return finish(found, region, scale)
    if (region.width === width && region.height === height) break
  }
  if (tap) return null
  const pad = Math.max(8, Math.min(24, Math.round(Math.min(inner.width, inner.height) * 0.2)))
  const x = Math.max(0, inner.x - pad)
  const y = Math.max(0, inner.y - pad)
  const region = {
    x,
    y,
    width: Math.min(width, inner.x + inner.width + pad) - x,
    height: Math.min(height, inner.y + inner.height + pad) - y,
  }
  const fitted = fitText(pixelsOf(source, region, 1), { ...inner, x: inner.x - x, y: inner.y - y })
  return finish(fitted, region, 1)
}

/* ---------- 认字和盖字 ---------- */

/** 顺着选区的方向取出来的一块画面，在里面字总是水平的 */
interface LocalView {
  /** 这块画面的左上角在图片的哪里，像素 */
  x: number
  y: number
  angle: number
  width: number
  height: number
  /** 选区在这块画面里的范围 */
  box: PixelRect
}

const toLocal = ({ x, y, angle }: LocalView, point: Point): Point => {
  const [dx, dy] = [point.x - x, point.y - y]
  return {
    x: dx * Math.cos(angle) + dy * Math.sin(angle),
    y: dy * Math.cos(angle) - dx * Math.sin(angle),
  }
}
const toImage = ({ x, y, angle }: LocalView, point: Point): Point => ({
  x: x + point.x * Math.cos(angle) - point.y * Math.sin(angle),
  y: y + point.x * Math.sin(angle) + point.y * Math.cos(angle),
})

function viewOf(quad: Quad, width: number, height: number): LocalView {
  const points = scalePoints(quad, width, height)
  const angle = tiltOf(points)
  const bounds = boundsOf(points.map((point) => toLocal({ x: 0, y: 0, angle } as LocalView, point)))
  const pad = Math.max(8, Math.min(24, Math.round(Math.min(bounds.width, bounds.height) * 0.2)))
  if (!angle) {
    // 水平时按整像素取，盖完贴回去一个像素都不差
    const left = Math.max(0, Math.round(bounds.x))
    const top = Math.max(0, Math.round(bounds.y))
    const right = Math.min(width, Math.round(bounds.x + bounds.width))
    const bottom = Math.min(height, Math.round(bounds.y + bounds.height))
    const x = Math.max(0, left - pad)
    const y = Math.max(0, top - pad)
    return {
      x,
      y,
      angle,
      width: Math.min(width, right + pad) - x,
      height: Math.min(height, bottom + pad) - y,
      box: {
        x: left - x,
        y: top - y,
        width: Math.max(1, right - left),
        height: Math.max(1, bottom - top),
      },
    }
  }
  const box = {
    x: pad,
    y: pad,
    width: Math.max(1, Math.round(bounds.width)),
    height: Math.max(1, Math.round(bounds.height)),
  }
  const corner = toImage({ x: 0, y: 0, angle } as LocalView, {
    x: bounds.x - pad,
    y: bounds.y - pad,
  })
  return { ...corner, angle, width: box.width + pad * 2, height: box.height + pad * 2, box }
}

/** 认出选区里的字 */
export function readPatch(source: HTMLCanvasElement, { quad, outline }: PatchShape) {
  const { width, height } = source
  const view = viewOf(quad, width, height)
  const canvas = createCanvas(view.width, view.height)
  const context = context2d(canvas, { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  context.rotate(-view.angle)
  context.translate(-view.x, -view.y)
  context.drawImage(source, 0, 0)
  const area = context.getImageData(0, 0, view.width, view.height)
  canvas.width = canvas.height = 0
  const points = scalePoints(outline ?? [...quad], width, height).map((p) => toLocal(view, p))
  const shape =
    outline || !isUpright(quad)
      ? { mask: fillPolygon(points, view.width, view.height), solid: outline !== null }
      : null
  return { view, area, shape, reading: readText(area, view.box, shape) }
}

interface PatchLayer {
  canvas: HTMLCanvasElement
  view: LocalView
}
export type PatchCache = Map<string, PatchLayer>

/** 一处盖好的样子：只有盖住的像素，其余透明，几处重叠时互不影响 */
function createLayer(source: HTMLCanvasElement, patch: TextPatch): PatchLayer {
  const { view, area, shape, reading } = readPatch(source, patch)
  const mask = patch.cover === 'box' ? boxMask(area, view.box, shape, reading.panel) : reading.mask
  const { data } = coverPixels(area, mask, reading)
  for (let index = 0; index < mask.length; index += 1) if (!mask[index]) data[index * 4 + 3] = 0
  const canvas = createCanvas(view.width, view.height)
  const context = context2d(canvas)
  const image = context.createImageData(view.width, view.height)
  image.data.set(data)
  context.putImageData(image, 0, 0)
  return { canvas, view }
}

/** 沿着选区的形状涂一层颜色；轮廓向外多涂一点，不留下原来的边 */
function paintShape(context: CanvasRenderingContext2D, { quad, outline, color }: TextPatch) {
  const { width, height } = context.canvas
  const points = scalePoints(outline ?? [...quad], width, height)
  context.beginPath()
  points.forEach(({ x, y }) => context.lineTo(x, y))
  context.closePath()
  context.fillStyle = context.strokeStyle = color
  context.fill()
  if (!outline) return
  context.lineJoin = 'round'
  context.lineWidth = Math.max(2, (Math.max(width, height) / SEARCH_EDGE) * 1.6)
  context.stroke()
}

/** 盖掉每个选区，得到一张新的画面；没有选区时返回 null。cache 里留着算过的结果，改别处时不用重算 */
export function applyPatches(
  source: HTMLCanvasElement,
  patches: TextPatch[],
  cache: PatchCache = new Map(),
) {
  if (!patches.length) return null
  const canvas = createCanvas(source.width, source.height)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0)
  for (const patch of patches) {
    context.save()
    if (patch.cover === 'color') paintShape(context, patch)
    else {
      const key = JSON.stringify([patch.quad, patch.outline, patch.cover])
      const layer = cache.get(key) ?? createLayer(source, patch)
      cache.set(key, layer)
      context.translate(layer.view.x, layer.view.y)
      context.rotate(layer.view.angle)
      context.drawImage(layer.canvas, 0, 0)
    }
    context.restore()
  }
  return canvas
}

/* ---------- 新字的样式 ---------- */

const isLight = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b > 150
/** 字号和角度留一位小数，滑块上看着清楚 */
const tidy = (value: number) => Math.round(value * 10) / 10

/** 色块在字的那个高度上，左右能写到哪里；左右边缘都看得到时才算得出 */
function panelRoom({ panel, ink, lines }: TextReading, { width }: LocalView) {
  if (!panel || !ink) return null
  const row = Math.floor(ink.y + ink.height / 2) * width
  const line = panel.inside.subarray(row, row + width)
  const [start, end] = [line.indexOf(1), line.lastIndexOf(1) + 1]
  if (start < 0 || end >= width) return null
  const [before, after] = [ink.x - start, end - ink.x - ink.width]
  // 两边各留出原来留白的四成
  // “！”“。”这类全角标点只占半格，居中的字量出来也会差半个字
  const space = Math.max(2, Math.min(before, after) * 0.4)
  return {
    left: start + space,
    right: end - space,
    middle: (start + end) / 2,
    centered: start > 0 && lines === 1 && Math.abs(before - after) < Math.max(4, ink.height * 0.6),
  }
}

/** 新的字放在哪里、用什么样式，尽量接近原来的字。width、height 是图片的像素 */
export function matchStyle(
  reading: TextReading,
  view: LocalView,
  { outline, auto }: PatchShape,
  width: number,
  height: number,
): Pick<
  StickerCaption,
  | 'size'
  | 'x'
  | 'y'
  | 'fit'
  | 'align'
  | 'vertical'
  | 'bold'
  | 'color'
  | 'stroke'
  | 'strokeWidth'
  | 'rotate'
> {
  const short = Math.min(width, height)
  const { box, angle } = view
  const rotate = tidy((angle * 180) / Math.PI)
  const place = (x: number, y: number) => {
    const point = toImage(view, { x, y })
    return { x: point.x / width, y: point.y / height }
  }
  const { ink, flat } = reading
  if (!flat || !ink) {
    // 背景复杂时分不清哪些是字，按选区的大小放一行
    return {
      size: tidy((Math.min(box.height * (outline ? 0.45 : 0.72), box.width) / short) * 100),
      ...place(box.x + box.width / 2, box.y + box.height / 2),
      fit: (box.width * (outline ? 0.86 : 1)) / width,
      align: 'center',
      vertical: false,
      bold: true,
      color: isLight(reading.background) ? '#1a1a1a' : '#ffffff',
      stroke: '#ffffff',
      strokeWidth: 0,
      rotate,
    }
  }
  const { vertical } = reading
  const room = vertical ? null : panelRoom(reading, view)
  let center = ink.x + ink.width / 2
  const middle = place(center, ink.y + ink.height / 2).x
  // 在画面正中、在气泡正中的字，以及倾斜的字按居中换，其余的从原来的开头写起
  const centered = Boolean(vertical || angle || Math.abs(middle - 0.5) < 0.05 || room?.centered)
  if (room?.centered) center = room.middle
  const half = (left: number, right: number) => Math.min(center - left, right - center) * 2
  // 贴着字的选区四周都是平滑的背景，新的字可以写到图片边上；其余的不超出选区
  const open = auto && !outline && !vertical
  const edge = open && !angle ? [0.01 * width - view.x, 0.99 * width - view.x] : null
  const grow = open && angle ? box.width * 0.3 : 0
  const [left, right] = edge ?? [box.x - grow, box.x + box.width + grow]
  let fit = centered ? half(left, right) : right - ink.x
  if (room) {
    const inside = centered ? half(room.left, room.right) : room.right - ink.x
    fit = outline ? inside : Math.min(fit, inside)
  }
  return {
    size: tidy((reading.lineHeight / short) * 100),
    ...place(centered ? center : ink.x, ink.y + ink.height / 2),
    fit: vertical ? box.height / height : Math.max(fit, ink.width * 0.5) / width,
    align: centered ? 'center' : 'left',
    vertical,
    bold: reading.bold,
    color: toHex(reading.color),
    stroke: reading.stroke ? toHex(reading.stroke) : '#ffffff',
    strokeWidth: reading.stroke ? 16 : 0,
    rotate,
  }
}

/** 手动画的、不贴合任何东西的选区 */
export const plainShape = (box: WallpaperRect): PatchShape => ({
  quad: rectQuad(box),
  outline: null,
  auto: false,
})
