import type {
  WallpaperCurve,
  WallpaperLayout,
  WallpaperRect,
  WallpaperSettings,
  WallpaperSplit,
} from './types'

/**
 * 版式是一棵分割树：每条分割线把所在区域切成两半，切出来的区域可以继续切。
 * 子分割线总是截到父分割线为止，所以父线倾斜或弯曲后，相接处不会露缝。
 * 本文件里的比例坐标都以去掉外边距后的画面为 0–1。
 */

/** 区域边界：side 为 1 表示区域在线的右侧或下方，-1 表示左侧或上方 */
interface Bound {
  line: DividerLine
  side: 1 | -1
}

export interface DividerLine {
  id: string
  split: WallpaperSplit
  /** 倾斜和弧度以这一段为基准，超出的部分顺势延长 */
  start: number
  end: number
  bounds: Bound[]
}

interface Region {
  photo: number
  bounds: Bound[]
}

const MIN_CELL = 0.12
const MIN_BLANK = 0.03
const MAX_BEND = 0.35
const SNAP = 0.012
const SAMPLES = 48

/* ---------- 分割线 ---------- */

export function createSplit(
  axis: WallpaperSplit['axis'],
  position: number,
  before: WallpaperLayout,
  after: WallpaperLayout,
  shape: Partial<Pick<WallpaperSplit, 'slant' | 'curve' | 'bend' | 'waves'>> = {},
): WallpaperSplit {
  return { axis, position, slant: 0, curve: 'line', bend: 0, waves: 2, before, after, ...shape }
}

function walk(layout: WallpaperLayout) {
  const lines: DividerLine[] = []
  const regions: Region[] = []
  const visit = (node: WallpaperLayout, id: string, bounds: Bound[]) => {
    if (node === null) return
    if (typeof node === 'number') {
      regions.push({ photo: node, bounds })
      return
    }
    const crossing = bounds.filter(({ line }) => line.split.axis !== node.axis)
    const edges = (side: 1 | -1) =>
      crossing.filter((bound) => bound.side === side).map(({ line }) => line.split.position)
    const line: DividerLine = {
      id,
      split: node,
      start: Math.max(0, ...edges(1)),
      end: Math.min(1, ...edges(-1)),
      bounds,
    }
    lines.push(line)
    visit(node.before, `${id}0`, [...bounds, { line, side: -1 }])
    visit(node.after, `${id}1`, [...bounds, { line, side: 1 }])
  }
  visit(layout, 'line', [])
  return { lines, regions }
}

export const findDividers = (layout: WallpaperLayout) => walk(layout).lines

/** 线段两端对应 -1 和 1 */
const along = (line: DividerLine, cross: number) =>
  ((cross - line.start) / (line.end - line.start)) * 2 - 1

function bendAt({ split }: DividerLine, u: number) {
  if (split.curve === 'wave') return Math.sin((u + 1) * Math.PI * split.waves)
  if (split.curve === 'arc') return Math.abs(u) <= 1 ? 1 - u * u : 2 - 2 * Math.abs(u)
  return 0
}

/** 分割线在另一方向坐标为 cross 处的位置 */
export function dividerAt(line: DividerLine, cross: number) {
  const u = along(line, cross)
  return line.split.position + line.split.slant * u + line.split.bend * bendAt(line, u)
}

/** 分割线实际可见的一段：两端截到相接的分割线或画面边缘 */
export function dividerSpan(line: DividerLine): [number, number] | null {
  const crossing = line.bounds.filter((bound) => bound.line.split.axis !== line.split.axis)
  const inside = (cross: number) => {
    const position = dividerAt(line, cross)
    return crossing.every((bound) => bound.side * (cross - dividerAt(bound.line, position)) >= 0)
  }
  let first = -1
  let last = -1
  for (let i = 0; i <= SAMPLES * 2; i += 1) {
    if (!inside(i / (SAMPLES * 2))) continue
    // 离开后又回到区域里，说明和相接的线多次相交，会留下缝隙
    if (first >= 0 && last !== i - 1) return null
    if (first < 0) first = i
    last = i
  }
  if (first < 0) return null
  const refine = (inner: number, step: number) => {
    let ok = inner / (SAMPLES * 2)
    let bad = (inner + step) / (SAMPLES * 2)
    if (bad < 0 || bad > 1) return ok
    for (let i = 0; i < 14; i += 1) {
      const middle = (ok + bad) / 2
      if (inside(middle)) ok = middle
      else bad = middle
    }
    return ok
  }
  return [refine(first, -1), refine(last, 1)]
}

