/** 换字选区的几何计算。坐标系 x 向右、y 向下，角度顺时针为正，单位为弧度 */

export interface Point {
  x: number
  y: number
}
/** 左上、右上、右下、左下 */
export type Quad = [Point, Point, Point, Point]

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** 选区上可以拖的地方：四个角、四条边（从上边开始顺时针）、里面、外面 */
export type QuadPart = 'move' | 'draw' | { corner: number } | { edge: number }

export const rectQuad = ({ x, y, width, height }: Rect): Quad => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
]

export function boundsOf(points: Point[]): Rect {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** 在占比和像素之间换算 */
export const scalePoints = <T extends Point[]>(points: T, x: number, y: number) =>
  points.map((point) => ({ x: point.x * x, y: point.y * y })) as T

/** 正数为顺时针 */
const cross = (o: Point, a: Point, b: Point) =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

export function polygonArea(points: Point[]) {
  const sum = points.reduce((total, point, index) => {
    const next = points[(index + 1) % points.length]
    return total + point.x * next.y - next.x * point.y
  }, 0)
  return Math.abs(sum) / 2
}

export function insidePolygon(points: Point[], { x, y }: Point) {
  let inside = false
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length]
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside
  })
  return inside
}

/** 把多边形画成像素遮罩，以像素中心为准 */
export function fillPolygon(points: Point[], width: number, height: number) {
  const mask = new Uint8Array(width * height)
  for (let y = 0; y < height; y += 1) {
    const middle = y + 0.5
    const hits: number[] = []
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length]
      if (a.y > middle !== b.y > middle) {
        hits.push(a.x + ((middle - a.y) / (b.y - a.y)) * (b.x - a.x))
      }
    })
    hits.sort((a, b) => a - b)
    for (let pair = 0; pair + 1 < hits.length; pair += 2) {
      const from = Math.max(0, Math.ceil(hits[pair] - 0.5))
      const to = Math.min(width, Math.ceil(hits[pair + 1] - 0.5))
      if (to > from) mask.fill(1, y * width + from, y * width + to)
    }
  }
  return mask
}

