import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import {
  extractSubject,
  measureSubject,
  type SubjectMask,
} from '@/composables/wallpaper/subjectMask'
import type { StickerPicture } from './types'

/** 抠出视频里的一帧；框选过的画面连同框外一起识别，再把遮罩裁到框里 */
export async function cutPicture({ source, surroundings }: StickerPicture): Promise<SubjectMask> {
  if (!surroundings) return extractSubject(source as HTMLCanvasElement)
  const { inner } = surroundings
  const { mask: wide } = await extractSubject(surroundings.view)
  const [width, height] = [inner.width * wide.width, inner.height * wide.height]
  const mask = createCanvas(width, height)
  const context = context2d(mask)
  context.drawImage(
    wide,
    inner.x * wide.width,
    inner.y * wide.height,
    width,
    height,
    0,
    0,
    mask.width,
    mask.height,
  )
  wide.width = wide.height = 0
  return { mask, subject: measureSubject(mask) }
}
