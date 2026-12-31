import { css, mix, random, type Rgb, type Tones } from './kit'

type Ctx = CanvasRenderingContext2D

export interface RoadShape {
  width: number
  height: number
  /** 地平线高度，占画面的比例 */
  horizon: number
  /** 画面底部的路面半宽，占画面宽度的比例 */
  halfWidth: number
  /** 弯道的幅度（以半个路宽计）与一个来回的长度 */
  bend: number
  wavelength: number
}

/** 离镜头最近的位置。底边是 1，更小的值在画面下方，但那里的树冠仍可能看得见 */
export const NEAR = 0.86
export const FAR = 46

/**
 * 道路的透视。depth 是到镜头的距离，画面底边为 1；滚动 1px 相当于路面在底边移动 1px，
 * 所以近处的路和正文同速、同方向移动，越远越慢。
 *
 * travel 增加时路向远处退去：往下滚动是往回走，看到的是走过的路。
 */
export function createRoad(shape: RoadShape) {
  const { width, height, bend, wavelength } = shape
  const horizonY = height * shape.horizon
  const ground = height - horizonY
  const half = width * shape.halfWidth
  const omega = (2 * Math.PI) / wavelength
  // 两个不同周期叠加，弯道不会显得重复
  const center = (world: number) =>
    bend * (Math.sin(world * omega) + 0.45 * Math.sin(world * omega * 0.43 + 1.3))
  const slope = (world: number) =>
    bend * omega * (Math.cos(world * omega) + 0.45 * 0.43 * Math.cos(world * omega * 0.43 + 1.3))

  /** travel 是滚动的像素 */
  function at(travel: number) {
    const offset = travel / ground
    const here = 1 - offset
    const c0 = center(here)
    const s0 = slope(here)
    /** side：以半个路宽计的横向位置，-1 是左边线，1 是右边线 */
    const project = (depth: number, side = 0) => {
      const drift = center(depth - offset) - c0 - s0 * (depth - 1)
      return {
        x: width / 2 + ((drift + side) * half) / depth,
        y: horizonY + ground / depth,
        scale: 1 / depth,
      }
    }
    return {
      offset,
      project,
      /** 沿路每隔 step 放一个东西，从远到近；index 固定对应路上的同一个位置 */
      along(
        step: number,
        near: number,
        far: number,
        visit: (depth: number, index: number) => void,
      ) {
        const first = Math.ceil((near - offset) / step)
        for (let index = Math.floor((far - offset) / step); index >= first; index -= 1) {
          visit(index * step + offset, index)
        }
      },
    }
  }
  return { ...shape, horizonY, ground, half, at }
}
export type Road = ReturnType<typeof createRoad>
export type RoadView = ReturnType<Road['at']>

/** 从近到远的取样位置，近处密、远处疏 */
export const DEPTHS = Array.from({ length: 44 }, (_, index) => {
  const t = index / 43
  return NEAR * Math.pow(FAR / NEAR, t)
})

