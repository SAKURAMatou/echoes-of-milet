import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { drawCaption, type CaptionArea, type CaptionLayout } from './caption'
import { frameOf, shapeOf } from './framing'
import type { StageShape, StickerCaption, StickerFrame, StickerLook } from './types'

/** 白边由画面向四周平移叠成，次数够多才圆润 */
const OUTLINE_STAMPS = 24
/** “自制表情”小字的高度，占画面短边的比例 */
const MARK_SIZE = 0.036

export type CaptionLayouts = ReadonlyMap<string, CaptionLayout>

/** 这段文字可以放的范围；换上去的字跟着它那张图走，其余的用整个画面 */
export function areaOf(
  caption: Pick<StickerCaption, 'imageId'>,
  { picture, fit, subject, placement }: StickerFrame,
  stage: StageShape,
): CaptionArea {
  if (caption.imageId === null) return { x: 0, y: 0, ...stage }
  const framing = frameOf(picture.width, picture.height, fit, subject, placement, stage)
  const [width, height] = [picture.width * framing.scale, picture.height * framing.scale]
  return { x: framing.x - width / 2, y: framing.y - height / 2, width, height }
}

/** 换上去的字只出现在它那张图上 */
export const showsOn = (caption: StickerCaption, frame: StickerFrame) =>
  caption.imageId === null || caption.imageId === frame.imageId

/** 右下角的小字；深浅画面上都看得清，又不抢眼 */
export function drawMark(
  context: CanvasRenderingContext2D,
  mark: string,
  width: number,
  height: number,
) {
  const size = Math.max(9, Math.min(width, height) * MARK_SIZE)
  context.save()
  context.font = `600 ${size}px sans-serif`
  context.textAlign = 'right'
  context.textBaseline = 'alphabetic'
  context.lineJoin = 'round'
  context.lineWidth = size * 0.22
  context.strokeStyle = 'rgb(10 20 40 / 0.45)'
  context.fillStyle = 'rgb(255 255 255 / 0.9)'
  context.strokeText(mark, width - size * 0.6, height - size * 0.6)
  context.fillText(mark, width - size * 0.6, height - size * 0.6)
  context.restore()
}

/** 预览和导出共用；尺寸类参数都按画面短边的比例存，两边效果一致 */
export class StickerRenderer {
  private readonly subject: HTMLCanvasElement
  private readonly outline: HTMLCanvasElement
  private readonly width: number
  private readonly height: number
  /** 画面短边的像素数 */
  private readonly unit: number
  private readonly stage: StageShape

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.unit = Math.min(width, height)
    this.stage = shapeOf(width, height)
    this.subject = createCanvas(width, height)
    this.outline = createCanvas(width, height)
  }

  draw(
    context: CanvasRenderingContext2D,
    frame: StickerFrame,
    look: StickerLook,
    layouts: CaptionLayouts,
  ) {
    const { width, height, unit, stage } = this
    context.clearRect(0, 0, width, height)
    if (look.background) {
      context.fillStyle = look.background
      context.fillRect(0, 0, width, height)
    }
    this.drawSubject(frame)
    // 框选的画面两边顶满画面，白边只会剩上下两条，所以不加
    const line = frame.fit === 'contain' ? 0 : (look.outline / 1000) * unit
    if (line > 0) {
      this.drawOutline(line, look.outlineColor)
      context.drawImage(this.outline, 0, 0)
    }
    context.drawImage(this.subject, 0, 0)
    for (const caption of look.captions) {
      const layout = layouts.get(caption.id)
      if (!layout || !showsOn(caption, frame)) continue
      context.save()
      // 换上去的字是图片的一部分，跟着图片一起动
      if (caption.imageId !== null) this.applyPose(context, frame)
      drawCaption(context, unit, caption, layout, areaOf(caption, frame, stage), frame.clock)
      context.restore()
    }
    if (look.mark) drawMark(context, look.mark, width, height)
  }

  /** 动效的姿态：之后仍按没有动效时的坐标画 */
  private applyPose(context: CanvasRenderingContext2D, { pose }: StickerFrame) {
    const { unit, stage } = this
    const [x, y] = [stage.width / 2, pose.pivot * stage.height]
    context.translate((x + pose.x) * unit, (y + pose.y) * unit)
    context.rotate(pose.rotate)
    context.scale(pose.scaleX, pose.scaleY)
    context.translate(-x * unit, -y * unit)
  }

  private drawSubject(frame: StickerFrame) {
    const { unit, stage } = this
    const { picture, fit, subject, placement } = frame
    const context = context2d(this.subject)
    const { width, height } = picture
    const framing = frameOf(width, height, fit, subject, placement, stage)
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, this.width, this.height)
    context.imageSmoothingQuality = 'high'
    this.applyPose(context, frame)
    context.translate(framing.x * unit, framing.y * unit)
    const w = width * framing.scale * unit
    const h = height * framing.scale * unit
    context.drawImage(picture.source, picture.x, picture.y, width, height, -w / 2, -h / 2, w, h)
    if (picture.mask) {
      context.globalCompositeOperation = 'destination-in'
      context.drawImage(picture.mask, -w / 2, -h / 2, w, h)
    }
  }

  private drawOutline(line: number, color: string) {
    const context = context2d(this.outline)
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, this.width, this.height)
    for (let i = 0; i < OUTLINE_STAMPS; i += 1) {
      const angle = (i / OUTLINE_STAMPS) * Math.PI * 2
      context.drawImage(this.subject, Math.cos(angle) * line, Math.sin(angle) * line)
    }
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = color
    context.fillRect(0, 0, this.width, this.height)
  }

  release() {
    for (const canvas of [this.subject, this.outline]) canvas.width = canvas.height = 0
  }
}
