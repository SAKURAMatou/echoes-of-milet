import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { resolveFont, TEXT_SIZE } from '@/composables/wallpaper/stickerText'
import { textPose, typedLetters, waveOffset } from './textMotion'
import type { StickerCaption, StickerClock } from './types'
import { wrapCaption } from './wrapCaption'

const LINE_HEIGHT = 1.18
/** 竖排时上下两个字的距离 */
const COLUMN_STEP = 1.06
/** 文字最大占画面的比例，超出时整体缩小 */
const MAX_SPAN = 0.94
/** 底框比文字多出来的部分，以字号为单位 */
const PLATE_ROOM = { x: 0.5, y: 0.3 }
const TAIL = 0.42

/** 竖排时要转过来的符号 */
const TURNED = /^[ー～〜—–…‥\-~()（）「」『』【】《》〈〉[\]［］<>＜＞=＝:：;；]$/
/** 竖排时靠右上角的标点 */
const CORNER = /^[，。、,.]$/

export interface CaptionGlyph {
  text: string
  /** 字的中心离这一行开头多远 */
  at: number
}

export interface CaptionLine {
  text: string
  /** 横排为宽，竖排为高 */
  length: number
  glyphs: CaptionGlyph[]
}

/** 长度都按 TEXT_SIZE 字号量出 */
export interface CaptionLayout {
  font: string
  lines: CaptionLine[]
  longest: number
  letters: number
  vertical: boolean
}

/** 文字可以放的范围，以画面短边为单位；换上去的字是那张图的范围，其余是整个画面 */
export interface CaptionArea {
  x: number
  y: number
  width: number
  height: number
}

/** 文字实际的位置和大小，都以画面短边为单位；宽高包含描边和底框，不含旋转 */
export interface CaptionPlace {
  x: number
  y: number
  width: number
  height: number
  size: number
  rotate: number
}

function split(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text)
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return Array.from(segmenter.segment(text), ({ segment }) => segment)
}

type CaptionText = Pick<StickerCaption, 'text' | 'font' | 'bold' | 'vertical' | 'imageId'>

/** 量好字、下载好字体；文字、字体、方向变化时才需要重做 */
export async function layoutCaption(caption: CaptionText): Promise<CaptionLayout> {
  const { text, vertical } = caption
  const font = await resolveFont(caption.font, text || ' ', caption.bold, true)
  const measure = context2d(createCanvas(1, 1))
  measure.font = font
  const widthOf = (line: string) => measure.measureText(line).width
  // 换上去的字由框的宽度决定大小，不自动折行
  const rows =
    vertical || caption.imageId
      ? text.split('\n').map((line) => line.trim())
      : wrapCaption(text, widthOf, TEXT_SIZE)
  const lines = rows.map((line): CaptionLine => {
    const parts = split(line)
    if (vertical) {
      const step = COLUMN_STEP * TEXT_SIZE
      return {
        text: line,
        length: parts.length * step,
        glyphs: parts.map((part, index) => ({ text: part, at: (index + 0.5) * step })),
      }
    }
    let before = ''
    const glyphs = parts.map((part) => {
      // 从整段的宽度里减，保留字体自带的字距调整
      const start = widthOf(before)
      before += part
      return { text: part, at: (start + widthOf(before)) / 2 }
    })
    return { text: line, length: widthOf(line), glyphs }
  })
  return {
    font,
    lines,
    longest: Math.max(1, ...lines.map(({ length }) => length)),
    letters: lines.reduce((sum, { glyphs }) => sum + glyphs.length, 0),
    vertical,
  }
}

export const hasText = (layout: CaptionLayout | undefined): layout is CaptionLayout =>
  Boolean(layout?.letters)

/** 文字放在哪里、多大 */
export function placeCaption(
  caption: StickerCaption,
  layout: CaptionLayout,
  area: CaptionArea,
): CaptionPlace {
  const along = layout.longest / TEXT_SIZE
  const across = (layout.lines.length - 1) * LINE_HEIGHT + 1
  const room =
    caption.plate === 'none'
      ? { x: caption.strokeWidth / 200, y: caption.strokeWidth / 200 }
      : PLATE_ROOM
  const wide = (layout.vertical ? across : along) + room.x * 2
  const high = (layout.vertical ? along : across) + room.y * 2
  const wanted = (Math.min(area.width, area.height) * caption.size) / 100
  const anchored = caption.imageId !== null
  // fit 限制的是文字排列的方向：横排限宽，竖排限高
  const limit = anchored ? 1 : MAX_SPAN
  const maxWidth = area.width * ((!layout.vertical && caption.fit) || limit)
  const maxHeight = area.height * ((layout.vertical && caption.fit) || limit)
  const size = wanted * Math.min(1, maxWidth / (wide * wanted), maxHeight / (high * wanted))
  const [width, height] = [wide * size, high * size]
  const rotate = (caption.rotate * Math.PI) / 180

  let x = area.x + caption.x * area.width + sideOf(caption) * (width / 2 - room.x * size)
  let y = area.y + caption.y * area.height
  if (!anchored) {
    // 整段留在画面里，拖到边上也不会被切掉
    const [cos, sin] = [Math.abs(Math.cos(rotate)), Math.abs(Math.sin(rotate))]
    const keep = (center: number, length: number, span: number) =>
      length >= span ? span / 2 : Math.min(span - length / 2, Math.max(length / 2, center))
    x = area.x + keep(x - area.x, width * cos + height * sin, area.width)
    y = area.y + keep(y - area.y, width * sin + height * cos, area.height)
  }
  return { x, y, width, height, size, rotate }
}

