import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { WallpaperRect } from '@/composables/wallpaper/types'
import { cropPixels, growBox } from './cropBox'
import { tightenMask } from './tightenMask'
import type { StickerPicture } from './types'

/** 短边留到 360，放大取景后仍然够 240 的成品使用，又不会占太多内存 */
const FRAME_SHORT_EDGE = 360
/** 框得很扁或很窄时，长边不超过这么多 */
const FRAME_LONG_EDGE = 960
/** 抠图时连同框外一起看：只看半张脸的话，模型认不出人物，会把头发和脸抠缺 */
const SURROUNDINGS = 2
const SURROUNDINGS_EDGE = 640
const LOAD_TIMEOUT = 15_000

export type VideoErrorCode = 'unsupported' | 'too-short' | 'read'

export class VideoError extends Error {
  readonly code: VideoErrorCode

  constructor(code: VideoErrorCode) {
    super(code)
    this.code = code
  }
}

function waitFor(video: HTMLVideoElement, event: string, timeout: number) {
  return new Promise<void>((resolve, reject) => {
    const finish = (settle: () => void) => {
      window.clearTimeout(timer)
      video.removeEventListener(event, onEvent)
      video.removeEventListener('error', onError)
      settle()
    }
    const onEvent = () => finish(resolve)
    const onError = () => finish(() => reject(new VideoError('unsupported')))
    const timer = window.setTimeout(() => finish(() => reject(new VideoError('read'))), timeout)
    video.addEventListener(event, onEvent)
    video.addEventListener('error', onError)
  })
}

/** 载入视频并返回时长；打不开时说明浏览器不支持这种格式 */
export async function openVideo(video: HTMLVideoElement, url: string) {
  const loaded = waitFor(video, 'loadedmetadata', LOAD_TIMEOUT)
  video.src = url
  video.load()
  await loaded
  // iPhone 上没有播放过的视频取不到画面，静音播一下再停
  try {
    await video.play()
  } catch {
    // 省电模式可能不允许播放，后面仍然可以尝试跳转取帧
  }
  video.pause()
  if (!video.videoWidth || !video.videoHeight) throw new VideoError('unsupported')
  if (!Number.isFinite(video.duration)) {
    // 浏览器录制的视频没有写时长，跳到末尾后才会算出来
    const seeked = waitFor(video, 'seeked', LOAD_TIMEOUT)
    video.currentTime = 1e7
    await seeked
  }
  const duration = Number.isFinite(video.duration) ? video.duration : video.currentTime
  if (duration < 0.2) throw new VideoError('too-short')
  return duration
}

export async function seekVideo(video: HTMLVideoElement, time: number) {
  if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) return
  // 部分浏览器在 seeked 时画面还没换好，能拿到“新画面已显示”的通知时多等一下
  const painted = new Promise<void>((resolve) => {
    if (typeof video.requestVideoFrameCallback === 'function') {
      video.requestVideoFrameCallback(() => resolve())
    } else resolve()
  })
  const seeked = waitFor(video, 'seeked', LOAD_TIMEOUT)
  video.currentTime = time
  await seeked
  await Promise.race([painted, new Promise((resolve) => window.setTimeout(resolve, 60))])
}

/** 播一小会儿，量出一帧多少秒；浏览器不支持时按每秒 30 帧算 */
export async function measureFrameTime(video: HTMLVideoElement) {
  const fallback = 1 / 30
  if (typeof video.requestVideoFrameCallback !== 'function') return fallback
  const stamps: number[] = []
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 600)
    const onFrame = (_: number, { mediaTime }: VideoFrameCallbackMetadata) => {
      stamps.push(mediaTime)
      if (stamps.length < 8) video.requestVideoFrameCallback(onFrame)
      else {
        window.clearTimeout(timer)
        resolve()
      }
    }
    video.requestVideoFrameCallback(onFrame)
    video.play().catch(() => resolve())
  })
  video.pause()
  // 播放时可能跳过几帧，最小的间隔才是一帧
  const gaps = stamps.slice(1).map((stamp, index) => stamp - stamps[index])
  const shortest = Math.min(...gaps.filter((gap) => gap > 0.004))
  return shortest < 0.2 ? shortest : fallback
}

