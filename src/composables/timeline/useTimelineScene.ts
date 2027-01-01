import { onBeforeUnmount, onMounted, type Ref } from 'vue'

import { usePageScroll } from '@/composables/page-scroll'
import type { TimelineSceneId } from '@/config/timelineScenes'
import { createPaceGuard, createRoadMotion } from './roadMotion'
import type { PaintedScene } from './scenes'
import type { TimelineStageTheme } from './timelineStages'

export interface TimelineSceneTarget {
  /** 阶段编号，变化时交叉淡入 */
  key: string
  /** 为空时先不画，只显示底色 */
  scene: TimelineSceneId | null
  theme: TimelineStageTheme
}

/** 画面交叉淡入的时间，与底色、文字的过渡一致 */
const FADE_MS = 700
/** 远景横移一个来回，路面要走多少像素 */
const PAN_PERIOD = 5000

interface Slot {
  root: HTMLElement
  back: HTMLCanvasElement
  way: HTMLCanvasElement
  front: HTMLCanvasElement
  painted: PaintedScene | null
}

/**
 * 在固定的背景里画阶段场景。两组画布轮流使用：新阶段画在空闲的一组上再淡入，
 * 旧的一组等淡入结束后隐藏。滚动时只重画路面这一层，远景和前景不动。
 */
