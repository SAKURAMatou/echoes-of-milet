import { css, mix, noise, random, type Rgb, type Tones } from './kit'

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

/** 手画的线不会笔直。按路上的位置算，滚动时跟着路走；同一条边每次偏得一样，相邻的带子之间没有缝 */
const waver = (world: number, side: number) =>
  (noise(world * 1.7, Math.round(side * 50)) - 0.5) * 0.018 +
  (noise(world * 5.3, Math.round(side * 50) + 3) - 0.5) * 0.008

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
    const point = view.project(depth, left + waver(depth - view.offset, left))
    ctx.lineTo(point.x, point.y)
  }
  for (let index = DEPTHS.length - 1; index >= 0; index -= 1) {
    const depth = DEPTHS[index]
    const point = view.project(depth, right + waver(depth - view.offset, right))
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
  view.along(step, NEAR - length, far, (depth, index) => {
    const near = Math.max(NEAR * 0.9, depth)
    // 每一段的长短和倾斜都略有不同
    const end = depth + length * (0.9 + 0.2 * random(index + 17))
    if (end <= near) return
    const skew = (key: number) => (random(index * 5 + key) - 0.5) * width * 0.9
    const a = view.project(near, side - width + skew(0))
    const b = view.project(near, side + width + skew(1))
    const c = view.project(end, side + width + skew(2))
    const d = view.project(end, side - width + skew(3))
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

/**
 * 沿着路勾一条手绘的边线，外侧带短线和小点。rise 不为 0 时勾的是立起来的东西的顶边。
 * 近处的线粗，远处的线细。
 */
export function trail(
  ctx: Ctx,
  road: Road,
  view: RoadView,
  side: number,
  options: {
    color: string
    rise?: (world: number) => number
    lean?: (world: number) => number
    /** 线宽，按画面底边处算 */
    width?: number
    /** 短线朝哪边、多长，以半个路宽计；0 是不画 */
    ticks?: number
    far?: number
  },
) {
  const { color, rise, lean, width = 2, ticks = 0, far = 20 } = options
  const place = (depth: number, shift = 0) => {
    const world = depth - view.offset
    const point = view.project(depth, side + (lean ? lean(world) : 0) + shift)
    return {
      x: point.x,
      y: point.y - (rise ? rise(world) * road.ground * point.scale : 0),
      scale: point.scale,
    }
  }
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [from, to, thickness] of [
    [NEAR * 0.8, 1.6, 1],
    [1.4, 3, 0.8],
    [2.7, 7, 0.55],
    [6, far, 0.35],
  ]) {
    for (const pass of [0, 1]) {
      ctx.lineWidth = Math.max(0.6, width * thickness * (pass ? 0.6 : 1))
      ctx.beginPath()
      for (const depth of DEPTHS) {
        if (depth < from || depth > to) continue
        const world = depth - view.offset
        const point = place(depth, waver(world, side + pass * 3) * (pass ? 2.2 : 1))
        ctx.lineTo(point.x, point.y)
      }
      ctx.stroke()
    }
  }
  if (!ticks) return
  ctx.lineWidth = Math.max(0.7, width * 0.55)
  ctx.beginPath()
  view.along(0.055, NEAR * 0.8, 3.4, (depth, index) => {
    const strength = noise(index * 0.09, 31 + Math.round(side * 10)) - 0.52
    if (strength <= 0) return
    const a = place(depth, ticks * 0.25)
    if (index % 7 === 0) {
      // 圆头的极短线段就是一个点
      const dot = place(depth, ticks * 1.7)
      ctx.moveTo(dot.x, dot.y)
      ctx.lineTo(dot.x + 0.1, dot.y)
    }
    const b = place(depth + 0.02, ticks * (0.6 + 1.6 * strength + 0.3 * random(index)))
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
  })
  ctx.stroke()
}

/** 路面上顺着路的几笔排线，像用彩铅涂出来的 */
export function scuff(ctx: Ctx, view: RoadView, color: string) {
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  for (const [near, far, thickness] of [
    [NEAR * 0.8, 2.2, 2],
    [2.2, 6, 1],
  ]) {
    ctx.lineWidth = thickness
    ctx.beginPath()
    view.along(0.07, near, far, (depth, index) => {
      if (noise(index * 0.13, 71) < 0.45) return
      const side = (random(index + 610) - 0.5) * 1.8
      const a = view.project(depth, side)
      const b = view.project(depth + 0.12 + 0.3 * random(index + 640), side + 0.01)
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
    })
    ctx.stroke()
  }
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
    /** 从近到远的笔色，用来勾崖顶和岩面的棱 */
    pens?: string[]
    haze: number
    step?: number
    far?: number
  },
) {
  const { side, rise, lean, faces, cap, pens, haze, step = 0.5, far = 26 } = options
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
    if (pens && depth < 14) facetLines(ctx, corner, depth, step, index, levels, pens, haze)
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
    if (!pens || depth > 14) return
    // 崖顶的草，描两遍
    ctx.strokeStyle = pens[hazeIndex(depth, haze, pens.length)]
    ctx.lineCap = 'round'
    for (const pass of [0, 1]) {
      ctx.lineWidth = Math.max(0.6, (pass ? 1 : 1.7) * Math.min(1.3, a.scale + 0.3))
      ctx.beginPath()
      ctx.moveTo(a.x, a.y - (lift(index) - pass * road.ground * 0.012) * a.scale)
      ctx.lineTo(b.x, b.y - (lift(index + 1) + pass * road.ground * 0.01) * b.scale)
      ctx.stroke()
    }
  })
}
type Corner = { x: number; y: number; scale: number }

/** 岩面的棱只勾一部分，旁边带几笔顺着岩面的排线 */
function facetLines(
  ctx: Ctx,
  corner: (depth: number, index: number, level: number) => Corner,
  depth: number,
  step: number,
  index: number,
  levels: number[],
  pens: string[],
  haze: number,
) {
  const between = (a: Corner, b: Corner, t: number) => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  })
  ctx.strokeStyle = pens[hazeIndex(depth, haze * 0.8, pens.length)]
  ctx.lineCap = 'round'
  for (let band = 0; band < levels.length - 1; band += 1) {
    const key = index * 11 + band * 5
    const low = corner(depth, index, levels[band])
    const high = corner(depth, index, levels[band + 1])
    const next = corner(depth + step, index + 1, levels[band + 1])
    ctx.lineWidth = Math.max(0.5, 1.15 * Math.min(1, low.scale + 0.2))
    ctx.beginPath()
    if (random(key) > 0.35) {
      const from = between(low, high, 0.3 * random(key + 1))
      const to = between(low, high, 1.03)
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
    }
    if (random(key + 2) > 0.5) {
      const from = between(high, next, -0.03)
      const to = between(high, next, 0.5 + 0.5 * random(key + 3))
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
    }
    if (random(key + 4) > 0.45) {
      const count = 5 + Math.floor(random(key + 6) * 5)
      const start = 0.3 * random(key + 7)
      for (let stroke = 0; stroke < count; stroke += 1) {
        const t = start + (stroke + 0.5 * random(key + stroke + 20)) * 0.055
        const from = between(high, next, t)
        const fall = (0.05 + 0.13 * random(key + stroke)) * (1 - (stroke / count) * 0.6)
        ctx.moveTo(from.x, from.y + 2)
        ctx.lineTo(from.x + (low.x - high.x) * fall, from.y + (low.y - high.y) * fall)
      }
    }
    ctx.stroke()
  }
}