/** 每条线到同方向的边界都留出最小宽度，格子就不会消失或互相穿过 */
export function isValidLayout(layout: WallpaperLayout) {
  return findDividers(layout).every((line) => {
    const { split } = line
    const span = dividerSpan(line)
    if (!span || span[1] - span[0] < MIN_CELL - 0.001) return false
    const minBefore = split.before === null ? MIN_BLANK : MIN_CELL
    const minAfter = split.after === null ? MIN_BLANK : MIN_CELL
    const parallel = line.bounds.filter((bound) => bound.line.split.axis === split.axis)
    for (let i = 0; i <= SAMPLES; i += 1) {
      const cross = span[0] + ((span[1] - span[0]) * i) / SAMPLES
      const position = dividerAt(line, cross)
      let low = 0
      let high = 1
      for (const bound of parallel) {
        const edge = dividerAt(bound.line, cross)
        if (bound.side === 1) low = Math.max(low, edge)
        else high = Math.min(high, edge)
      }
      if (position - low < minBefore - 1e-6 || high - position < minAfter - 1e-6) return false
    }
    return true
  })
}

type SplitShape = Pick<WallpaperSplit, 'position' | 'slant' | 'curve' | 'bend' | 'waves'>

function replaceSplit(
  layout: WallpaperLayout,
  id: string,
  shape: SplitShape,
  current = 'line',
): WallpaperLayout {
  if (layout === null || typeof layout === 'number') return layout
  if (current === id) return { ...layout, ...shape }
  if (!id.startsWith(current)) return layout
  return {
    ...layout,
    before: replaceSplit(layout.before, id, shape, `${current}0`),
    after: replaceSplit(layout.after, id, shape, `${current}1`),
  }
}

/** 修改一条分割线；目标会把格子挤没时，停在能到达的最远处 */
export function updateDivider(
  layout: WallpaperLayout,
  id: string,
  patch: Partial<SplitShape>,
): WallpaperLayout {
  const split = findDividers(layout).find((line) => line.id === id)?.split
  if (!split) return layout
  const target = { ...split, ...patch }
  target.bend = Math.min(MAX_BEND, Math.max(-MAX_BEND, target.bend))
  const reshaped = target.curve !== split.curve || target.waves !== split.waves
  const from = { ...split, bend: reshaped ? 0 : split.bend }
  const at = (ratio: number) =>
    replaceSplit(layout, id, {
      position: from.position + (target.position - from.position) * ratio,
      slant: from.slant + (target.slant - from.slant) * ratio,
      bend: from.bend + (target.bend - from.bend) * ratio,
      curve: target.curve,
      waves: target.waves,
    })
  const full = at(1)
  if (isValidLayout(full)) return full
  let low = 0
  let high = 1
  let best = at(0)
  if (!isValidLayout(best)) return layout
  for (let i = 0; i < 12; i += 1) {
    const middle = (low + high) / 2
    const candidate = at(middle)
    if (isValidLayout(candidate)) {
      low = middle
      best = candidate
    } else high = middle
  }
  return best
}

/** 倾斜或弧度可以调到的范围，给滑块用 */
export function dividerLimits(layout: WallpaperLayout, id: string, key: 'slant' | 'bend') {
  const reach = (value: number) =>
    findDividers(updateDivider(layout, id, { [key]: value })).find((line) => line.id === id)?.split[
      key
    ] ?? 0
  return [reach(-0.45), reach(0.45)] as const
}

export function setCurve(layout: WallpaperLayout, id: string, curve: WallpaperCurve) {
  const bend = { line: 0, arc: 0.08, wave: 0.025 }[curve]
  return updateDivider(layout, id, { curve, bend })
}

export type DividerPart = 'middle' | 'start' | 'end' | 'bend'

/** 拖动手柄：cross 是手柄在线上的位置，target 是它要移动到的位置 */
export function dragDivider(
  layout: WallpaperLayout,
  line: DividerLine,
  part: DividerPart,
  cross: number,
  target: number,
): WallpaperLayout {
  const { split } = line
  const delta = target - dividerAt(line, cross)
  if (part === 'middle') return updateDivider(layout, line.id, { position: split.position + delta })
  const u = along(line, cross)
  if (part === 'bend') {
    const bend = split.bend + delta / bendAt(line, u)
    return updateDivider(layout, line.id, { bend: Math.abs(bend) < SNAP ? 0 : bend })
  }
  // 另一端固定不动，只移动这一端
  const span = dividerSpan(line)
  if (!span) return layout
  const fixed = along(line, part === 'start' ? span[1] : span[0])
  const anchor = split.position + split.slant * fixed
  let slant = (split.position + split.slant * u + delta - anchor) / (u - fixed)
  if (Math.abs(slant * (u - fixed)) < SNAP) slant = 0
  return updateDivider(layout, line.id, { slant, position: anchor - slant * fixed })
}

/* ---------- 格子轮廓 ---------- */

interface Point {
  x: number
  y: number
  /** 轮廓的转角，圆角只加在这里 */
  corner: boolean
}

