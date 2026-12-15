import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

type ReadonlyRef<T> = Readonly<Ref<T>>

import {
  HERO_CLIP_FADE_MS,
  HERO_FPS_DESKTOP,
  HERO_FPS_MOBILE,
  HERO_MIN_PLAY_MS,
  HERO_MOBILE_QUERY,
  HERO_SETTLE_MS,
  HERO_SPIN_MS,
  HERO_SWITCH_MS,
} from '@/config/miletHero'
import {
  HERO_BANDS,
  HERO_RING,
  drawHeroRing,
  heroRingLayout,
  loadHeroClip,
  mixHeroBands,
  readHeroClipFrame,
  type HeroClip,
  type HeroClipKind,
} from '@/composables/miletHeroVisual'

export interface MiletHeroPlayerTrack {
  clipKey: string
  kind: HeroClipKind
}

interface UseMiletHeroPlayerOptions {
  tracks: ReadonlyRef<MiletHeroPlayerTrack[]>
  /** 首屏根元素；唱片、曲目信息、编号、封套和 canvas 通过 data-hero-* 属性在其中查找 */
  root: ReadonlyRef<HTMLElement | null>
  /** 环形律动每段的颜色（CSS 变量名后缀，如 rose） */
  segmentColors: ReadonlyRef<string[]>
  /** 指针或焦点在曲目信息上时不自动切换，避免内容在读的时候被换走 */
  hold: ReadonlyRef<boolean>
}

interface SwitchState {
  from: number
  to: number
  start: number
  fromPlayMs: number
  anims: Animation[]
}

const SWITCH_EASE_IN = 'cubic-bezier(0.4, 0, 0.9, 0.6)'
const SWITCH_EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

const smoothstep = (value: number) => value * value * (3 - 2 * value)

/**
 * /milet 首屏「专辑封面」的播放逻辑（仅客户端）：
 * - 可见且未暂停：唱片印刷层旋转，环形律动按片段数据逐帧绘制，片段结束后切到下一首；
 * - 暂停：唱片减速停下，律动回落到片段的平均形状，不再自动切换；
 * - 离开视口或页面隐藏：全部停下；
 * - prefers-reduced-motion：不旋转、不画 canvas（保留静态 SVG）、不自动切换，点曲目编号时直接切换。
 * 服务端只输出 activeIndex = 0 的静态结构。
 */
