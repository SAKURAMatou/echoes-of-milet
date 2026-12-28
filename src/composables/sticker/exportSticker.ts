import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { GifReply, GifRequest } from '@/workers/stickerGif.worker'
import type { CaptionLayout } from './caption'
import type { GifFrame, GifResult } from './encodeGif'
import { StickerRenderer } from './renderSticker'
import { GIF_MAX_BYTES, GIF_SIZE, PNG_SIZE, type StickerFrame, type StickerLook } from './types'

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
  layout: CaptionLayout | null,
) {
  const renderer = new StickerRenderer(GIF_SIZE)
  const canvas = createCanvas(GIF_SIZE, GIF_SIZE)
  const context = context2d(canvas, { willReadFrequently: true })
  const pictures: GifFrame[] = frames.map((frame) => {
    renderer.draw(context, frame, look, layout)
    return { pixels: context.getImageData(0, 0, GIF_SIZE, GIF_SIZE).data, delay: frame.delay }
  })
  renderer.release()
  const { bytes, ...info } = await encodeInWorker({
    frames: pictures,
    size: GIF_SIZE,
    maxBytes: GIF_MAX_BYTES,
  })
  return { blob: new Blob([bytes], { type: 'image/gif' }), ...info }
}

export async function exportPng(
  frame: StickerFrame,
  look: StickerLook,
  layout: CaptionLayout | null,
) {
  const renderer = new StickerRenderer(PNG_SIZE)
  const canvas = createCanvas(PNG_SIZE, PNG_SIZE)
  renderer.draw(context2d(canvas), frame, look, layout)
  renderer.release()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG_FAILED')
  return blob
}