/** 格子的外接矩形，加上实际轮廓（顺时针） */
export interface ResolvedCell extends WallpaperRect {
  points: Point[]
  /** 带圆角的 SVG 路径，画布裁剪和页面描边共用 */
  path: string
}

const pointAt = (a: Point, b: Point, ratio: number, corner = false): Point => ({
  x: a.x + (b.x - a.x) * ratio,
  y: a.y + (b.y - a.y) * ratio,
  corner,
})
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const format = ({ x, y }: { x: number; y: number }) => `${x.toFixed(2)} ${y.toFixed(2)}`

/** 用一条曲线裁掉多边形的一侧，裁口沿曲线补点 */
function clipPolygon(
  points: Point[],
  axis: 'x' | 'y',
  side: 1 | -1,
  curve: (cross: number) => number,
): Point[] {
  const signed = (point: Point) =>
    axis === 'x' ? side * (point.x - curve(point.y)) : side * (point.y - curve(point.x))
  const first = points.findIndex((point) => signed(point) >= 0)
  if (first < 0) return []
  const ordered = [...points.slice(first), ...points.slice(0, first)]
  const result: Point[] = []
  let exit: Point | null = null
  ordered.forEach((point, index) => {
    const next = ordered[(index + 1) % ordered.length]
    const inside = signed(point) >= 0
    if (inside) result.push(point)
    if (inside === signed(next) >= 0) return
    let low = 0
    let high = 1
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2
      if (signed(pointAt(point, next, middle)) >= 0 === inside) low = middle
      else high = middle
    }
    const crossing = pointAt(point, next, high, true)
    if (inside) {
      exit = crossing
    } else if (exit) {
      const from = axis === 'x' ? exit.y : exit.x
      const to = axis === 'x' ? crossing.y : crossing.x
      result.push(exit)
      for (let i = 1; i < SAMPLES; i += 1) {
        const cross = from + ((to - from) * i) / SAMPLES
        const main = curve(cross)
        result.push(
          axis === 'x'
            ? { x: main, y: cross, corner: false }
            : { x: cross, y: main, corner: false },
        )
      }
      exit = null
    }
    if (!inside) result.push(crossing)
  })
  // 转角刚好落在曲线上时会出现重合的点
  return result.filter((point, index) => {
    const previous = result[(index + result.length - 1) % result.length]
    if (distance(point, previous) > 0.02) return true
    previous.corner ||= point.corner
    return false
  })
}

function trimLine(line: Point[], length: number): Point[] {
  let rest = length
  for (let i = 0; i < line.length - 1; i += 1) {
    const step = distance(line[i], line[i + 1])
    if (rest < step) return [pointAt(line[i], line[i + 1], rest / step), ...line.slice(i + 1)]
    rest -= step
  }
  return line.slice(-1)
}

function roundedPath(points: Point[], radius: number) {
  const corners = points.flatMap((point, index) => (point.corner ? [index] : []))
  if (radius <= 0 || corners.length < 2) return `M${points.map(format).join('L')}Z`
  const looped = [...points, ...points]
  const sides = corners.map((from, order) => {
    const to = corners[order + 1] ?? corners[0] + points.length
    const line = looped.slice(from, to + 1)
    const length = line.slice(1).reduce((sum, point, i) => sum + distance(line[i], point), 0)
    return { line, length }
  })
  // 转角处两边各让出一段，再用曲线接上；尖角处不超过边长的一半
  const joints = sides.map((side, order) => {
    const previous = sides[(order + sides.length - 1) % sides.length]
    const [corner, next] = side.line
    const before = previous.line[previous.line.length - 2]
    const turn =
      Math.atan2(next.y - corner.y, next.x - corner.x) -
      Math.atan2(corner.y - before.y, corner.x - before.x)
    const angle = Math.min(3, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))))
    if (angle < 0.05) return { corner, cut: 0, pull: 0 }
    const cut = Math.min(radius * Math.tan(angle / 2), side.length / 2, previous.length / 2)
    return { corner, cut, pull: ((4 / 3) * Math.tan(angle / 4)) / Math.tan(angle / 2) }
  })
  let path = ''
  sides.forEach(({ line }, order) => {
    const joint = joints[(order + 1) % joints.length]
    const started = trimLine(line, joints[order].cut)
    const trimmed = trimLine(started.reverse(), joint.cut).reverse()
    path += `${order ? 'L' : 'M'}${trimmed.map(format).join('L')}`
    if (!joint.cut) return
    const from = trimmed[trimmed.length - 1]
    const nextLine = sides[(order + 1) % sides.length].line
    const to = trimLine(nextLine, joint.cut)[0]
    path += `C${format(pointAt(from, joint.corner, joint.pull))} `
    path += `${format(pointAt(to, joint.corner, joint.pull))} ${format(to)}`
  })
  return `${path}Z`
}

