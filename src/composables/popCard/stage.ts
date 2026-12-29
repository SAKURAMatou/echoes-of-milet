import {
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type Texture,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { buildCard, type CardModel } from './buildCard'
import { buildStand } from './buildStand'
import type { FaceSpec } from './face'
import { CardMotion, type PopMotion, StandMotion } from './motion'
import type { PopModel } from './scene'
import type { StandOptions } from './standArt'
import type { PopAdjust, PopKind, PopPicture } from './types'

const FOV = 30
/** 镜头对准的高度、俯视的高度，以及要装得下的范围 */
const VIEWS: Record<PopKind, { look: number; lift: number; width: number; height: number }> = {
  card: { look: 0.06, lift: 0, width: 3.05, height: 4.2 },
  stand: { look: 1.42, lift: 3, width: 3.9, height: 4.1 },
}

export interface TurnFrame {
  pixels: Uint8ClampedArray
  delay: number
}

/** 3D 舞台：负责渲染、转动和截图。只在画面有变化时才重画 */
export class PopStage {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 60)
  private environment: Texture
  private model: PopModel | null = null
  private motion: PopMotion
  private kind: PopKind = 'card'
  private frame = 0
  private last = 0
  private visible = true
  private pointer: { id: number; x: number; y: number } | null = null
  private cleanup: (() => void)[] = []
  private tilted = false

  constructor(
    private canvas: HTMLCanvasElement,
    private calm: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true })
    const generator = new PMREMGenerator(this.renderer)
    this.environment = generator.fromScene(new RoomEnvironment(), 0.03).texture
    generator.dispose()
    const sun = new DirectionalLight('#ffffff', 1.5)
    sun.position.set(2.5, 4, 5)
    this.scene.add(new HemisphereLight('#ffffff', '#ccd8e0', 1.5), sun)
    this.motion = new CardMotion(!calm)
    this.listen()
  }

  private listen() {
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      run: (event: HTMLElementEventMap[K]) => void,
    ) => {
      this.canvas.addEventListener(type, run)
      this.cleanup.push(() => this.canvas.removeEventListener(type, run))
    }
    on('pointerdown', (event) => {
      if (this.pointer || event.button > 0) return
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
      this.canvas.setPointerCapture(event.pointerId)
      this.motion.grab()
      this.wake()
    })
    on('pointermove', (event) => {
      if (event.pointerId !== this.pointer?.id) return
      // 触屏上下滑动留给页面滚动
      const dy = event.pointerType === 'mouse' ? event.clientY - this.pointer.y : 0
      this.motion.drag(event.clientX - this.pointer.x, dy)
      this.pointer.x = event.clientX
      this.pointer.y = event.clientY
      this.wake()
    })
    const release = (event: PointerEvent) => {
      if (event.pointerId !== this.pointer?.id) return
      this.pointer = null
      this.motion.release()
      this.wake()
    }
    on('pointerup', release)
    on('pointercancel', release)
    on('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      this.turn(event.key === 'ArrowRight' ? 1 : -1)
    })
    const resize = new ResizeObserver(() => this.resize())
    resize.observe(this.canvas)
    const seen = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      if (this.visible) this.wake()
    })
    seen.observe(this.canvas)
    this.cleanup.push(
      () => resize.disconnect(),
      () => seen.disconnect(),
    )
  }

  /** 换成新的卡或立牌；同一种样式保持当前角度 */
  show(kind: PopKind, picture: PopPicture, spec: FaceSpec, adjust: PopAdjust, stand: StandOptions) {
    const next =
      kind === 'card'
        ? buildCard(picture, spec, adjust, this.environment)
        : buildStand(picture, spec, stand, this.environment)
    if (!next) return false
    if (this.model) {
      this.scene.remove(this.model.object)
      this.model.dispose()
    }
    this.model = next
    this.scene.add(next.object)
    if (kind !== this.kind) {
      this.kind = kind
      const idle = !this.calm && !this.tilted
      this.motion = kind === 'card' ? new CardMotion(idle) : new StandMotion(idle)
      this.pointer = null
      this.resize()
    }
    this.wake()
    return true
  }

  place(adjust: PopAdjust) {
    if (this.kind === 'card') (this.model as CardModel | null)?.place(adjust)
    this.wake()
  }

  turn(direction: 1 | -1) {
    this.motion.turn(direction)
    this.wake()
  }

  /** 跟着手机倾斜；要在点击事件里调用，iPhone 会先询问是否允许 */
  async followTilt() {
    const sensor = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
      | undefined
    if (!sensor) return false
    if (sensor.requestPermission && (await sensor.requestPermission()) !== 'granted') return false
    let level: number | null = null
    const toRadians = Math.PI / 180
    const onTilt = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null || this.pointer) return
      level ??= beta
      this.motion.lean(gamma * toRadians, (beta - level) * toRadians * 0.6)
      this.wake()
    }
    window.addEventListener('deviceorientation', onTilt)
    this.cleanup.push(() => window.removeEventListener('deviceorientation', onTilt))
    this.tilted = true
    return true
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.aim(clientWidth / clientHeight)
    this.draw()
    this.wake()
  }

  private aim(aspect: number) {
    const { look, lift, width, height } = VIEWS[this.kind]
    const span = 2 * Math.tan((FOV * Math.PI) / 360)
    const distance = Math.max(height / span, width / span / aspect) + 0.5
    this.camera.aspect = aspect
    this.camera.position.set(0, look + lift, Math.sqrt(distance ** 2 - lift ** 2))
    this.camera.lookAt(0, look, 0)
    this.camera.updateProjectionMatrix()
  }

  private draw(yaw = this.motion.yaw, pitch = this.motion.pitch) {
    if (!this.model) return
    this.model.object.rotation.set(pitch, yaw, 0)
    this.model.update(yaw)
    this.renderer.render(this.scene, this.camera)
  }

  private wake() {
    if (this.frame || !this.visible) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.loop)
  }

  private loop = (now: number) => {
    this.frame = 0
    const seconds = Math.min(0.05, Math.max(0, now - this.last) / 1000)
    this.last = now
    const moving = this.motion.tick(seconds)
    this.draw()
    if (moving && this.visible) this.frame = requestAnimationFrame(this.loop)
  }

  /** 按指定大小画几个角度，交给 use 取走；结束后恢复页面上的画面 */
  private capture<T>(size: number, use: (render: (yaw: number, pitch: number) => void) => T) {
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(size, size, false)
    this.aim(1)
    try {
      return use((yaw, pitch) => this.draw(yaw, pitch))
    } finally {
      this.resize()
    }
  }

  /** 动图用纯色背景，体积更小，也没有色带 */
  private paintBackdrop(context: CanvasRenderingContext2D, flat: boolean) {
    const [top, bottom] = this.model!.colors.backdrop
    const { width, height } = context.canvas
    if (flat) context.fillStyle = top
    else {
      const gradient = context.createLinearGradient(0, 0, 0, height)
      gradient.addColorStop(0, top)
      gradient.addColorStop(1, bottom)
      context.fillStyle = gradient
    }
    context.fillRect(0, 0, width, height)
  }

  /** 当前角度的图片 */
  snapshot(size: number) {
    const canvas = createCanvas(size, size)
    const context = context2d(canvas)
    this.paintBackdrop(context, false)
    this.capture(size, (render) => {
      render(this.motion.yaw, this.motion.pitch)
      context.drawImage(this.canvas, 0, 0)
    })
    return canvas
  }

  /** 首尾相接的一圈画面：立体卡左右摆动一次，立牌转一整圈 */
  turntable(size: number): TurnFrame[] {
    const canvas = createCanvas(size, size)
    const context = context2d(canvas, { willReadFrequently: true })
    const card = this.kind === 'card'
    const count = card ? 15 : 32
    const angles = Array.from({ length: count }, (_, index) =>
      card
        ? -0.55 * Math.cos((Math.PI * index) / (count - 1))
        : -0.45 + (index * Math.PI * 2) / count,
    )
    const frames = this.capture(size, (render) =>
      angles.map((yaw) => {
        render(yaw, card ? 0.04 : 0)
        this.paintBackdrop(context, true)
        context.drawImage(this.canvas, 0, 0)
        return {
          pixels: context.getImageData(0, 0, size, size).data as Uint8ClampedArray,
          delay: card ? 80 : 90,
        }
      }),
    )
    // 摆回来的画面和去时一样，不用重画
    return card ? [...frames, ...frames.slice(1, -1).reverse()] : frames
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.visible = false
    this.cleanup.forEach((run) => run())
    this.model?.dispose()
    this.environment.dispose()
    this.renderer.dispose()
  }
}