/** 沿着道路的一条带子：路面、边线、路肩 */
export function strip(
  ctx: Ctx,
  view: RoadView,
  left: number,
  right: number,
  fill: string | CanvasGradient,
) {
  ctx.beginPath()
  for (const depth of DEPTHS) {
    const point = view.project(depth, left)
    ctx.lineTo(point.x, point.y)
  }
  for (let index = DEPTHS.length - 1; index >= 0; index -= 1) {
    const point = view.project(DEPTHS[index], right)
    ctx.lineTo(point.x, point.y)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

/** 车道虚线 */
export function dashes(
  ctx: Ctx,
  view: RoadView,
  side: number,
  options: { step: number; length: number; width: number; color: string; far?: number },
) {
  const { step, length, width, color, far = 18 } = options
  ctx.fillStyle = color
  ctx.beginPath()
  view.along(step, NEAR - length, far, (depth) => {
    const near = Math.max(NEAR * 0.9, depth)
    if (depth + length <= near) return
    const a = view.project(near, side - width)
    const b = view.project(near, side + width)
    const c = view.project(depth + length, side + width)
    const d = view.project(depth + length, side - width)
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineTo(c.x, c.y)
    ctx.lineTo(d.x, d.y)
    ctx.closePath()
  })
  ctx.fill()
}

/**
 * 路边立起来的一面：山崖、灌木、护栏。底边沿着路，顶边高度由 rise 决定，
 * rise 的参数是路上的固定位置，所以轮廓会跟着路一起移动。
 */
export function wall(
  ctx: Ctx,
  road: Road,
  view: RoadView,
  options: {
    side: number
    /** 高度，以画面底边处的地面高度为 1 */
    rise: (world: number) => number
    /** 顶边向外倾斜多少个半路宽 */
    lean?: (world: number) => number
    colors: string[]
    /** 多远时完全融进空气 */
    haze: number
    near?: number
    far?: number
  },
) {
  const { side, rise, lean, colors, haze, near = 0.5, far = 30 } = options
  const count = 46
  const depths = Array.from(
    { length: count },
    (_, index) => near * Math.pow(far / near, index / (count - 1)),
  )
  const points = depths.map((depth) => {
    const world = depth - view.offset
    const foot = view.project(depth, side)
    const top = view.project(depth, side + (lean ? lean(world) : 0))
    return { depth, foot, x: top.x, y: top.y - rise(world) * road.ground * foot.scale }
  })
  // 外侧一直填到画面边缘
  const edge = side < 0 ? -road.width * 0.2 : road.width * 1.2
  for (let index = count - 2; index >= 0; index -= 1) {
    const a = points[index]
    const b = points[index + 1]
    ctx.fillStyle = colors[hazeIndex(a.depth, haze, colors.length)]
    ctx.beginPath()
    ctx.moveTo(a.foot.x, a.foot.y + 1)
    ctx.lineTo(b.foot.x, b.foot.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineTo(edge, b.y)
    ctx.lineTo(edge, a.foot.y + 1)
    ctx.closePath()
    ctx.fill()
  }
  return points
}

/** 距离对应的颜色编号：近处取第一个，越远越接近最后一个 */
export function hazeIndex(depth: number, haze: number, steps: number) {
  const t = 1 - Math.exp(-Math.max(0, depth - 1) / haze)
  return Math.min(steps - 1, Math.max(0, Math.round(t * (steps - 1))))
}

/** 路面颜色：越远越接近地平线处的空气颜色 */
export function roadFill(ctx: Ctx, road: Road, tones: Tones, near: Rgb, far: Rgb) {
  const gradient = ctx.createLinearGradient(0, road.horizonY, 0, road.height)
  gradient.addColorStop(0, css(tones.tone(far)))
  gradient.addColorStop(0.3, css(tones.tone(mix(near, far, 0.38))))
  gradient.addColorStop(1, css(tones.tone(near)))
  return gradient
}

/**
 * 比视线高的山崖。岩面按路上的固定位置切块，滚动时整块移动，不会闪烁。
 * faces 是几组深浅不同的颜色（每组从近到远），cap 是崖顶的植被。
 */
export function cliff(
  ctx: Ctx,
  road: Road,
  view: RoadView,
  options: {
    side: number
    rise: (world: number) => number
    /** 崖顶向外倾斜多少个半路宽 */
    lean: number
    faces: string[][]
    cap?: string[]
    haze: number
    step?: number
    far?: number
  },
) {
  const { side, rise, lean, faces, cap, haze, step = 0.5, far = 26 } = options
  const sign = Math.sign(side)
  const levels = [0, 0.3, 0.62, 1]
  const corner = (depth: number, index: number, level: number) => {
    const jitter = level === 0 ? 0 : (random(index * 3 + level * 71) - 0.5) * 0.34
    const p = view.project(depth, side + sign * (lean * level + jitter))
    return { x: p.x, y: p.y - rise(index * step) * level * road.ground * p.scale, scale: p.scale }
  }
  view.along(step, 0.42, far, (depth, index) => {
    const tint = hazeIndex(depth, haze, faces[0].length)
    const quad = (a: Corner, b: Corner, c: Corner, d: Corner, color: string) => {
      ctx.fillStyle = color
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.lineTo(c.x, c.y)
      ctx.lineTo(d.x, d.y)
      ctx.closePath()
      ctx.fill()
      // 补上相邻色块之间的细缝
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
    for (let band = 0; band < levels.length - 1; band += 1) {
      const face = faces[Math.floor(random(index * 7 + band * 13) * faces.length)]
      quad(
        corner(depth, index, levels[band]),
        corner(depth + step, index + 1, levels[band]),
        corner(depth + step, index + 1, levels[band + 1]),
        corner(depth, index, levels[band + 1]),
        face[tint],
      )
    }
    if (!cap) return
    const a = corner(depth, index, 1)
    const b = corner(depth + step, index + 1, 1)
    const lift = (value: number) => road.ground * (0.05 + 0.1 * random(value * 5 + 2))
    quad(
      { ...a, y: a.y + 0.05 * road.ground * a.scale },
      { ...b, y: b.y + 0.05 * road.ground * b.scale },
      { ...b, y: b.y - lift(index + 1) * b.scale },
      { ...a, y: a.y - lift(index) * a.scale },
      cap[tint],
    )
  })
}
type Corner = { x: number; y: number; scale: number }
