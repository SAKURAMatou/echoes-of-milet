import { css, mix, noise, random, type Rgb, type Tones } from './kit'
import { ink, type Point } from './sketch'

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
 * 道路的透视。depth 是到镜头的距离，画面底边为 1；travel 是向前走了多少像素，
 * 按画面底边的路面算；远处的东西迎面过来，越近越快。滚动怎样换成 travel 见 roadMotion.ts。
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

  function at(travel: number) {
    // 路上固定的东西离镜头多远 = 它在路上的位置 + offset，向前走时越来越小
    const offset = -travel / ground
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
    // 近处的取样点固定在路上，手绘的抖动才会跟着路走，不会在原地闪
    const depths: number[] = []
    for (const [step, from, to] of [
      [0.07, 0.66, 2],
      [0.16, 2, 5],
    ]) {
      for (let index = Math.ceil((from - offset) / step); index * step + offset < to; index += 1) {
        depths.push(index * step + offset)
      }
    }
    depths.push(...DISTANT)
    return {
      offset,
      project,
      /** 沿路画线和带子时的取样位置，从近到远 */
      depths,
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

const DISTANT = DEPTHS.filter((depth) => depth >= 5)

/** 手画的线不会笔直。按路上的位置算，滚动时跟着路走；同一个 key 每次偏得一样，相邻的带子之间没有缝 */
const waver = (world: number, key: number) =>
  (noise(world * 1.7, key) - 0.5) * 0.042 + (noise(world * 4.6, key + 3) - 0.5) * 0.018
/** 路面的边按各自的位置取 key；画在路面上的细线按大致位置取，并排的两条线一起弯，不会碰到 */
const edgeKey = (side: number) => Math.round(side * 50)
const lineKey = (side: number) => Math.round(side * 6) + 200

/** 沿着道路的一条带子：路面、边线、路肩 */
export function strip(
  ctx: Ctx,
  view: RoadView,
  left: number,
  right: number,
  fill: string | CanvasGradient,
) {
  const width = right - left
  const thin = width < 0.12
  const edge = (depth: number, side: number, salt: number) => {
    const world = depth - view.offset
    if (!thin) return view.project(depth, side + waver(world, edgeKey(side)))
    // 细线像刷上去的漆，粗细不匀
    const rough = (noise(world * 6, lineKey(side) + salt) - 0.5) * width * 0.75
    return view.project(depth, side + waver(world, lineKey((left + right) / 2)) * 0.8 + rough)
  }
  ctx.beginPath()
  for (const depth of view.depths) {
    const point = edge(depth, left, 11)
    ctx.lineTo(point.x, point.y)
  }
  for (let index = view.depths.length - 1; index >= 0; index -= 1) {
    const point = edge(view.depths[index], right, 23)
    ctx.lineTo(point.x, point.y)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

/** 护栏的横梁：沿着路边、离地 low 到 high 之间的一条带子 */
export function rail(
  ctx: Ctx,
  road: Road,
  view: RoadView,
  side: number,
  low: number,
  high: number,
  fill: string,
) {
  const points = view.depths.map((depth) =>
    view.project(depth, side + waver(depth - view.offset, edgeKey(side))),
  )
  ctx.beginPath()
  points.forEach((p) => ctx.lineTo(p.x, p.y - road.ground * high * p.scale))
  points.reverse().forEach((p) => ctx.lineTo(p.x, p.y - road.ground * low * p.scale))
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
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  const slips: [Point, Point, number][] = []
  ctx.beginPath()
  view.along(step, NEAR - length, far, (depth, index) => {
    const near = Math.max(NEAR * 0.9, depth)
    // 每一段的长短、粗细和倾斜都略有不同
    const end = depth + length * (0.84 + 0.32 * random(index + 17))
    if (end <= near) return
    const lane = side + waver(depth - view.offset, lineKey(side)) * 0.8
    const skew = (key: number) => (random(index * 7 + key) - 0.5) * width * 1.5
    const at = (depthAt: number, lateral: number) => view.project(depthAt, lane + lateral)
    const middle = (near + end) / 2
    const corners = [
      at(near, -width + skew(0)),
      at(near, width + skew(1)),
      at(middle, width + skew(2)),
      at(end, width + skew(3)),
      at(end, -width + skew(4)),
      at(middle, -width + skew(5)),
    ]
    corners.forEach((p, corner) => (corner ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.closePath()
    // 旁边再带一笔细线，像描第二遍时偏了
    if (depth < 5 && random(index + 90) > 0.3) {
      const away = width * (random(index + 91) > 0.5 ? 2.1 : -2.1)
      slips.push([
        at(Math.max(near, depth - 0.02), away),
        at(end + 0.04, away * 0.7),
        Math.max(0.7, 2 / Math.max(0.9, depth)),
      ])
    }
  })
  ctx.fill()
  for (const [from, to, thickness] of slips) {
    ctx.lineWidth = thickness
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  }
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
    /** 平均线宽，按画面底边处算 */
    width?: number
    /** 短线朝哪边、多长，以半个路宽计；0 是不画 */
    ticks?: number
    far?: number
  },
) {
  const { color, rise, lean, width = 3.4, ticks = 0, far = 20 } = options
  const key = edgeKey(side)
  const place = (depth: number, shift = 0) => {
    const world = depth - view.offset
    const point = view.project(depth, side + (lean ? lean(world) : 0) + shift)
    return {
      x: point.x,
      y: point.y - (rise ? rise(world) * road.ground * point.scale : 0),
      scale: point.scale,
    }
  }
  const depths = view.depths.filter((depth) => depth <= far)
  const main = depths.map((depth) => place(depth, waver(depth - view.offset, key)))
  ink(ctx, main, color, (index) => {
    const pressure = 0.5 + noise((depths[index] - view.offset) * 2.6, key + 5)
    return Math.max(0.7, width * Math.pow(Math.min(1.2, main[index].scale), 0.8) * pressure)
  })
  // 第二遍细一些，错开一点，有几处断开
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [from, to, thickness] of [
    [0, 2.2, 0.42],
    [2.1, 9, 0.24],
  ]) {
    ctx.lineWidth = Math.max(0.6, width * thickness)
    ctx.beginPath()
    let lifted = true
    for (const depth of depths) {
      if (depth < from || depth > to) continue
      const world = depth - view.offset
      if (noise(world * 0.9, key + 8) < 0.26) {
        lifted = true
        continue
      }
      const point = place(depth, waver(world, key + 40) * 1.5 + Math.sign(ticks || side) * 0.014)
      if (lifted) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
      lifted = false
    }
    ctx.stroke()
  }
  if (!ticks) return
  ctx.lineWidth = Math.max(0.8, width * 0.5)
  ctx.beginPath()
  view.along(0.065, NEAR * 0.8, 3.2, (depth, index) => {
    // 远处挤在一起会糊成一片，隔一根画一根
    if (depth > 1.9 && index % 2) return
    const strength = noise(index * 0.08, 31 + Math.round(side * 10)) - 0.4
    if (strength <= 0) return
    const a = place(depth, ticks * 0.25)
    if (index % 6 === 0) {
      // 圆头的极短线段就是一个点
      const dot = place(depth, ticks * 2.6)
      ctx.moveTo(dot.x, dot.y)
      ctx.lineTo(dot.x + 0.1, dot.y)
    }
    const b = place(depth + 0.03, ticks * (0.8 + 2.2 * strength + 0.5 * random(index)))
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
    [NEAR * 0.8, 1.7, 2.6],
    [1.7, 3.4, 1.7],
    [3.4, 7, 1],
  ]) {
    ctx.lineWidth = thickness
    ctx.beginPath()
    view.along(0.05, near, far, (depth, index) => {
      if (noise(index * 0.1, 71) < 0.4) return
      const side = (random(index + 610) - 0.5) * 1.8
      const a = view.project(depth, side)
      const b = view.project(depth + 0.1 + 0.3 * random(index + 640), side + 0.03)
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
    if (pens && depth < 8) facetLines(ctx, corner, depth, step, index, levels, pens, haze)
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
    if (!pens || depth > 12) return
    // 崖顶的草，描两遍
    ctx.strokeStyle = pens[hazeIndex(depth, haze, pens.length)]
    ctx.lineCap = 'round'
    for (const pass of [0, 1]) {
      ctx.lineWidth = Math.max(0.6, (pass ? 1.4 : 2.9) * Math.min(1.2, a.scale + 0.25))
      ctx.beginPath()
      ctx.moveTo(a.x, a.y - (lift(index) - pass * road.ground * 0.02) * a.scale)
      ctx.lineTo(b.x, b.y - (lift(index + 1) + pass * road.ground * 0.018) * b.scale)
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
  ctx.lineWidth = Math.max(0.6, 2.1 * Math.min(1.1, 1 / depth + 0.15))
  ctx.beginPath()
  for (let band = 0; band < levels.length - 1; band += 1) {
    const key = index * 11 + band * 5
    const low = corner(depth, index, levels[band])
    const high = corner(depth, index, levels[band + 1])
    const next = corner(depth + step, index + 1, levels[band + 1])
    if (random(key) > 0.2) {
      const from = between(low, high, 0.3 * random(key + 1))
      const to = between(low, high, 1.03)
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
    }
    if (random(key + 2) > 0.3) {
      const from = between(high, next, -0.03)
      const to = between(high, next, 0.5 + 0.5 * random(key + 3))
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
    }
    if (random(key + 4) > 0.3) {
      const count = 7 + Math.floor(random(key + 6) * 7)
      const start = 0.3 * random(key + 7)
      for (let stroke = 0; stroke < count; stroke += 1) {
        const t = start + (stroke + 0.5 * random(key + stroke + 20)) * 0.055
        const from = between(high, next, t)
        const fall = (0.1 + 0.18 * random(key + stroke)) * (1 - (stroke / count) * 0.6)
        ctx.moveTo(from.x, from.y + 2)
        ctx.lineTo(from.x + (low.x - high.x) * fall, from.y + (low.y - high.y) * fall)
      }
    }
  }
  ctx.stroke()
}