export function useTimelineScene(root: Ref<HTMLElement | null>, target: () => TimelineSceneTarget) {
  const pageScroll = usePageScroll()
  let paint: typeof import('./scenes').createTimelineScene | null = null
  let slots: Slot[] = []
  let current: Slot | null = null
  /** 正在显示或正在画的阶段 */
  let currentKey: string | null = null
  /** 已经显示出来的阶段 */
  let shownKey: string | null = null
  let showRound = 0
  let size = { width: 0, height: 0 }
  let retireTimer = 0
  let resizeObserver: ResizeObserver | null = null
  let unsubscribe: (() => void) | null = null
  let idleHandle = 0
  let disposed = false
  let motion = createRoadMotion()
  /** 设备跟不上时让路面歇着 */
  const pace = createPaceGuard()
  /** 系统设置了减少动态效果时，路面一直静止 */
  let still = false
  /** 换阶段要到什么时候才结束。这段时间在画新场景，还要同时画两组路面，卡顿不说明设备慢 */
  let settledAt = 0
  let frameHandle = 0
  /** 上一帧的时间；0 表示刚开始走，还不知道一帧多长 */
  let lastFrameAt = 0

  /** 手机拉过头回弹时，位置会超出两端，那一段不算走过的路 */
  const scrollTop = () => {
    const { top, max } = pageScroll.state
    return Math.max(0, Math.min(top, max || top))
  }

  function createSlot(): Slot {
    const element = document.createElement('div')
    element.className = 'timeline-scene__slot'
    const canvases = ['back', 'way', 'front'].map((name) => {
      const canvas = document.createElement('canvas')
      canvas.className = `timeline-scene__${name}`
      element.append(canvas)
      return canvas
    })
    root.value?.append(element)
    return {
      root: element,
      back: canvases[0],
      way: canvases[1],
      front: canvases[2],
      painted: null,
    }
  }

  function fit(canvas: HTMLCanvasElement, width: number, height: number, ratio: number) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    canvas.style.width = `${width}px`
    const ctx = canvas.getContext('2d')
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0)
    return ctx
  }

  /**
   * 画好一组画布的几个步骤。远景和前景只在换阶段、改配色、改尺寸时画；换阶段时分几帧完成，
   * 避免滚动中卡一下。
   */
  function paintSteps(slot: Slot, scene: TimelineSceneId, theme: TimelineStageTheme) {
    const { width, height } = size
    const pixelRatio = window.devicePixelRatio || 1
    const sharp = Math.min(pixelRatio, 1.5)
    let painted: PaintedScene
    return [
      () => {
        painted = paint!(scene, theme, width, height)
      },
      () => {
        const ctx = fit(slot.back, painted.backWidth, height, sharp)
        if (ctx) painted.paintBack(ctx)
      },
      () => {
        const ctx = fit(slot.front, width, height, sharp)
        if (ctx) painted.paintFront?.(ctx)
      },
      () => {
        // 路面每帧重画，手机上用 1 倍分辨率换流畅
        fit(slot.way, width, height, width < 600 ? 1 : sharp)
        slot.painted = painted
        paintWay(slot)
      },
    ]
  }

  function paintWay(slot: Slot) {
    const { painted, way, back } = slot
    const ctx = way.getContext('2d')
    if (!painted || !ctx) return
    ctx.clearRect(0, 0, size.width, size.height)
    painted.paintWay(ctx, motion.travel)
    const spare = painted.backWidth - size.width
    if (spare > 0) {
      const phase = (1 - Math.cos((motion.travel / PAN_PERIOD) * 2 * Math.PI)) / 2
      back.style.transform = `translate3d(${(-spare * phase).toFixed(1)}px, 0, 0)`
    } else {
      back.style.transform = ''
    }
  }

  function retire(slot: Slot) {
    slot.root.classList.remove('is-active', 'is-leaving')
    slot.painted = null
  }

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

  async function show() {
    if (disposed || !paint || !root.value || !size.width) return
    const next = target()
    if (next.key === currentKey) return
    currentKey = next.key
    showRound += 1
    const round = showRound
    window.clearTimeout(retireTimer)
    const previous = current
    slots.filter((slot) => slot !== previous).forEach(retire)

    if (!next.scene) {
      settledAt = 0
      current = null
      previous?.root.classList.remove('is-active')
      if (previous) retire(previous)
      return
    }
    settledAt = Infinity
    let slot = slots.find((item) => item !== previous)
    if (!slot) {
      slot = createSlot()
      slots.push(slot)
    }
    for (const step of paintSteps(slot, next.scene, next.theme)) {
      step()
      await nextFrame()
      // 画到一半又换了阶段或离开了页面
      if (disposed || round !== showRound) return
    }
    previous?.root.classList.add('is-leaving')
    slot.root.classList.add('is-active')
    current = slot
    shownKey = next.key
    settledAt = performance.now() + FADE_MS
    retireTimer = window.setTimeout(() => previous && retire(previous), FADE_MS)
  }

  /** 配色、场景或尺寸变了，原地重画，不做淡入 */
  function repaint() {
    if (disposed) return
    const { key, scene, theme } = target()
    if (current && scene && key === shownKey && key === currentKey) {
      paintSteps(current, scene, theme).forEach((step) => step())
      return
    }
    currentKey = null
    void show()
  }

  function measure() {
    const element = root.value
    if (!element) return
    const width = element.clientWidth
    const height = element.clientHeight
    if (width === size.width && height === size.height) return
    size = { width, height }
    if (width && height) repaint()
  }

  function onScroll() {
    if (still) return
    if (!pace.ready(performance.now())) return motion.rest(scrollTop())
    motion.scroll(scrollTop(), size.height)
    if (!motion.moving || frameHandle) return
    lastFrameAt = 0
    frameHandle = requestAnimationFrame(drive)
  }

  /** 路面还没走完就一帧一帧画下去，停手后滑行到停下为止 */
  function drive(now: number) {
    frameHandle = 0
    const gap = lastFrameAt ? now - lastFrameAt : 0
    lastFrameAt = now
    // 切到后台再回来会隔很久，不算慢，也不能一下子走很远
    const paused = gap > 1000
    motion.step(paused || !gap ? 16 : gap)
    const visible = slots.filter((slot) => slot.painted)
    visible.forEach(paintWay)
    if (visible.length && gap && !paused && now > settledAt) pace.frame(gap, now)
    if (!pace.ready(now)) return motion.rest(scrollTop())
    if (motion.moving) frameHandle = requestAnimationFrame(drive)
  }

  async function start() {
    const scenes = await import('./scenes')
    if (disposed) return
    paint = scenes.createTimelineScene
    measure()
    if (typeof ResizeObserver !== 'undefined' && root.value) {
      resizeObserver = new ResizeObserver(measure)
      resizeObserver.observe(root.value)
    }
    motion = createRoadMotion(scrollTop())
    unsubscribe = pageScroll.subscribeScrollFrame(onScroll)
    void show()
  }

  onMounted(() => {
    still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // 底色已经由首屏给出，画面等浏览器空闲再画，不和正文抢资源
    if ('requestIdleCallback' in window) {
      idleHandle = window.requestIdleCallback(() => void start(), { timeout: 1200 })
    } else {
      idleHandle = globalThis.setTimeout(() => void start(), 200) as unknown as number
    }
  })

  onBeforeUnmount(() => {
    disposed = true
    if ('cancelIdleCallback' in window) window.cancelIdleCallback(idleHandle)
    else globalThis.clearTimeout(idleHandle)
    cancelAnimationFrame(frameHandle)
    window.clearTimeout(retireTimer)
    resizeObserver?.disconnect()
    unsubscribe?.()
    slots = []
    current = null
  })

  return { show: () => void show(), repaint }
}