export function useMiletHeroPlayer({
  tracks,
  root,
  segmentColors,
  hold,
}: UseMiletHeroPlayerOptions) {
  const activeIndex = ref(0)
  const paused = ref(false)
  const live = ref(false)
  const switching = ref(false)

  let disposed = false
  let started = false
  let motionAllowed = false
  let inView = false
  let pageVisible = true
  let raf = 0
  let lastTick = 0
  let lastDraw = 0
  let frameInterval = 1000 / HERO_FPS_DESKTOP
  /** 0 = 停下（平均形状、唱片不转），1 = 正常播放 */
  let motion = 1
  let playMs = 0
  let switchAt = Infinity
  let clips: HeroClip[] = []
  let loadToken = 0
  let current: SwitchState | null = null
  let spinAnims: Animation[] = []
  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let colors: string[] = []
  let layout: number[] = heroRingLayout(segmentColors.value.length)

  const values = new Float32Array(HERO_BANDS)
  const average = new Float32Array(HERO_BANDS)
  const frame = new Float32Array(HERO_BANDS)
  const blend = new Float32Array(HERO_BANDS)

  let reducedMotionQuery: MediaQueryList | null = null
  let mobileQuery: MediaQueryList | null = null
  let intersection: IntersectionObserver | null = null
  let resize: ResizeObserver | null = null
  let idleHandle: number | null = null
  let idleTimer: ReturnType<typeof setTimeout> | null = null

  function query<T extends Element>(selector: string) {
    return root.value?.querySelector<T>(selector) ?? null
  }

  function playLength(clip: HeroClip | undefined) {
    if (!clip) return Infinity
    return clip.durationMs * Math.max(1, Math.ceil(HERO_MIN_PLAY_MS / clip.durationMs))
  }

  function resetPlayback() {
    playMs = 0
    switchAt = playLength(clips[activeIndex.value])
  }

  // ---------------- canvas ----------------

  function readColors() {
    const element = root.value
    if (!element) return
    const style = getComputedStyle(element)
    colors = segmentColors.value.map(
      (name) => style.getPropertyValue(`--color-echo-track-${name}`).trim() || '#1a2c50',
    )
    layout = heroRingLayout(segmentColors.value.length)
  }

  function sizeCanvas() {
    const element = canvas
    if (!element) return
    const width = element.clientWidth
    if (!width) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const pixels = Math.round(width * dpr)
    if (element.width !== pixels) {
      element.width = pixels
      element.height = pixels
    }
    ctx = element.getContext('2d')
    ctx?.setTransform(pixels / HERO_RING.size, 0, 0, pixels / HERO_RING.size, 0, 0)
  }

  function draw() {
    if (!ctx) sizeCanvas()
    if (ctx) drawHeroRing(ctx, values, average, layout, colors)
  }

  // ---------------- 唱片旋转 ----------------

  function createSpin() {
    spinAnims.forEach((anim) => anim.cancel())
    spinAnims = []
    if (!live.value || !root.value) return
    root.value.querySelectorAll<HTMLElement>('[data-hero-print]').forEach((element) => {
      const anim = element.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        {
          duration: HERO_SPIN_MS,
          iterations: Infinity,
        },
      )
      anim.pause()
      spinAnims.push(anim)
    })
    updateSpin()
  }

  function updateSpin() {
    const rate = smoothstep(motion)
    const running = live.value && inView && pageVisible && rate > 0.002
    spinAnims.forEach((anim) => {
      if (running) {
        anim.playbackRate = rate
        if (anim.playState !== 'running') anim.play()
      } else if (anim.playState === 'running') {
        anim.pause()
      }
    })
  }

  // ---------------- 主循环 ----------------

  function canRun() {
    return live.value && inView && pageVisible && (current !== null || motion > 0 || !paused.value)
  }

  function ensureLoop() {
    if (raf || !canRun()) return
    lastTick = performance.now()
    lastDraw = 0
    raf = requestAnimationFrame(tick)
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  function tick(now: number) {
    raf = 0
    if (!canRun()) return
    raf = requestAnimationFrame(tick)
    if (now - lastDraw < frameInterval - 1) return

    const dt = Math.min(100, now - lastTick)
    lastTick = now
    lastDraw = now

    const target = paused.value ? 0 : 1
    if (motion !== target) {
      const step = dt / HERO_SETTLE_MS
      motion = target > motion ? Math.min(target, motion + step) : Math.max(target, motion - step)
      updateSpin()
    }
    const energy = smoothstep(motion)

    if (current) {
      renderSwitch(now, energy)
    } else {
      renderPlay(dt, energy)
    }
    draw()

    if (paused.value && motion === 0 && !current) {
      stopLoop()
    }
  }

  function renderPlay(dt: number, energy: number) {
    const clip = clips[activeIndex.value]
    if (!clip) return
    playMs += dt * energy
    readHeroClipFrame(clip, playMs, frame)
    average.set(clip.average)
    mixHeroBands(values, clip.average, frame, Math.min(1, playMs / HERO_CLIP_FADE_MS) * energy)

    if (playMs < switchAt || tracks.value.length < 2) return
    if (paused.value || motion < 1 || hold.value) {
      switchAt += clip.durationMs
      return
    }
    select((activeIndex.value + 1) % tracks.value.length)
  }

  /** 律动：先回落到旧曲目的平均形状 → 过渡到新曲目的平均形状 → 新唱片滑出后开始播放 */
  function renderSwitch(now: number, energy: number) {
    const state = current!
    const from = clips[state.from]
    const to = clips[state.to]
    if (!from || !to) return
    const k = Math.min(1, Math.max(0, (now - state.start) / HERO_SWITCH_MS))

    if (k < 0.35) {
      readHeroClipFrame(from, state.fromPlayMs + (now - state.start) * energy, frame)
      mixHeroBands(blend, from.average, frame, energy)
      mixHeroBands(values, blend, from.average, k / 0.35)
      average.set(from.average)
    } else if (k < 0.7) {
      mixHeroBands(average, from.average, to.average, (k - 0.35) / 0.35)
      values.set(average)
    } else {
      average.set(to.average)
      values.set(to.average)
    }
  }

  // ---------------- 切换 ----------------

  function completeSwitch(interrupted = false) {
    const state = current
    if (!state) return
    current = null
    if (interrupted) state.anims.forEach((anim) => anim.finish())
    activeIndex.value = state.to
    resetPlayback()
    // 等 DOM 上的 is-active 换好再撤掉动画，最后一帧与静态样式一致，不会闪
    void nextTick(() => {
      state.anims.forEach((anim) => anim.cancel())
      requestAnimationFrame(() => {
        if (!current) switching.value = false
      })
    })
  }

  function buildSwitchAnimations(from: number, to: number) {
    const discFrom = query<HTMLElement>(`[data-hero-disc="${from}"]`)
    const discTo = query<HTMLElement>(`[data-hero-disc="${to}"]`)
    const panelFrom = query<HTMLElement>(`[data-hero-panel="${from}"]`)
    const panelTo = query<HTMLElement>(`[data-hero-panel="${to}"]`)
    const numFrom = query<HTMLElement>(`[data-hero-num="${from}"]`)
    const numTo = query<HTMLElement>(`[data-hero-num="${to}"]`)
    const sleeve = query<HTMLElement>('[data-hero-sleeve]')
    if (!discFrom || !discTo || !panelFrom || !panelTo) return null

    const discStyle = getComputedStyle(discTo)
    const out = discTo.offsetWidth * (parseFloat(discStyle.getPropertyValue('--disc-out')) || 0.3)
    const spin = parseFloat(discStyle.getPropertyValue('--disc-spin')) || 0
    const options: KeyframeAnimationOptions = { duration: HERO_SWITCH_MS, fill: 'both' }
    const anims: Animation[] = [
      discFrom.animate(
        [
          {
            offset: 0,
            transform: `translateX(${out}px) rotate(${spin}deg)`,
            opacity: 1,
            easing: SWITCH_EASE_IN,
          },
          { offset: 0.34, transform: 'translateX(0px) rotate(-90deg)', opacity: 1 },
          { offset: 0.35, transform: 'translateX(0px) rotate(-90deg)', opacity: 0 },
          { offset: 1, transform: 'translateX(0px) rotate(-90deg)', opacity: 0 },
        ],
        options,
      ),
      discTo.animate(
        [
          { offset: 0, transform: 'translateX(0px) rotate(90deg)', opacity: 0 },
          { offset: 0.38, transform: 'translateX(0px) rotate(90deg)', opacity: 0 },
          {
            offset: 0.39,
            transform: 'translateX(0px) rotate(90deg)',
            opacity: 1,
            easing: SWITCH_EASE_OUT,
          },
          { offset: 1, transform: `translateX(${out}px) rotate(${spin}deg)`, opacity: 1 },
        ],
        options,
      ),
      panelFrom.animate(
        [
          { offset: 0, opacity: 1, transform: 'translateY(0)', visibility: 'visible' },
          { offset: 0.3, opacity: 0, transform: 'translateY(-8px)', visibility: 'visible' },
          { offset: 1, opacity: 0, transform: 'translateY(-8px)', visibility: 'hidden' },
        ],
        options,
      ),
      panelTo.animate(
        [
          { offset: 0, opacity: 0, transform: 'translateY(10px)', visibility: 'visible' },
          {
            offset: 0.45,
            opacity: 0,
            transform: 'translateY(10px)',
            visibility: 'visible',
            easing: SWITCH_EASE_OUT,
          },
          { offset: 0.88, opacity: 1, transform: 'translateY(0)', visibility: 'visible' },
          { offset: 1, opacity: 1, transform: 'translateY(0)', visibility: 'visible' },
        ],
        options,
      ),
    ]

    if (sleeve) {
      anims.push(
        sleeve.animate(
          [
            { offset: 0, transform: 'translateX(0)' },
            { offset: 0.33, transform: 'translateX(0)' },
            { offset: 0.37, transform: 'translateX(-3px)' },
            { offset: 0.46, transform: 'translateX(0)' },
            { offset: 1, transform: 'translateX(0)' },
          ],
          options,
        ),
      )
    }

    if (numFrom && numTo) {
      const on = getComputedStyle(numFrom).color
      const off = getComputedStyle(numTo).color
      anims.push(
        numFrom.animate(
          [
            { offset: 0, color: on },
            { offset: 0.4, color: on },
            { offset: 0.41, color: off },
            { offset: 1, color: off },
          ],
          options,
        ),
        numTo.animate(
          [
            { offset: 0, color: off },
            { offset: 0.4, color: off },
            { offset: 0.41, color: on },
            { offset: 1, color: on },
          ],
          options,
        ),
      )
    }

    return anims
  }

  /** 切到指定曲目；正在切换时先把上一次切换收尾 */
  function select(index: number) {
    if (index < 0 || index >= tracks.value.length) return
    if (current) {
      if (current.to === index) return
      completeSwitch(true)
    }
    if (index === activeIndex.value) return

    if (!motionAllowed || !started) {
      activeIndex.value = index
      resetPlayback()
      return
    }

    switching.value = true
    const from = activeIndex.value
    const anims = buildSwitchAnimations(from, index)
    if (!anims) {
      switching.value = false
      activeIndex.value = index
      resetPlayback()
      return
    }

    const state: SwitchState = {
      from,
      to: index,
      start: performance.now(),
      fromPlayMs: playMs,
      anims,
    }
    current = state
    anims[0]!.finished.then(
      () => {
        if (current === state) completeSwitch()
      },
      () => undefined,
    )
    ensureLoop()
  }

  function togglePause() {
    paused.value = !paused.value
    if (!live.value) return
    ensureLoop()
    // 继续播放时从当前位置接着走，不立刻跳到下一首
    if (!paused.value) switchAt = Math.max(switchAt, playMs + HERO_CLIP_FADE_MS)
  }

  // ---------------- 启停 ----------------

  function goLive() {
    if (disposed || live.value || !motionAllowed || clips.length === 0) return
    sizeCanvas()
    readColors()
    const clip = clips[activeIndex.value]
    if (clip) {
      average.set(clip.average)
      values.set(clip.average)
    }
    draw()
    motion = paused.value ? 0 : 1
    resetPlayback()
    live.value = true
    void nextTick(createSpin)
    ensureLoop()
  }

  function stopLive() {
    if (current) completeSwitch(true)
    stopLoop()
    spinAnims.forEach((anim) => anim.cancel())
    spinAnims = []
    live.value = false
  }

  async function loadClips() {
    const token = (loadToken += 1)
    const list = tracks.value
    const loaded = await Promise.all(list.map((track) => loadHeroClip(track.clipKey, track.kind)))
    if (disposed || token !== loadToken) return
    clips = loaded
    if (activeIndex.value >= clips.length) activeIndex.value = 0
    if (live.value) {
      resetPlayback()
      await nextTick()
      createSpin()
      ensureLoop()
    } else {
      goLive()
    }
  }

  function onReducedMotionChange() {
    motionAllowed = !reducedMotionQuery?.matches
    if (motionAllowed) {
      goLive()
    } else {
      stopLive()
    }
  }

  function onMobileChange() {
    frameInterval = 1000 / (mobileQuery?.matches ? HERO_FPS_MOBILE : HERO_FPS_DESKTOP)
  }

  function onVisibilityChange() {
    pageVisible = document.visibilityState !== 'hidden'
    updateSpin()
    if (pageVisible) ensureLoop()
    else stopLoop()
  }

  function start() {
    idleHandle = null
    idleTimer = null
    if (disposed || started || !root.value) return
    started = true

    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    mobileQuery = window.matchMedia(HERO_MOBILE_QUERY)
    motionAllowed = !reducedMotionQuery.matches
    onMobileChange()
    reducedMotionQuery.addEventListener('change', onReducedMotionChange)
    mobileQuery.addEventListener('change', onMobileChange)

    pageVisible = document.visibilityState !== 'hidden'
    document.addEventListener('visibilitychange', onVisibilityChange)

    intersection = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      updateSpin()
      if (inView) ensureLoop()
      else stopLoop()
    })
    intersection.observe(root.value)

    canvas = query<HTMLCanvasElement>('[data-hero-canvas]')
    if (canvas && 'ResizeObserver' in window) {
      resize = new ResizeObserver(() => {
        sizeCanvas()
        if (live.value) draw()
      })
      resize.observe(canvas)
    }

    void loadClips()
  }

  watch(
    () => tracks.value.map((track) => track.clipKey).join('|'),
    () => {
      if (!started) return
      if (current) completeSwitch(true)
      void loadClips()
    },
  )

  watch(
    () => segmentColors.value.join('|'),
    () => {
      if (started) readColors()
    },
  )

  onMounted(() => {
    // 首屏内容先出来，动效放到空闲时再启动
    if ('requestIdleCallback' in window) {
      idleHandle = window.requestIdleCallback(start, { timeout: 1500 })
    } else {
      idleTimer = setTimeout(start, 300)
    }
  })

  onBeforeUnmount(() => {
    disposed = true
    if (idleHandle !== null && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleHandle)
    if (idleTimer !== null) clearTimeout(idleTimer)
    stopLive()
    intersection?.disconnect()
    resize?.disconnect()
    reducedMotionQuery?.removeEventListener('change', onReducedMotionChange)
    mobileQuery?.removeEventListener('change', onMobileChange)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  return { activeIndex, paused, live, switching, select, togglePause }
}
