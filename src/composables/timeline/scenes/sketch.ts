import { clamp01, css, noise, random, type Rgb } from './kit'

type Ctx = CanvasRenderingContext2D
export type Point = { x: number; y: number }

/**
 * 手绘的笔触：同一条轮廓描两遍、不完全重合，边上有一簇簇短线和小点，底下是纸。
 * 参考 milet 自己画的插画，只取线条的感觉，不照搬图案。
 *
 * seed 相同时每次画出同样的线，重画时不会抖动。
 */

/** 按间距重新取点，带上法线和走过的长度；keepCorners 时保留原来的拐角 */
function walk(points: readonly Point[], step: number, keepCorners: boolean) {
  const path: (Point & { nx: number; ny: number; at: number })[] = []
  let travelled = 0
  let next = 0
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]
    const b = points[index]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (!length) continue
    const nx = -(b.y - a.y) / length
    const ny = (b.x - a.x) / length
    const push = (t: number) =>
      path.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        nx,
        ny,
        at: travelled + length * t,
      })
    if (keepCorners) push(0)
    for (; next < travelled + length; next += step) push((next - travelled) / length)
    if (keepCorners && index === points.length - 1) push(1)
    travelled += length
  }
  return path
}

/** 蘸水笔的一笔：粗细不匀。widthAt 给出每个点的线宽 */
export function ink(
  ctx: Ctx,
  points: readonly Point[],
  color: string,
  widthAt: (index: number) => number,
) {
  const last = points.length - 1
  if (last < 1) return
  const edges = points.map((point, index) => {
    const a = points[Math.max(0, index - 1)]
    const b = points[Math.min(last, index + 1)]
    const reach = widthAt(index) / 2 / (Math.hypot(b.x - a.x, b.y - a.y) || 1)
    return { ...point, dx: -(b.y - a.y) * reach, dy: (b.x - a.x) * reach }
  })
  ctx.fillStyle = color
  ctx.beginPath()
  for (const p of edges) ctx.lineTo(p.x + p.dx, p.y + p.dy)
  for (const p of edges.reverse()) ctx.lineTo(p.x - p.dx, p.y - p.dy)
  ctx.closePath()
  ctx.fill()
}

interface PenOptions {
  color: string
  /** 平均线宽，实际在它的一半到一倍半之间变化 */
  width?: number
  seed?: number
  /** 偏离原来轮廓的最大距离 */
  wobble?: number
  /** 描几遍 */
  passes?: 1 | 2
  /** 随距离变大变小的东西传入当前的倍数，笔触跟着一起缩放，滚动时线不会乱抖 */
  zoom?: number
}

/** 沿着折线画一条手绘的线：第一遍粗细不匀，第二遍细一些、错开一点、断断续续 */
export function pen(ctx: Ctx, points: readonly Point[], options: PenOptions) {
  const { color, width = 2.4, seed = 1, wobble = 2.4, passes = 2, zoom = 1 } = options
  const path = walk(points, 7 * zoom, true).map((p) => ({ ...p, at: p.at / zoom }))
  if (path.length < 2) return
  const total = path[path.length - 1].at
  const drift = (at: number, key: number) =>
    (noise(at / 42, key) - 0.5) * 2 * wobble + (noise(at / 12, key + 2) - 0.5) * wobble * 0.7
  ink(
    ctx,
    path.map((p) => {
      const shift = drift(p.at, seed)
      return { x: p.x + p.nx * shift, y: p.y + p.ny * shift }
    }),
    color,
    (index) => {
      const { at } = path[index]
      // 起笔和收笔细一些
      const taper = Math.min(1, 0.25 + at / 18, 0.25 + (total - at) / 18)
      return width * taper * (0.5 + noise(at / 28, seed + 4))
    },
  )
  if (passes === 1) return
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(0.7, width * 0.42)
  ctx.beginPath()
  let lifted = true
  for (const p of path) {
    if (noise(p.at / 70, seed + 9) < 0.24) {
      lifted = true
      continue
    }
    const shift = drift(p.at, seed + 7) * 1.7
    const x = p.x + p.nx * shift + width * 0.8
    const y = p.y + p.ny * shift - width * 1.2
    if (lifted) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
    lifted = false
  }
  ctx.stroke()
}