/** 分割线换算成像素曲线；offset 沿法线方向平移，斜线两侧的间距才和直线一样宽 */
export function dividerCurve(
  line: DividerLine,
  area: { margin: number; width: number; height: number },
  offset = 0,
) {
  const horizontal = line.split.axis === 'x'
  const mainSize = horizontal ? area.width : area.height
  const crossSize = horizontal ? area.height : area.width
  const position = (cross: number) =>
    area.margin + dividerAt(line, (cross - area.margin) / crossSize) * mainSize
  if (!offset) return position
  return (cross: number) =>
    position(cross) + offset * Math.hypot(1, position(cross + 0.5) - position(cross - 0.5))
}

export function layoutArea(width: number, height: number, margin: number) {
  const pixels = (margin / 100) * Math.min(width, height)
  return { margin: pixels, width: width - pixels * 2, height: height - pixels * 2 }
}

/** 每条分割线中间手柄的位置，和 layoutArea 用同一种单位 */
export function dividerMiddles(layout: WallpaperLayout, area: ReturnType<typeof layoutArea>) {
  return findDividers(layout).flatMap((line) => {
    const span = dividerSpan(line)
    if (!span) return []
    const vertical = line.split.axis === 'x'
    const along = area.margin + ((span[0] + span[1]) / 2) * (vertical ? area.height : area.width)
    const across = dividerCurve(line, area)(along)
    return [vertical ? { x: across, y: along } : { x: along, y: across }]
  })
}

/** 换算成像素轮廓，按照片顺序返回；靠画布边缘的一侧不留间距，由外边距控制 */
export function resolveCells(
  layout: WallpaperLayout,
  width: number,
  height: number,
  settings: Pick<WallpaperSettings, 'gap' | 'margin' | 'radius'>,
): ResolvedCell[] {
  const unit = Math.min(width, height) / 100
  const area = layoutArea(width, height, settings.margin)
  // 没有间距时让相邻格子略微重叠，避免斜边的抗锯齿透出底色
  const half = settings.gap > 0 ? (settings.gap * unit) / 2 : -0.75
  const left = area.margin
  const right = area.margin + area.width
  const top = area.margin
  const bottom = area.margin + area.height
  const cells: ResolvedCell[] = []
  for (const region of walk(layout).regions) {
    let points: Point[] = [
      { x: left, y: top, corner: true },
      { x: right, y: top, corner: true },
      { x: right, y: bottom, corner: true },
      { x: left, y: bottom, corner: true },
    ]
    for (const { line, side } of region.bounds) {
      points = clipPolygon(points, line.split.axis, side, dividerCurve(line, area, side * half))
    }
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    cells[region.photo] = {
      x,
      y,
      width: Math.max(...xs) - x,
      height: Math.max(...ys) - y,
      points,
      path: roundedPath(points, settings.radius * unit),
    }
  }
  return cells
}

/** 某个高度（或某一列）上，格子从哪里到哪里 */
export function cellSpan(cell: ResolvedCell, axis: 'x' | 'y', cross: number): [number, number] {
  const other = axis === 'x' ? 'y' : 'x'
  const hits: number[] = []
  cell.points.forEach((point, index) => {
    const next = cell.points[(index + 1) % cell.points.length]
    if (point[other] > cross === next[other] > cross) return
    const ratio = (cross - point[other]) / (next[other] - point[other])
    hits.push(point[axis] + (next[axis] - point[axis]) * ratio)
  })
  if (hits.length) return [Math.min(...hits), Math.max(...hits)]
  return axis === 'x' ? [cell.x, cell.x + cell.width] : [cell.y, cell.y + cell.height]
}

export function insideCell(cell: ResolvedCell, x: number, y: number) {
  let inside = false
  cell.points.forEach((a, index) => {
    const b = cell.points[(index + 1) % cell.points.length]
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside
  })
  return inside
}

/** 出框人物的可见范围：格子下沿以上全部可见，下沿仍沿格子的形状收住 */
export function popOutPath(cell: ResolvedCell, width: number, radius: number) {
  const { points } = cell
  const farthest = (direction: 1 | -1) =>
    points.reduce((best, point, index) => {
      const score = (item: Point) => (direction * item.x) / cell.width + item.y / cell.height
      return score(point) > score(points[best]) ? index : best
    }, 0)
  const from = farthest(1)
  const to = farthest(-1)
  const chain =
    to >= from ? points.slice(from, to + 1) : [...points.slice(from), ...points.slice(0, to + 1)]
  const raised = chain.map(({ x, y }) => ({ x, y: Math.max(0, y - radius) }))
  const outline = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: raised[0].y },
    ...raised,
    { x: 0, y: raised[raised.length - 1].y },
  ]
  return `M${outline.map(format).join('L')}Z${cell.path}`
}
