import { computed, markRaw, reactive, ref, shallowRef } from 'vue'

import {
  FINE_SECONDS,
  type CutoutChoice,
  type CutoutIssue,
  type CutoutMethod,
} from './cutoutMethods'
import { fitClip, type Clip, type ClipLimits } from './clipRange'
import { unionRect } from './framing'
import { sampleTimes } from './timeline'
import {
  createPlacement,
  VIDEO_DEFAULT_SECONDS,
  VIDEO_FPS,
  VIDEO_MAX_SECONDS,
  VIDEO_MIN_SECONDS,
  type StickerPicture,
} from './types'
import {
  captureFrames,
  createSeeker,
  openVideo,
  releasePictures,
  steadyMasks,
  VideoError,
  type VideoErrorCode,
} from './videoClip'
import type { WallpaperRect } from '@/composables/wallpaper/types'

export type VideoIssue = VideoErrorCode | CutoutIssue
export type VideoStatus = 'empty' | 'opening' | 'reading' | 'downloading' | 'cutting' | 'ready'

const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError'

interface VideoCut {
  masks: HTMLCanvasElement[]
  subject: WallpaperRect
}

/** 视频素材：选一段 → 逐帧取画面 → 需要时逐帧抠图。只在本机处理 */
export function useStickerVideo() {
  const element = ref<HTMLVideoElement | null>(null)
  const status = ref<VideoStatus>('empty')
  const issue = ref<VideoIssue | null>(null)
  /** 0 到 1，读取和抠图各自从头算 */
  const progress = ref(0)
  const duration = ref(0)
  const start = ref(0)
  const length = ref(VIDEO_DEFAULT_SECONDS)
  const pictures = shallowRef<StickerPicture[]>([])
  const subject = shallowRef<WallpaperRect | null>(null)
  const cutout = ref(false)
  const method = ref<CutoutMethod>('fast')
  /** 精细抠图大约还要几秒 */
  const remaining = ref(0)
  /** 当前画面的抠图结果，两种方式各留一份，切换时不用重算 */
  let cuts: Partial<Record<CutoutMethod, VideoCut>> = {}
  const boomerang = ref(false)
  const speed = ref<'1' | '1.5' | '2'>('1')
  const placement = reactive(createPlacement())
  /** 本机文件的临时地址，框选窗口用它另开一个播放器 */
  const url = ref('')
  /** 视频原画的尺寸 */
  const frame = shallowRef({ width: 1, height: 1 })
  /** 只取画面里的这一块；null 为整个画面 */
  const crop = shallowRef<WallpaperRect | null>(null)

  const maxLength = computed(() => Math.min(VIDEO_MAX_SECONDS, duration.value || VIDEO_MAX_SECONDS))
  const minLength = computed(() => Math.min(VIDEO_MIN_SECONDS, maxLength.value))
  const limits = computed<ClipLimits>(() => ({
    duration: duration.value,
    min: VIDEO_MIN_SECONDS,
    max: VIDEO_MAX_SECONDS,
  }))
  const maxStart = computed(() => Math.max(0, duration.value - length.value))
  const busy = computed(() => !['empty', 'ready'].includes(status.value))

  const showAt = createSeeker(() => element.value)
  let task: AbortController | null = null
  let settleTimer = 0

  function clearPictures() {
    releasePictures(pictures.value)
    for (const { masks } of Object.values(cuts))
      masks.forEach((mask) => (mask.width = mask.height = 0))
    cuts = {}
    pictures.value = []
    subject.value = null
  }

  function stop() {
    window.clearTimeout(settleTimer)
    task?.abort()
    task = null
  }

  async function open(file: File) {
    const video = element.value
    if (!video) return
    stop()
    clearPictures()
    issue.value = null
    status.value = 'opening'
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = URL.createObjectURL(file)
    const current = (task = new AbortController())
    try {
      const total = await openVideo(video, url.value)
      if (current.signal.aborted) return
      duration.value = total
      frame.value = { width: video.videoWidth, height: video.videoHeight }
      crop.value = null
      length.value = Math.min(VIDEO_DEFAULT_SECONDS, total)
      start.value = 0
      Object.assign(placement, createPlacement())
    } catch (error) {
      if (current.signal.aborted) return
      status.value = 'empty'
      duration.value = 0
      issue.value = error instanceof VideoError ? error.code : 'read'
      return
    }
    await read()
  }

  /** 重新取这一段的画面 */
  async function read() {
    const video = element.value
    if (!video || !duration.value) return
    stop()
    const current = (task = new AbortController())
    issue.value = null
    status.value = 'reading'
    progress.value = 0
    try {
      const times = sampleTimes(start.value, length.value, VIDEO_FPS, duration.value)
      const next = await captureFrames(video, times, crop.value, current.signal, (done) => {
        progress.value = done / times.length
      })
      clearPictures()
      pictures.value = next.map((picture) => markRaw(picture))
      if (cutout.value) await cut(current)
      else status.value = 'ready'
    } catch (error) {
      if (isAbort(error) || current.signal.aborted) return
      console.error('sticker video read failed', error)
      status.value = pictures.value.length ? 'ready' : 'empty'
      issue.value = 'read'
    }
  }

  function useCut({ masks, subject: found }: VideoCut) {
    subject.value = found
    pictures.value = pictures.value.map((picture, index) =>
      markRaw({ ...picture, mask: masks[index] }),
    )
    status.value = 'ready'
  }

  async function cut(current: AbortController) {
    const by = method.value
    const ready = cuts[by]
    if (ready) return useCut(ready)
    status.value = 'cutting'
    progress.value = 0
    const total = pictures.value.length
    remaining.value = total * FINE_SECONDS
    const masks: HTMLCanvasElement[] = []
    const rects: (WallpaperRect | null)[] = []
    const drop = () => masks.forEach((mask) => (mask.width = mask.height = 0))
    try {
      const { cutPicture } = await import('./cutPicture')
      let began = performance.now()
      for (const picture of pictures.value) {
        // 每帧之间让出主线程，进度和按钮才有反应
        await new Promise((resolve) => window.setTimeout(resolve))
        if (current.signal.aborted) return drop()
        const result = await cutPicture(picture, by, (percent) => {
          if (current.signal.aborted) return
          status.value = percent === null ? 'cutting' : 'downloading'
          progress.value = percent === null ? masks.length / total : percent / 100
          // 下载的时间不算进每帧的速度
          if (percent !== null) began = performance.now()
        })
        masks.push(result.mask)
        if (current.signal.aborted) return drop()
        rects.push(result.subject)
        progress.value = masks.length / total
        remaining.value =
          ((performance.now() - began) / 1000 / masks.length) * (total - masks.length)
      }
      const found = unionRect(rects)
      if (found) {
        cuts[by] = { masks: steadyMasks(masks), subject: found }
        return useCut(cuts[by])
      }
      drop()
      cutout.value = false
      issue.value = 'no-person'
    } catch (error) {
      drop()
      if (current.signal.aborted) return
      console.error(`sticker video ${by} cutout failed`, error)
      if (by === 'fine') {
        method.value = 'fast'
        await cut(current)
        if (!current.signal.aborted && !issue.value) issue.value = 'fine'
        return
      }
      cutout.value = false
      issue.value = 'cutout'
    }
    status.value = 'ready'
  }

  async function setCutout(choice: CutoutChoice) {
    const on = choice !== 'off'
    if (on !== cutout.value) Object.assign(placement, createPlacement())
    cutout.value = on
    issue.value = null
    if (on) method.value = choice
    const cutting = status.value === 'cutting' || status.value === 'downloading'
    // 正在抠图时换方式或关掉：画面已经取好，直接可用
    if (cutting) {
      stop()
      status.value = 'ready'
    }
    if (on && status.value === 'ready') await cut((task = new AbortController()))
  }

  /** 拖动滑杆时先显示对应的画面，停下来再重新截取 */
  function changeRange() {
    if (!duration.value) return
    start.value = Math.min(start.value, maxStart.value)
    stop()
    status.value = 'reading'
    progress.value = 0
    void showAt(start.value)
    settleTimer = window.setTimeout(() => void read(), 450)
  }

  /** 在选片段窗口里选好了一段 */
  function setClip(clip: Clip) {
    if (!duration.value) return
    const next = fitClip(clip, limits.value)
    if (next.start === start.value && next.length === length.value) return
    start.value = next.start
    length.value = next.length
    void read()
  }

  /** 换了框就重新截取；旧画面和新框对不上，先清掉 */
  function setCrop(next: WallpaperRect | null) {
    if (!duration.value) return
    stop()
    crop.value = next
    clearPictures()
    Object.assign(placement, createPlacement())
    void read()
  }

  function dispose() {
    stop()
    clearPictures()
    const video = element.value
    if (video) {
      video.removeAttribute('src')
      video.load()
    }
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = ''
  }

  return {
    element,
    status,
    issue,
    progress,
    duration,
    start,
    length,
    pictures,
    subject,
    cutout,
    method,
    remaining,
    boomerang,
    speed,
    placement,
    url,
    frame,
    crop,
    maxLength,
    minLength,
    maxStart,
    limits,
    busy,
    open,
    read,
    setCutout,
    setCrop,
    setClip,
    changeRange,
    dispose,
  }
}

export type StickerVideo = ReturnType<typeof useStickerVideo>