/** 轮廓一侧的短线，旁边偶尔有一排小点 */
export function hatch(
  ctx: Ctx,
  points: readonly Point[],
  options: {
    color: string
    seed?: number
    width?: number
    /** 短线的长度；负数画在另一侧 */
    length?: number
    gap?: number
    /** 有短线的部分占多少，0–1 */
    amount?: number
  },
) {
  const { color, seed = 1, width = 1.5, length = 13, gap = 6, amount = 0.52 } = options
  const side = Math.sign(length)
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = width
  const path = walk(points, gap, false)
  ctx.beginPath()
  path.forEach((p, index) => {
    const strength = (noise(p.at / 60, seed) - (1 - amount)) / amount
    if (strength <= 0) return
    const reach = length * (0.4 + 0.9 * clamp01(strength * 1.6)) * (0.7 + 0.6 * random(index))
    const x = p.x + p.nx * side * 2.6
    const y = p.y + p.ny * side * 2.6
    const lean = 0.3 + 0.16 * (random(index + 40) - 0.5)
    ctx.moveTo(x, y)
    ctx.lineTo(x + p.nx * reach - p.ny * reach * lean, y + p.ny * reach + p.nx * reach * lean)
  })
  ctx.stroke()
  // 圆头的极短线段就是一个点
  ctx.lineWidth = width * 1.7
  ctx.beginPath()
  path.forEach((p, index) => {
    if (index % 2 || noise(p.at / 52, seed + 11) < 1 - amount * 0.7) return
    const x = p.x + p.nx * length * 1.1
    const y = p.y + p.ny * length * 1.1
    ctx.moveTo(x, y)
    ctx.lineTo(x + 0.1, y)
  })
  ctx.stroke()
}

/** 灯、月亮、太阳周围的一圈短线，表示在发光 */
export function rays(
  ctx: Ctx,
  center: Point,
  inner: number,
  outer: number,
  options: { color: string; width?: number; count?: number; seed?: number },
) {
  const { color, width = 1.5, count = 13, seed = 1 } = options
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = width
  ctx.beginPath()
  for (let index = 0; index < count; index += 1) {
    const angle = ((index + 0.5 * random(seed + index)) / count) * Math.PI * 2
    const from = inner * (0.94 + 0.16 * random(seed + index + 20))
    const to = inner + (outer - inner) * (0.45 + 0.55 * random(seed + index + 40))
    ctx.moveTo(center.x + Math.cos(angle) * from, center.y + Math.sin(angle) * from)
    ctx.lineTo(center.x + Math.cos(angle + 0.04) * to, center.y + Math.sin(angle + 0.04) * to)
  }
  ctx.stroke()
}

/** 随手画的星星：两三笔交叉的短线 */
export function stars(
  ctx: Ctx,
  area: { width: number; height: number },
  options: { color: string; count?: number; seed?: number },
) {
  const { color, count = 14, seed = 1 } = options
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  for (let index = 0; index < count; index += 1) {
    const x = area.width * random(seed + index * 3)
    const y = area.height * Math.pow(random(seed + index * 5 + 2), 1.2)
    const size = 2.4 + 3.4 * random(seed + index * 7)
    const turn = random(seed + index) * 0.8
    const strokes = 2 + (index % 2)
    for (let stroke = 0; stroke < strokes; stroke += 1) {
      const angle = turn + (stroke / strokes) * Math.PI
      const reach = size * (stroke ? 0.75 : 1)
      ctx.moveTo(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach)
      ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach)
    }
  }
  ctx.stroke()
}

/** 浪尖卷起来的一笔 */
export function curl(ctx: Ctx, x: number, y: number, size: number, flip = 1) {
  ctx.moveTo(x - size * 1.9 * flip, y + size * 0.35)
  for (let step = 0; step <= 12; step += 1) {
    const t = step / 12
    const angle = Math.PI * (1.1 + 1.75 * t)
    const radius = size * (1 - 0.68 * t)
    ctx.lineTo(x + Math.cos(angle) * radius * flip, y + Math.sin(angle) * radius * 0.72)
  }
}

