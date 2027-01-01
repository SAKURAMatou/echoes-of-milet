import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { WallpaperRect } from '@/composables/wallpaper/types'
import { cropPixels } from './cropBox'
import { boxMask, coverPixels, readText, toHex, type Rgb, type TextReading } from './eraseText'
import type { StickerCaption } from './types'

export const MAX_PATCHES = 8

/** 怎么盖：只盖字、整块填成四周的颜色、盖一层纯色 */
export type PatchCover = 'text' | 'box' | 'color'

export interface TextPatch {
  id: string
  /** 占图片的比例 */
  box: WallpaperRect
  cover: PatchCover
  /** 盖一层纯色时的颜色 */
  color: string
  /** 换上去的那段文字 */
  captionId: string
}

interface Region {
  x: number
  y: number
  width: number
  height: number
}

/** 框的像素范围，以及连同外圈一起取的范围 */
function regionsOf(box: WallpaperRect, width: number, height: number) {
  const inner = cropPixels(box, width, height)
  const pad = Math.max(8, Math.min(24, Math.round(Math.min(inner.width, inner.height) * 0.2)))
  const x = Math.max(0, inner.x - pad)
  const y = Math.max(0, inner.y - pad)
  const outer: Region = {
    x,
    y,
    width: Math.min(width, inner.x + inner.width + pad) - x,
    height: Math.min(height, inner.y + inner.height + pad) - y,
  }
  return { inner: { ...inner, x: inner.x - x, y: inner.y - y }, outer }
}

export function readBox(canvas: HTMLCanvasElement, box: WallpaperRect) {
  const { inner, outer } = regionsOf(box, canvas.width, canvas.height)
  const area = context2d(canvas, { willReadFrequently: true }).getImageData(
    outer.x,
    outer.y,
    outer.width,
    outer.height,
  )
  return { area, inner, outer, reading: readText(area, inner) }
}

interface PatchLayer {
  canvas: HTMLCanvasElement
  x: number
  y: number
}
export type PatchCache = Map<string, PatchLayer>

/** 一处盖好的样子：只有盖住的像素，其余透明，几处重叠时互不影响 */
function createLayer(source: HTMLCanvasElement, { box, cover }: TextPatch): PatchLayer {
  const { area, inner, outer, reading } = readBox(source, box)
  const mask = cover === 'box' ? boxMask(area, inner, reading.panel) : reading.mask
  const { data } = coverPixels(area, mask, reading)
  for (let index = 0; index < mask.length; index += 1) if (!mask[index]) data[index * 4 + 3] = 0
  const canvas = createCanvas(outer.width, outer.height)
  const context = context2d(canvas)
  const image = context.createImageData(outer.width, outer.height)
  image.data.set(data)
  context.putImageData(image, 0, 0)
  return { canvas, x: outer.x, y: outer.y }
}

/** 盖掉每个框，得到一张新的画面；没有框时返回 null。cache 里留着算过的结果，改别处时不用重算 */
export function applyPatches(
  source: HTMLCanvasElement,
  patches: TextPatch[],
  cache: PatchCache = new Map(),
) {
  if (!patches.length) return null
  const canvas = createCanvas(source.width, source.height)
  const context = context2d(canvas)
  context.drawImage(source, 0, 0)
  for (const patch of patches) {
    if (patch.cover === 'color') {
      const { x, y, width, height } = cropPixels(patch.box, canvas.width, canvas.height)
      context.fillStyle = patch.color
      context.fillRect(x, y, width, height)
      continue
    }
    const key = JSON.stringify([patch.box, patch.cover])
    const layer = cache.get(key) ?? createLayer(source, patch)
    cache.set(key, layer)
    context.drawImage(layer.canvas, layer.x, layer.y)
  }
  return canvas
}

/** 字号留一位小数，滑块上看着清楚 */
const tidy = (value: number) => Math.round(value * 10) / 10

/** 气泡里最多能写到哪里；右边界在画面里看得到时才算得出 */
function panelRoom({ panel, ink, lines }: TextReading, outer: Region) {
  if (!panel || !ink) return null
  const { x, width } = panel.rect
  const end = x + width
  if (end >= outer.width) return null
  const [before, after] = [ink.x - x, end - ink.x - ink.width]
  // 两边各留出原来留白的四成
  const space = Math.max(2, Math.min(before, after) * 0.4)
  return {
    right: end - space,
    width: width - space * 2,
    middle: x + width / 2,
    centered: x > 0 && lines === 1 && Math.abs(before - after) < Math.max(4, ink.height * 0.3),
  }
}

const isLight = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b > 150

/** 新的字放在哪里、用什么样式，尽量接近原来的字 */
export function matchStyle(
  reading: TextReading,
  box: WallpaperRect,
  inner: Region,
  outer: Region,
  width: number,
  height: number,
): Pick<
  StickerCaption,
  'size' | 'x' | 'y' | 'fit' | 'align' | 'vertical' | 'bold' | 'color' | 'stroke' | 'strokeWidth'
> {
  const short = Math.min(width, height)
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const { ink, flat } = reading
  if (!flat || !ink) {
    // 背景复杂时分不清哪些是字，按框的大小放一行
    return {
      size: tidy((Math.min(inner.height * 0.72, inner.width) / short) * 100),
      ...middle,
      fit: box.width,
      align: 'center',
      vertical: false,
      bold: true,
      color: isLight(reading.background) ? '#1a1a1a' : '#ffffff',
      stroke: '#ffffff',
      strokeWidth: 0,
    }
  }
  const left = (outer.x + ink.x) / width
  const vertical = reading.vertical
  const panel = vertical ? null : panelRoom(reading, outer)
  let center = left + ink.width / width / 2
  // 在画面正中、或在气泡正中的字按居中换，其余的从原来的开头写起
  const centered = vertical || Math.abs(center - 0.5) < 0.05 || Boolean(panel?.centered)
  let fit = vertical ? box.height : centered ? box.width : box.x + box.width - left
  if (panel?.centered) {
    center = (outer.x + panel.middle) / width
    fit = panel.width / width
  } else if (panel) fit = Math.min(fit, (outer.x + panel.right) / width - left)
  return {
    size: tidy((reading.lineHeight / short) * 100),
    x: centered ? center : left,
    y: (outer.y + ink.y + ink.height / 2) / height,
    fit,
    align: centered ? 'center' : 'left',
    vertical,
    bold: reading.bold,
    color: toHex(reading.color),
    stroke: reading.stroke ? toHex(reading.stroke) : '#ffffff',
    strokeWidth: reading.stroke ? 16 : 0,
  }
}
