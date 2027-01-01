import { onBeforeUnmount, onMounted, ref } from 'vue'

import { createSeeker, measureFrameTime, openVideo } from './videoClip'

/** loop 循环播放选中的一段，free 一直往后播 */
export type PlayMode = 'loop' | 'free'

/** 弹窗里的播放器；range 随时返回当前选中的一段 */
export function useClipPlayer(url: string, range: () => { start: number; end: number }) {
  const element = ref<HTMLVideoElement | null>(null)
  const status = ref<'opening' | 'ready' | 'failed'>('opening')
  const mode = ref<PlayMode | null>(null)
  const time = ref(range().start)
  /** 一帧多少秒 */
  const frameTime = ref(1 / 30)
  const duration = ref(0)
  const seek = createSeeker(() => element.value)
  let request = 0

  function tick() {
    request = 0
    const video = element.value
    if (!video || !mode.value) return
    if (mode.value === 'loop') {
      const { start, end } = range()
      const outside = video.currentTime >= end || video.currentTime < start - 0.1
      if (outside && !video.seeking) video.currentTime = start
      time.value = Math.min(end, Math.max(start, video.currentTime))
    } else time.value = video.currentTime
    request = requestAnimationFrame(tick)
  }

  async function run() {
    const video = element.value
    try {
      await video?.play()
    } catch {
      // 刚开始播就暂停也会到这里；只有真的没播起来才改状态
      if (video?.paused) mode.value = null
    }
  }

  function play(next: PlayMode) {
    if (status.value !== 'ready') return
    mode.value = next
    void run()
    if (!request) request = requestAnimationFrame(tick)
  }

  function pause() {
    mode.value = null
    element.value?.pause()
  }

  /** 停下来显示某一刻的画面 */
  function show(at: number) {
    pause()
    time.value = at
    void seek(at)
  }

  /** 播到视频末尾时浏览器会自己停下；循环时从头接着播 */
  function onEnded() {
    if (mode.value !== 'loop') return pause()
    element.value!.currentTime = range().start
    void run()
  }

  onMounted(async () => {
    const video = element.value
    if (!video) return
    try {
      duration.value = await openVideo(video, url)
      frameTime.value = await measureFrameTime(video)
      await seek(time.value)
      status.value = 'ready'
    } catch {
      status.value = 'failed'
    }
  })

  onBeforeUnmount(() => {
    cancelAnimationFrame(request)
    mode.value = null
    const video = element.value
    video?.removeAttribute('src')
    video?.load()
  })

  return { element, status, mode, time, frameTime, duration, play, pause, show, onEnded }
}
