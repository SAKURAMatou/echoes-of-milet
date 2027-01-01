import { encodeInWorker } from '@/composables/sticker/exportSticker'
import type { PopStage } from './stage'

const PNG_EDGE = 1200
const GIF_EDGE = 480
const GIF_BYTES = 4_000_000

export async function exportPopPng(stage: PopStage) {
  const canvas = stage.snapshot(PNG_EDGE)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG_FAILED')
  return { blob, oversize: false, reduced: false }
}

export async function exportPopGif(stage: PopStage) {
  const { bytes, oversize, colors } = await encodeInWorker({
    frames: stage.turntable(GIF_EDGE),
    width: GIF_EDGE,
    height: GIF_EDGE,
    maxBytes: GIF_BYTES,
  })
  return { blob: new Blob([bytes], { type: 'image/gif' }), oversize, reduced: colors < 128 }
}
