import { matteBounds } from './maskShapes'
import { context2d, createCanvas } from './photoSource'
import type { SubjectMask } from './subjectMask'
import type { WallpaperRect } from './types'

export interface MattingRequest {
  id: number
  pixels: Uint8ClampedArray
}

export type MattingReply = { id: number } & (
  | { type: 'download'; percent: number }
  | { type: 'running' }
  | { type: 'done'; image: Uint8ClampedArray<ArrayBuffer>; subject: WallpaperRect | null }
  | { type: 'error'; message: string }
)

/** 模型固定输入 1024×1024；照片先拉伸成正方形，结果再还原比例 */
const MODEL_EDGE = 1024
const MASK_EDGE = 1440
/** 空闲一段时间后关掉后台线程，释放模型占用的几百 MB 内存 */
const IDLE_MS = 120_000

export type MattingProgress = { phase: 'download'; percent: number } | { phase: 'running' }

let worker: Worker | null = null
let idleTimer = 0
let requestId = 0
/** 一次只算一张，后面的排队 */
let queue: Promise<unknown> = Promise.resolve()

export function releaseMatting() {
  window.clearTimeout(idleTimer)
  worker?.terminate()
  worker = null
}

function send(pixels: Uint8ClampedArray, onProgress: (progress: MattingProgress) => void) {
  window.clearTimeout(idleTimer)
  worker ??= new Worker(new URL('../../workers/wallpaperMatting.worker.ts', import.meta.url), {
    type: 'module',
  })
  const current = worker
  const id = (requestId += 1)
  return new Promise<Extract<MattingReply, { type: 'done' }>>((resolve, reject) => {
    const finish = () => {
      current.removeEventListener('message', onMessage)
      current.removeEventListener('error', onError)
      idleTimer = window.setTimeout(releaseMatting, IDLE_MS)
    }
    const onMessage = ({ data }: MessageEvent<MattingReply>) => {
      if (data.id !== id) return
      if (data.type === 'download') onProgress({ phase: 'download', percent: data.percent })
      else if (data.type === 'running') onProgress({ phase: 'running' })
      else {
        finish()
        if (data.type === 'done') resolve(data)
        else reject(new Error(data.message))
      }
    }
    const onError = () => {
      finish()
      releaseMatting()
      reject(new Error('MATTING_CRASHED'))
    }
    current.addEventListener('message', onMessage)
    current.addEventListener('error', onError)
    current.postMessage({ id, pixels } satisfies MattingRequest, [pixels.buffer])
  })
}

/** 修补之后重新量范围；按实际像素取，不会裁掉细长的部分 */
export function measureFineMask(mask: HTMLCanvasElement) {
  const { width, height } = mask
  const { data } = context2d(mask).getImageData(0, 0, width, height)
  const matte = new Float32Array(width * height)
  for (let i = 0; i < matte.length; i += 1) matte[i] = data[i * 4 + 3] / 255
  return matteBounds(matte, width, height)
}

export function extractFineSubject(
  photo: HTMLCanvasElement,
  onProgress: (progress: MattingProgress) => void,
): Promise<SubjectMask> {
  const task = queue.then(async () => {
    const square = createCanvas(MODEL_EDGE, MODEL_EDGE)
    const context = context2d(square, { willReadFrequently: true })
    context.imageSmoothingQuality = 'high'
    context.drawImage(photo, 0, 0, MODEL_EDGE, MODEL_EDGE)
    const { data } = context.getImageData(0, 0, MODEL_EDGE, MODEL_EDGE)
    const { image, subject } = await send(data, onProgress)
    context.putImageData(new ImageData(image, MODEL_EDGE, MODEL_EDGE), 0, 0)
    const scale = Math.min(1, MASK_EDGE / Math.max(photo.width, photo.height))
    const mask = createCanvas(photo.width * scale, photo.height * scale)
    const output = context2d(mask, { willReadFrequently: true })
    output.imageSmoothingQuality = 'high'
    output.drawImage(square, 0, 0, mask.width, mask.height)
    square.width = square.height = 0
    return { mask, subject }
  })
  queue = task.catch(() => undefined)
  return task
}