/** 连续要求跳转时，跳完一次直接去最新的位置，不排队 */
export function createSeeker(element: () => HTMLVideoElement | null) {
  let wanted = 0
  let running = false
  return async (time: number) => {
    wanted = time
    const video = element()
    if (!video || running) return
    running = true
    try {
      for (let shown = -1; shown !== wanted; ) {
        shown = wanted
        await seekVideo(video, shown)
      }
    } catch {
      // 只用于预览，失败不影响正式截取
    } finally {
      running = false
    }
  }
}

type Pixels = ReturnType<typeof cropPixels>

function grab(video: HTMLVideoElement, region: Pixels, scale: number) {
  const canvas = createCanvas(region.width * scale, region.height * scale)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  const { width, height } = canvas
  context.drawImage(video, region.x, region.y, region.width, region.height, 0, 0, width, height)
  return canvas
}

/** 逐个时间点取画面，crop 不为空时只取框里的部分；signal 中止后立即停下 */
export async function captureFrames(
  video: HTMLVideoElement,
  times: number[],
  crop: WallpaperRect | null,
  signal: AbortSignal,
  onProgress: (done: number) => void,
): Promise<StickerPicture[]> {
  // 直接从原画取框里的部分，不先缩小整个画面，框得再小也保留原有的清晰度
  const region = cropPixels(crop, video.videoWidth, video.videoHeight)
  const scale = Math.min(
    1,
    FRAME_SHORT_EDGE / Math.min(region.width, region.height),
    FRAME_LONG_EDGE / Math.max(region.width, region.height),
  )
  const around =
    crop && cropPixels(growBox(crop, SURROUNDINGS), video.videoWidth, video.videoHeight)
  const inner = around && {
    x: (region.x - around.x) / around.width,
    y: (region.y - around.y) / around.height,
    width: region.width / around.width,
    height: region.height / around.height,
  }
  const pictures: StickerPicture[] = []
  for (const time of times) {
    await seekVideo(video, time)
    if (signal.aborted) {
      releasePictures(pictures)
      throw new DOMException('Aborted', 'AbortError')
    }
    const canvas = grab(video, region, scale)
    pictures.push({
      source: canvas,
      x: 0,
      y: 0,
      width: canvas.width,
      height: canvas.height,
      mask: null,
      surroundings:
        around && inner
          ? {
              view: grab(
                video,
                around,
                Math.min(1, SURROUNDINGS_EDGE / Math.max(around.width, around.height)),
              ),
              inner,
            }
          : undefined,
    })
    onProgress(pictures.length)
  }
  return pictures
}

/** Safari 不会及时回收大画布，用完主动释放 */
export function releasePictures(pictures: StickerPicture[]) {
  for (const { source, mask, surroundings } of pictures) {
    if (source instanceof HTMLCanvasElement) source.width = source.height = 0
    if (mask) mask.width = mask.height = 0
    if (surroundings) surroundings.view.width = surroundings.view.height = 0
  }
}

/** 每帧的遮罩掺入前后两帧各两成，减少轮廓闪动；掺进来的淡影随后收掉。原遮罩会被释放 */
export function steadyMasks(masks: HTMLCanvasElement[]) {
  const steady = masks.map((mask, index) => {
    const canvas = createCanvas(mask.width, mask.height)
    const context = context2d(canvas, { willReadFrequently: true })
    context.globalCompositeOperation = 'lighter'
    const mix: [HTMLCanvasElement, number][] = [
      [masks[index - 1] ?? mask, 0.2],
      [mask, 0.6],
      [masks[index + 1] ?? mask, 0.2],
    ]
    for (const [source, weight] of mix) {
      context.globalAlpha = weight
      context.drawImage(source, 0, 0)
    }
    tightenMask(canvas)
    return canvas
  })
  for (const mask of masks) mask.width = mask.height = 0
  return steady
}