/** 绕着画几圈、圈圈不重合：云、树冠、日月的光晕。lobes 大于 0 时边缘鼓起一个个小包 */
export function loops(
  ctx: Ctx,
  center: Point,
  size: { x: number; y: number },
  options: { color: string; width?: number; seed?: number; turns?: number; lobes?: number },
) {
  const { color, width = 2, seed = 1, turns = 2.2, lobes = 0 } = options
  const steps = Math.ceil(turns * (lobes ? lobes * 7 : 30))
  const start = random(seed) * Math.PI * 2
  const path = Array.from({ length: steps + 1 }, (_, index) => {
    const turn = (index / steps) * turns
    const angle = start + turn * Math.PI * 2
    const bump = lobes ? 0.18 * Math.abs(Math.sin((angle * lobes) / 2 + turn * 0.9)) : 0
    const radius = 0.86 + bump + 0.24 * (noise(turn * 4.3, seed) - 0.5) - 0.06 * Math.floor(turn)
    return {
      x: center.x + Math.cos(angle) * size.x * radius,
      y: center.y + Math.sin(angle) * size.y * radius,
    }
  })
  ink(ctx, path, color, (index) => {
    const taper = Math.min(1, 0.3 + index / 6, 0.3 + (steps - index) / 6)
    return width * taper * (0.5 + noise(index / 9, seed + 6))
  })
}

/** 云的轮廓：上面几个大小不一的鼓包，下面一条略微起伏的底边 */
export function cloudLine(
  ctx: Ctx,
  x: number,
  y: number,
  width: number,
  options: { color: string; seed?: number; width?: number },
) {
  const { seed = 1 } = options
  const bumps = 5 + Math.floor(random(seed) * 3)
  const tall = width * (0.17 + 0.07 * random(seed + 4))
  const peak = 0.35 + 0.3 * random(seed + 6)
  const outline: Point[] = []
  for (let step = 0; step <= 90; step += 1) {
    const t = step / 90
    // 鼓包有大有小，整体中间高、两头低
    const warped = t + 0.035 * Math.sin(t * 9 + seed)
    const dome = Math.pow(Math.sin(Math.pow(t, Math.log(0.5) / Math.log(peak)) * Math.PI), 0.72)
    const bump = Math.abs(Math.sin(warped * bumps * Math.PI))
    outline.push({
      x: x + (t - 0.5) * width * (1 + 0.05 * bump),
      y: y - tall * (0.8 * dome + (0.1 + 0.2 * dome) * bump),
    })
  }
  pen(ctx, outline, { width: 2.4, wobble: 2.2, ...options })
  pen(
    ctx,
    [
      { x: x - width * 0.46, y: y + 3 },
      { x: x - width * 0.12, y: y + 5 },
      { x: x + width * 0.3, y: y + 2 },
    ],
    { wobble: 3, ...options, width: 1.7, seed: seed + 3, passes: 1 },
  )
}

/** 天空和水面上的笔触：一把把平行的细线，颜色与底色略有深浅 */
export function brush(
  ctx: Ctx,
  area: { x: number; y: number; width: number; height: number },
  colors: readonly Rgb[],
  options: { count?: number; alpha?: number; seed?: number } = {},
) {
  const { count = 34, alpha = 0.1, seed = 1 } = options
  ctx.lineCap = 'round'
  for (let index = 0; index < count; index += 1) {
    const key = seed * 100 + index
    const length = area.width * (0.2 + 0.45 * random(key))
    const x = area.x + (area.width + length) * random(key + 200) - length
    const y = area.y + area.height * random(key + 400)
    const bow = (random(key + 600) - 0.5) * 26
    ctx.strokeStyle = css(colors[index % colors.length], alpha * (0.6 + 0.8 * random(key + 800)))
    const bristle = 2.4 + 2.6 * random(key + 900)
    ctx.beginPath()
    for (let hair = 0; hair < 8; hair += 1) {
      const lift = hair * bristle * 1.35 + random(key * 7 + hair) * 3
      const from = x + length * 0.35 * random(key * 3 + hair)
      const to = x + length * (1 - 0.4 * random(key * 5 + hair))
      ctx.moveTo(from, y + lift)
      ctx.quadraticCurveTo((from + to) / 2, y + lift + bow, to, y + lift + bow * 0.2)
    }
    ctx.lineWidth = bristle
    ctx.stroke()
  }
}