/** 凸包，顺时针 */
export function hullOf(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (list: Point[]) => {
    const chain: Point[] = []
    for (const point of list) {
      while (
        chain.length > 1 &&
        cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 0
      ) {
        chain.pop()
      }
      chain.push(point)
    }
    return chain.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

/** 遮罩的凸包；每行只需要看最左和最右的像素 */
export function maskHull(mask: Uint8Array, width: number, height: number) {
  const points: Point[] = []
  for (let y = 0; y < height; y += 1) {
    const row = mask.subarray(y * width, (y + 1) * width)
    const left = row.indexOf(1)
    if (left < 0) continue
    const right = row.lastIndexOf(1) + 1
    points.push({ x: left, y }, { x: right, y }, { x: right, y: y + 1 }, { x: left, y: y + 1 })
  }
  return hullOf(points)
}

const turn = ({ x, y }: Point, angle: number): Point => ({
  x: x * Math.cos(angle) - y * Math.sin(angle),
  y: x * Math.sin(angle) + y * Math.cos(angle),
})

/** 按给定的倾斜角度框住所有点的长方形 */
export function tiltedRect(points: Point[], angle: number): Quad {
  const box = boundsOf(points.map((point) => turn(point, -angle)))
  return rectQuad(box).map((point) => turn(point, angle)) as Quad
}

/** 面积最小的长方形；返回的角度在 ±45 度之间 */
export function tightRect(hull: Point[]) {
  let best = { angle: 0, quad: tiltedRect(hull, 0) }
  let least = polygonArea(best.quad)
  hull.forEach((from, index) => {
    const to = hull[(index + 1) % hull.length]
    const quarter = Math.PI / 2
    const along = Math.atan2(to.y - from.y, to.x - from.x)
    const angle = along - Math.round(along / quarter) * quarter
    const quad = tiltedRect(hull, angle)
    const size = polygonArea(quad)
    if (size < least) [best, least] = [{ angle, quad }, size]
  })
  return { ...best, area: least }
}

/** 两条直线 a–b、c–d 的交点 */
function meet(a: Point, b: Point, c: Point, d: Point): Point | null {
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y]
  const base = ux * vy - uy * vx
  if (Math.abs(base) < 1e-9) return null
  const at = ((c.x - a.x) * vy - (c.y - a.y) * vx) / base
  return { x: a.x + ux * at, y: a.y + uy * at }
}

/** 从左上角开始排好；上边是方向最接近水平向右的那条 */
function orderQuad(points: Point[]): Quad {
  const slant = (index: number) => {
    const [from, to] = [points[index], points[(index + 1) % 4]]
    return Math.abs(Math.atan2(to.y - from.y, to.x - from.x))
  }
  const first = [0, 1, 2, 3].reduce((best, index) => (slant(index) < slant(best) ? index : best), 0)
  return [0, 1, 2, 3].map((step) => points[(first + step) % 4]) as Quad
}

/**
 * 紧贴着凸包的四边形：每次去掉一条边，让两侧的边延长相交，选多出面积最小的那条。
 * 圆角和被截掉的小角会还原成完整的角，近大远小的牌子也能贴合
 */
export function wrapQuad(hull: Point[]): Quad | null {
  const points = [...hull]
  while (points.length > 4) {
    let best: { index: number; corner: Point; extra: number } | null = null
    const at = (index: number) => points[(index + points.length) % points.length]
    for (let index = 0; index < points.length; index += 1) {
      const [before, from, to, after] = [at(index - 1), at(index), at(index + 1), at(index + 2)]
      const corner = meet(before, from, after, to)
      // 两侧的边要在外面相交
      if (!corner || cross(from, to, corner) >= 0) continue
      const extra = polygonArea([from, corner, to])
      if (!best || extra < best.extra) best = { index, corner, extra }
    }
    if (!best) return null
    const next = (best.index + 1) % points.length
    points[best.index] = best.corner
    points.splice(next, 1)
  }
  return points.length === 4 ? orderQuad(points) : null
}

/** 上下两条边的平均方向；很小的倾斜当成水平 */
export function tiltOf([a, b, c, d]: Quad) {
  const angle = Math.atan2(b.y - a.y + c.y - d.y, b.x - a.x + c.x - d.x)
  return Math.abs(angle) < 0.012 ? 0 : angle
}

/** 是不是横平竖直的长方形 */
export const isUpright = ([a, b, c, d]: Quad) =>
  Math.max(Math.abs(a.y - b.y), Math.abs(b.x - c.x), Math.abs(c.y - d.y), Math.abs(d.x - a.x)) <
  1e-6

/** 沿着像素的边缘顺时针走一圈 */
export function traceOutline(mask: Uint8Array, width: number, height: number): Point[] {
  const start = mask.indexOf(1)
  if (start < 0) return []
  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1
  const [startX, startY] = [start % width, Math.floor(start / width)]
  const points: Point[] = []
  let [x, y, dx, dy] = [startX, startY, 1, 0]
  do {
    points.push({ x, y })
    x += dx
    y += dy
    // 前方右手边是里面，左手边是外面
    if (!filled(x + (dx - dy - 1) / 2, y + (dy + dx - 1) / 2)) [dx, dy] = [-dy, dx]
    else if (filled(x + (dx + dy - 1) / 2, y + (dy - dx - 1) / 2)) [dx, dy] = [dy, -dx]
  } while (x !== startX || y !== startY)
  return points
}

/** 去掉多余的点，和原来的线最多差 slack */
export function simplify(points: Point[], slack: number): Point[] {
  if (points.length < 4) return points
  const keep = new Uint8Array(points.length + 1)
  const closed = [...points, points[0]]
  const far = (from: number, to: number) => {
    const [a, b] = [closed[from], closed[to]]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    let [best, most] = [-1, -1]
    for (let index = from + 1; index < to; index += 1) {
      const point = closed[index]
      const off = length
        ? Math.abs(cross(a, b, point)) / length
        : Math.hypot(point.x - a.x, point.y - a.y)
      if (off > most) [best, most] = [index, off]
    }
    return { best, most }
  }
  const half = far(0, closed.length - 1).best
  const stack = [
    [0, half],
    [half, closed.length - 1],
  ]
  keep[0] = keep[half] = 1
  while (stack.length) {
    const [from, to] = stack.pop()!
    const { best, most } = far(from, to)
    if (most <= slack) continue
    keep[best] = 1
    stack.push([from, best], [best, to])
  }
  return points.filter((_, index) => keep[index])
}

/* ---------- 手动调整；坐标和距离都用屏幕像素 ---------- */

function toSegment(point: Point, a: Point, b: Point) {
  const [ux, uy] = [b.x - a.x, b.y - a.y]
  const length = ux * ux + uy * uy
  const at = length ? ((point.x - a.x) * ux + (point.y - a.y) * uy) / length : 0
  const near = Math.min(1, Math.max(0, at))
  return Math.hypot(point.x - a.x - ux * near, point.y - a.y - uy * near)
}

/** 按下的位置对应哪里；选区很小时把感应范围向内缩窄，保证还能移动 */
export function partAt(quad: Quad, point: Point, reach: number): QuadPart {
  const inside = insidePolygon(quad, point)
  const sides = quad.map((from, index) => {
    const to = quad[(index + 1) % 4]
    return Math.hypot(to.x - from.x, to.y - from.y)
  })
  const range = inside ? Math.min(reach, Math.min(...sides) / 4) : reach
  const nearest = (gaps: number[], limit: number) => {
    const least = Math.min(...gaps)
    return least <= limit ? gaps.indexOf(least) : -1
  }
  const corner = nearest(
    quad.map(({ x, y }) => Math.hypot(point.x - x, point.y - y)),
    range * 1.4,
  )
  if (corner >= 0) return { corner }
  const edge = nearest(
    quad.map((from, index) => toSegment(point, from, quad[(index + 1) % 4])),
    range,
  )
  if (edge >= 0) return { edge }
  return inside ? 'move' : 'draw'
}

const shift = (point: Point, dx: number, dy: number) => ({ x: point.x + dx, y: point.y + dy })

/** 每个角都向外凸，而且不会窄到看不见 */
function isSound(quad: Quad, least: number) {
  const at = (index: number) => quad[index % 4]
  return quad.every((point, index) => {
    const next = at(index + 1)
    return (
      cross(point, next, at(index + 2)) > 0 &&
      Math.hypot(next.x - point.x, next.y - point.y) >= least
    )
  })
}

/** 拖动一个角、一条边或整个选区；拖过头时返回 null，由调用方保持原样 */
export function pullQuad(
  quad: Quad,
  part: Exclude<QuadPart, 'draw'>,
  dx: number,
  dy: number,
  least: number,
): Quad | null {
  if (part === 'move') return quad.map((point) => shift(point, dx, dy)) as Quad
  const next = [...quad] as Quad
  if ('corner' in part) next[part.corner] = shift(quad[part.corner], dx, dy)
  else {
    // 边只沿着垂直的方向移动，长方形拖完还是长方形
    const other = (part.edge + 1) % 4
    const [a, b] = [quad[part.edge], quad[other]]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const [nx, ny] = [(b.y - a.y) / length, (a.x - b.x) / length]
    const along = dx * nx + dy * ny
    next[part.edge] = shift(a, nx * along, ny * along)
    next[other] = shift(b, nx * along, ny * along)
  }
  return isSound(next, least) ? next : null
}
