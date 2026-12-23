import { markRaw } from 'vue'

import {
  createEffect,
  createId,
  createPlacement,
  type ToneStats,
  type WallpaperPhoto,
} from './types'

/** 导出最大 3840 宽，单格很少需要更大；同时控制手机内存 */
const MAX_SOURCE_EDGE = 3072
const MAX_PREVIEW_EDGE = 960
/** 超过这个像素数，手机解码时容易直接崩溃 */
export const MAX_DECODE_PIXELS = 50_000_000

export type PhotoErrorCode = 'decode' | 'too-large'

export class PhotoError extends Error {
  readonly code: PhotoErrorCode

  constructor(code: PhotoErrorCode) {
    super(code)
    this.code = code
  }
}

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

export function context2d(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const context = canvas.getContext('2d', options)
  if (!context) throw new Error('CANVAS_UNAVAILABLE')
  return context
}

export function scaledCopy(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxEdge: number,
) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  const canvas = createCanvas(width * scale, height * scale)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** 屏幕预览、分割和取色用的小图 */
export const createPreview = (source: HTMLCanvasElement) =>
  scaledCopy(source, source.width, source.height, MAX_PREVIEW_EDGE)

/** 平均亮度、对比度和色偏，用来统一多张照片的色调 */
function measureTone(preview: HTMLCanvasElement): ToneStats {
  const sample = scaledCopy(preview, preview.width, preview.height, 96)
  const { data } = context2d(sample).getImageData(0, 0, sample.width, sample.height)
  const count = data.length / 4
  let r = 0
  let g = 0
  let b = 0
  let sum = 0
  let squares = 0
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
    const luma = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255
    sum += luma
    squares += luma * luma
  }
  const mean: [number, number, number] = [r / count / 255, g / count / 255, b / count / 255]
  const luma = sum / count
  return {
    luma,
    deviation: Math.sqrt(Math.max(0, squares / count - luma * luma)),
    cb: (mean[2] - luma) * 0.564,
    cr: (mean[0] - luma) * 0.713,
    mean,
  }
}

/** 左上角和右下角的平均色，用作与照片相融的渐变背景 */
export function photoCornerColors(photo: WallpaperPhoto): [string, string] {
  const sample = scaledCopy(photo.preview, photo.preview.width, photo.preview.height, 64)
  const context = context2d(sample)
  const width = Math.max(1, Math.round(sample.width * 0.16))
  const height = Math.max(1, Math.round(sample.height * 0.16))
  const average = (x: number, y: number) => {
    const { data } = context.getImageData(x, y, width, height)
    const sum = [0, 0, 0]
    for (let i = 0; i < data.length; i += 4) {
      for (let channel = 0; channel < 3; channel += 1) sum[channel] += data[i + channel]
    }
    const hex = sum.map((value) =>
      Math.round(value / (data.length / 4))
        .toString(16)
        .padStart(2, '0'),
    )
    return `#${hex.join('')}`
  }
  return [average(0, 0), average(sample.width - width, sample.height - height)]
}

export async function loadImage(url: string) {
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    throw new PhotoError('decode')
  }
  if (image.naturalWidth * image.naturalHeight > MAX_DECODE_PIXELS) {
    throw new PhotoError('too-large')
  }
  return image
}

export async function createPhoto(url: string, name: string): Promise<WallpaperPhoto> {
  const image = await loadImage(url)
  const source = scaledCopy(image, image.naturalWidth, image.naturalHeight, MAX_SOURCE_EDGE)
  const preview = createPreview(source)
  image.src = ''
  return {
    id: createId('photo'),
    name,
    source: markRaw(source),
    preview: markRaw(preview),
    mask: null,
    maskVersion: 0,
    maskEdits: 0,
    maskStatus: 'none',
    fineMask: false,
    subject: null,
    stats: measureTone(preview),
    placement: createPlacement(),
    effect: createEffect(),
  }
}

export async function createPhotoFromFile(file: File) {
  const url = URL.createObjectURL(file)
  try {
    return await createPhoto(url, file.name)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Safari 不会及时回收大画布，移除照片时主动释放 */
export function releasePhoto(photo: WallpaperPhoto) {
  for (const canvas of [photo.source, photo.preview, photo.mask]) {
    if (canvas) canvas.width = canvas.height = 0
  }
}