const PAPER_SIZE = 224
const paperTiles = new Map<boolean, HTMLCanvasElement>()

/**
 * 纸纹：细颗粒、很浅的起伏和几道折痕。浅色阶段只提亮，深色阶段只压暗，不会影响文字的对比度。
 */
export function paper(ctx: Ctx, width: number, height: number, dark: boolean) {
  let tile = paperTiles.get(dark)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = PAPER_SIZE
    tile.height = PAPER_SIZE
    const tileCtx = tile.getContext('2d')
    if (!tileCtx) return
    const image = tileCtx.createImageData(PAPER_SIZE, PAPER_SIZE)
    const cells = { x: 7, y: 16 }
    const lattice = Array.from({ length: cells.x * cells.y }, (_, index) => random(index + 5))
    const smooth = (t: number) => t * t * (3 - 2 * t)
    // 深色画面稍微压暗就很明显，纸纹要更淡
    const strength = dark ? 230 : 255
    // 固定的线性同余序列，比 random 快，几万个点也不卡
    let state = 20190306
    for (let y = 0; y < PAPER_SIZE; y += 1) {
      const v = (y / PAPER_SIZE) * cells.y
      const row = Math.floor(v)
      const below = (row + 1) % cells.y
      const ty = smooth(v - row)
      for (let x = 0; x < PAPER_SIZE; x += 1) {
        const u = (x / PAPER_SIZE) * cells.x
        const column = Math.floor(u)
        const right = (column + 1) % cells.x
        const tx = smooth(u - column)
        const upper =
          lattice[row * cells.x + column] * (1 - tx) + lattice[row * cells.x + right] * tx
        const lower =
          lattice[below * cells.x + column] * (1 - tx) + lattice[below * cells.x + right] * tx
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        const grain = state / 4294967296
        const at = (y * PAPER_SIZE + x) * 4
        const value = dark ? 0 : 255
        image.data[at] = value
        image.data[at + 1] = value
        image.data[at + 2] = value
        image.data[at + 3] =
          strength * (0.24 * grain * grain + 0.17 * (upper * (1 - ty) + lower * ty))
      }
    }
    tileCtx.putImageData(image, 0, 0)
    paperTiles.set(dark, tile)
  }
  const pattern = ctx.createPattern(tile, 'repeat')
  if (!pattern) return
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, width, height)
  // 揉过又展平的折痕，只留很淡的明暗
  const crease = dark ? ([0, 0, 0] as const) : ([1, 1, 1] as const)
  const reach = Math.max(width, height)
  for (let index = 0; index < 9; index += 1) {
    let x = width * random(index + 710)
    let y = height * random(index + 730)
    let angle = random(index + 750) * Math.PI * 2
    const line = [{ x, y }]
    for (let fold = 0; fold < 4; fold += 1) {
      const length = reach * (0.05 + 0.1 * random(index * 9 + fold))
      angle += (random(index * 5 + fold + 3) - 0.5) * 1.3
      x += Math.cos(angle) * length
      y += Math.sin(angle) * length
      line.push({ x, y })
    }
    ctx.lineJoin = 'round'
    for (const [thickness, alpha] of [
      [34, 0.05],
      [16, 0.06],
      [5, dark ? 0.05 : 0.08],
    ]) {
      ctx.strokeStyle = css(crease, alpha)
      ctx.lineWidth = thickness
      ctx.beginPath()
      line.forEach((p) => ctx.lineTo(p.x + thickness / 2, p.y))
      ctx.stroke()
    }
  }
}
