import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { measureSubject, type SubjectMask } from '@/composables/wallpaper/subjectMask'
import { extractBy, type CutoutMethod } from './cutoutMethods'
import type { StickerPicture } from './types'

/** 抠出视频里的一帧；框选过的画面连同框外一起识别，再把遮罩裁到框里 */
export async function cutPicture(
  { source, surroundings }: StickerPicture,
  method: CutoutMethod,
  onDownload: (percent: number | null) => void,
): Promise<SubjectMask> {
  if (!surroundings) return extractBy(method, source as HTMLCanvasElement, onDownload)
  const { inner } = surroundings
  const { mask: wide } = await extractBy(method, surroundings.view, onDownload)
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
