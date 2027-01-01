import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { GifReply, GifRequest } from '@/workers/stickerGif.worker'
import type { GifFrame, GifResult } from './encodeGif'
import { shapePixels } from './framing'
import { StickerRenderer, type CaptionLayouts } from './renderSticker'
import {
  GIF_MAX_BYTES,
  GIF_SIZE,
  PNG_SIZE,
  WIDE_GIF_EDGE,
  WIDE_PNG_EDGES,
  type StageShape,
  type StickerFrame,
  type StickerLook,
  type StickerRatio,
} from './types'

/** 不透明的静态图超过这么大时改存 JPEG，肉眼看不出差别 */
const PNG_MAX_BYTES = 1_200_000
const JPEG_QUALITY = 0.93

export interface StickerOutline {
  shape: StageShape
  ratio: StickerRatio
}

/** 成品的像素尺寸；native 是素材的长边，静态图不放大到超过它太多 */
export function outputSize(
  format: 'gif' | 'png',
  { shape, ratio }: StickerOutline,
  native: number,
) {
  if (ratio === 'square') return shapePixels(shape, format === 'gif' ? GIF_SIZE : PNG_SIZE)
  const [low, high] = WIDE_PNG_EDGES
  return shapePixels(
    shape,
    format === 'gif' ? WIDE_GIF_EDGE : Math.min(high, Math.max(low, Math.round(native))),
  )
}

export function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('IMAGE_FAILED'))),
      type,
      quality,
    ),
  )
}

function isOpaque(canvas: HTMLCanvasElement) {
  const { data } = context2d(canvas).getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return false
  return true
}

/** 编码放在后台线程，手机上也不会卡住页面 */
export function encodeInWorker(request: GifRequest) {
  const worker = new Worker(new URL('../../workers/stickerGif.worker.ts', import.meta.url), {
    type: 'module',
  })
  return new Promise<GifResult>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<GifReply>) => {
      if ('result' in data) resolve(data.result)
      else reject(new Error(data.error))
    }
    worker.onerror = () => reject(new Error('GIF_WORKER_FAILED'))
    // 来回播放时同一帧会出现两次，每块内存只能移交一次
    worker.postMessage(request, [...new Set(request.frames.map(({ pixels }) => pixels.buffer))])
  }).finally(() => worker.terminate())
}

export async function exportGif(
  frames: StickerFrame[],
  look: StickerLook,
  layouts: CaptionLayouts,
  size: { width: number; height: number },
) {
  const { width, height } = size
  const renderer = new StickerRenderer(width, height)
  const canvas = createCanvas(width, height)
  const context = context2d(canvas, { willReadFrequently: true })
  const pictures: GifFrame[] = frames.map((frame) => {
    renderer.draw(context, frame, look, layouts)
    return { pixels: context.getImageData(0, 0, width, height).data, delay: frame.delay }
  })
  renderer.release()
  const { bytes, ...info } = await encodeInWorker({
    frames: pictures,
    width,
    height,
    maxBytes: GIF_MAX_BYTES,
  })
  return { blob: new Blob([bytes], { type: 'image/gif' }), ...info }
}

/** 静态图；照片铺满画面、PNG 又太大时存成 JPEG */
export async function exportStill(
  frame: StickerFrame,
  look: StickerLook,
  layouts: CaptionLayouts,
  size: { width: number; height: number },
) {
  const renderer = new StickerRenderer(size.width, size.height)
  const canvas = createCanvas(size.width, size.height)
  renderer.draw(context2d(canvas), frame, look, layouts)
  renderer.release()
  const png = await toBlob(canvas, 'image/png')
  if (png.size <= PNG_MAX_BYTES || !isOpaque(canvas)) return png
  return toBlob(canvas, 'image/jpeg', JPEG_QUALITY)
}