/** 竖排时 x 始终是文字中心 */
function sideOf({ align, vertical }: Pick<StickerCaption, 'align' | 'vertical'>) {
  if (vertical || align === 'center') return 0
  return align === 'left' ? 1 : -1
}

/** 让文字的中心落在指定位置时，x、y 应该存成多少 */
export function anchorAt(
  caption: StickerCaption,
  place: CaptionPlace,
  area: CaptionArea,
  center: { x: number; y: number },
  change: Partial<Pick<StickerCaption, 'align' | 'vertical'>> = {},
) {
  const room = caption.plate === 'none' ? caption.strokeWidth / 200 : PLATE_ROOM.x
  const edge = center.x - sideOf({ ...caption, ...change }) * (place.width / 2 - room * place.size)
  return { x: (edge - area.x) / area.width, y: (center.y - area.y) / area.height }
}

/** 点到了这段文字上；太小的字放宽到手指能点中 */
export function hitsCaption(
  place: CaptionPlace,
  point: { x: number; y: number },
  reach = 0,
): boolean {
  const [dx, dy] = [point.x - place.x, point.y - place.y]
  const [cos, sin] = [Math.cos(-place.rotate), Math.sin(-place.rotate)]
  return (
    Math.abs(dx * cos - dy * sin) <= Math.max(place.width / 2, reach) &&
    Math.abs(dx * sin + dy * cos) <= Math.max(place.height / 2, reach)
  )
}

/** 底框，以字号为 1；中心在原点 */
function tracePlate(
  context: CanvasRenderingContext2D,
  plate: StickerCaption['plate'],
  width: number,
  height: number,
) {
  const bubble = plate !== 'bar'
  const radius = Math.min(bubble ? 0.6 : 0.16, width / 2, height / 2)
  const [left, top] = [-width / 2, -height / 2]
  context.beginPath()
  context.roundRect(left, top, width, height, radius)
  if (bubble) {
    const side = plate === 'bubble-left' ? -1 : 1
    const base = side * Math.max(0, width / 2 - radius - 0.1)
    context.moveTo(base, height / 2 - 0.05)
    context.lineTo(base + side * 0.3, height / 2 + TAIL)
    context.lineTo(base - side * 0.42, height / 2 - 0.05)
    context.closePath()
  }
}

/** 画一段文字；unit 是画面短边的像素数。没有 clock 时按静止的样子画 */
export function drawCaption(
  context: CanvasRenderingContext2D,
  unit: number,
  caption: StickerCaption,
  layout: CaptionLayout,
  area: CaptionArea,
  clock?: StickerClock,
) {
  if (!hasText(layout)) return
  const place = placeCaption(caption, layout, area)
  const pose = textPose(caption.motion, clock)
  const size = place.size * unit
  context.save()
  context.translate(place.x * unit, place.y * unit)
  context.rotate(place.rotate)
  context.scale(size, size)
  context.translate(pose.x, pose.y)
  context.rotate(pose.rotate)
  context.scale(pose.scale, pose.scale)
  if (caption.plate !== 'none') {
    context.fillStyle = caption.plateColor
    tracePlate(context, caption.plate, place.width / place.size, place.height / place.size)
    context.fill()
  }
  if (pose.visible) drawLetters(context, caption, layout, clock)
  context.restore()
}

function drawLetters(
  context: CanvasRenderingContext2D,
  caption: StickerCaption,
  layout: CaptionLayout,
  clock?: StickerClock,
) {
  const { lines, longest, vertical } = layout
  context.scale(1 / TEXT_SIZE, 1 / TEXT_SIZE)
  context.font = layout.font
  context.textBaseline = 'middle'
  context.lineJoin = 'round'
  context.lineWidth = (TEXT_SIZE * caption.strokeWidth) / 100
  context.strokeStyle = caption.stroke
  context.fillStyle = caption.color
  const byLetter = vertical || (clock && (caption.motion === 'type' || caption.motion === 'wave'))
  const shown = caption.motion === 'type' ? typedLetters(layout.letters, clock) : layout.letters
  const wave = (index: number) =>
    caption.motion === 'wave' ? waveOffset(index, clock) * TEXT_SIZE : 0
  context.textAlign = byLetter ? 'center' : 'left'

  const paint = (draw: (text: string, x: number, y: number) => void) => {
    let count = 0
    lines.forEach((line, row) => {
      const cross = (row - (lines.length - 1) / 2) * LINE_HEIGHT * TEXT_SIZE
      const slack = longest - line.length
      const start =
        -longest / 2 +
        (caption.align === 'left' ? 0 : caption.align === 'right' ? slack : slack / 2)
      if (!byLetter) return draw(line.text, start, cross)
      for (const { text, at } of line.glyphs) {
        if (count >= shown) return
        const lift = wave(count)
        count += 1
        if (!vertical) {
          draw(text, start + at, cross + lift)
          continue
        }
        // 竖排从右往左排
        const corner = CORNER.test(text) ? 0.28 * TEXT_SIZE : 0
        context.save()
        context.translate(-cross + corner, start + at + lift - corner)
        if (TURNED.test(text)) context.rotate(Math.PI / 2)
        draw(text, 0, 0)
        context.restore()
      }
    })
  }
  // 先画完所有描边再画字，靠得近时描边不会盖住旁边的字
  if (caption.strokeWidth > 0) paint((text, x, y) => context.strokeText(text, x, y))
  paint((text, x, y) => context.fillText(text, x, y))
}
