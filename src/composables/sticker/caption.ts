import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { resolveFont, TEXT_SIZE } from '@/composables/wallpaper/stickerText'
import type { WallpaperRect } from '@/composables/wallpaper/types'
import type { StickerCaption, StickerFont } from './types'
import { wrapCaption } from './wrapCaption'

/** 描边占字号的比例；两侧各露出一半 */
const STROKE = 0.24
const LINE_HEIGHT = 1.18
/** 文字最宽占画面的比例，超出时整体缩小 */
const MAX_WIDTH = 0.94

export interface CaptionLayout {
  font: string
  lines: string[]
  /** 按 TEXT_SIZE 字号量出的最大行宽 */
  widest: number
}

/** 量好字、下载好字体；文字、字体变化时才需要重做 */
export async function layoutCaption(text: string, font: StickerFont): Promise<CaptionLayout> {
  const style = await resolveFont(font, text || ' ', true)
  const measure = context2d(createCanvas(1, 1))
  measure.font = style
  const lines = wrapCaption(text, (line) => measure.measureText(line).width, TEXT_SIZE)
  return {
    font: style,
    lines,
    widest: Math.max(1, ...lines.map((line) => measure.measureText(line).width)),
  }
}

/** 文字所占的范围，以画面边长为单位 */
export function captionBox(caption: StickerCaption, layout: CaptionLayout): WallpaperRect {
  const wide = (layout.widest / TEXT_SIZE + STROKE) * (caption.size / 100)
  const scale = Math.min(1, MAX_WIDTH / wide)
  const width = wide * scale
  const height =
    ((layout.lines.length - 1) * LINE_HEIGHT + 1 + STROKE) * (caption.size / 100) * scale
  // 整段留在画面里，拖到边上也不会被切掉
  const keep = (center: number, length: number) =>
    length >= 1 ? 0.5 : Math.min(1 - length / 2, Math.max(length / 2, center))
  const x = keep(caption.x, width)
  const y = keep(caption.y, height)
  return { x: x - width / 2, y: y - height / 2, width, height }
}

export function drawCaption(
  context: CanvasRenderingContext2D,
  size: number,
  caption: StickerCaption,
  layout: CaptionLayout,
) {
  if (!layout.lines.some(Boolean)) return
  const box = captionBox(caption, layout)
  const lines = layout.lines.length
  const fontSize = (box.height * size) / ((lines - 1) * LINE_HEIGHT + 1 + STROKE)
  context.save()
  context.translate((box.x + box.width / 2) * size, box.y * size)
  context.scale(fontSize / TEXT_SIZE, fontSize / TEXT_SIZE)
  context.font = layout.font
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineJoin = 'round'
  context.lineWidth = TEXT_SIZE * STROKE
  context.strokeStyle = caption.stroke
  context.fillStyle = caption.color
  const top = TEXT_SIZE * (STROKE / 2 + 0.5)
  // 先画完所有描边再画字，两行靠得近时描边不会盖住上一行
  layout.lines.forEach((line, row) =>
    context.strokeText(line, 0, top + row * TEXT_SIZE * LINE_HEIGHT),
  )
  layout.lines.forEach((line, row) =>
    context.fillText(line, 0, top + row * TEXT_SIZE * LINE_HEIGHT),
  )
  context.restore()
}
