import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { drawCaption, type CaptionLayout } from './caption'
import { frameOf } from './framing'
import type { StickerFrame, StickerLook } from './types'

/** 白边由画面向四周平移叠成，次数够多才圆润 */
const OUTLINE_STAMPS = 24

/** 预览和导出共用；尺寸类参数都按画面边长的比例存，两边效果一致 */
export class StickerRenderer {
  private readonly subject: HTMLCanvasElement
  private readonly outline: HTMLCanvasElement
  private readonly size: number

  constructor(size: number) {
    this.size = size
    this.subject = createCanvas(size, size)
    this.outline = createCanvas(size, size)
  }

  draw(
    context: CanvasRenderingContext2D,
    frame: StickerFrame,
    look: StickerLook,
    layout: CaptionLayout | null,
  ) {
    const { size } = this
    context.clearRect(0, 0, size, size)
    if (look.background) {
      context.fillStyle = look.background
      context.fillRect(0, 0, size, size)
    }
    this.drawSubject(frame)
    // 框选的画面两边顶满方格，白边只会剩上下两条，所以不加
    const width = frame.fit === 'contain' ? 0 : (look.outline / 1000) * size
    if (width > 0) {
      this.drawOutline(width, look.outlineColor)
      context.drawImage(this.outline, 0, 0)
    }
    context.drawImage(this.subject, 0, 0)
    if (layout) drawCaption(context, size, look.caption, layout)
  }

  private drawSubject({ picture, fit, subject, placement, pose }: StickerFrame) {
    const { size } = this
    const context = context2d(this.subject)
    const { width, height } = picture
    const framing = frameOf(width, height, fit, subject, placement)
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, size, size)
    context.imageSmoothingQuality = 'high'
    context.translate((0.5 + pose.x) * size, (pose.pivot + pose.y) * size)
    context.rotate(pose.rotate)
    context.scale(pose.scaleX, pose.scaleY)
    context.translate((framing.x - 0.5) * size, (framing.y - pose.pivot) * size)
    const w = width * framing.scale * size
    const h = height * framing.scale * size
    context.drawImage(picture.source, picture.x, picture.y, width, height, -w / 2, -h / 2, w, h)
    if (picture.mask) {
      context.globalCompositeOperation = 'destination-in'
      context.drawImage(picture.mask, -w / 2, -h / 2, w, h)
    }
  }

  private drawOutline(width: number, color: string) {
    const { size } = this
    const context = context2d(this.outline)
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, size, size)
    for (let i = 0; i < OUTLINE_STAMPS; i += 1) {
      const angle = (i / OUTLINE_STAMPS) * Math.PI * 2
      context.drawImage(this.subject, Math.cos(angle) * width, Math.sin(angle) * width)
    }
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = color
    context.fillRect(0, 0, size, size)
  }

  release() {
    for (const canvas of [this.subject, this.outline]) canvas.width = canvas.height = 0
  }
}
