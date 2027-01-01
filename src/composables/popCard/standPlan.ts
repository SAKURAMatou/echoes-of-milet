import { type Point, standShape } from './outline'

/**
 * 立牌的实物尺寸，单位都是毫米。预览和印刷文件用同一份，看到的轮廓就是要切割的轮廓。
 * 坐标原点是人物画面的左上角，y 向下。
 */
export const STAND_SIZES = [80, 100, 120, 150] as const
/** 人物最长一边的长度 */
export type StandSize = (typeof STAND_SIZES)[number]

export const THICKNESS = 3
/** 画面到切割线的距离；各家要求从 1 到 3 毫米不等，按最严的来 */
export const CLEAR = 3
/** 脚底到底座顶面的距离 */
const LIFT = 2
/** 插脚两边至少各留这么宽的肩，立牌才架得住 */
const SHOULDER = 2
/** 插槽到底座左右边缘至少留这么多 */
const SLOT_EDGE = 6
export const TONGUE = { min: 10, max: 40, normal: 20 }

/** 计算轮廓用的网格：人物最长一边的像素数，四周另留空 */
export const GRID = 340
export const GRID_PAD = 76

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface StandPlan {
  art: { width: number; height: number }
  /** 底座顶面所在的高度，立牌的肩架在这里 */
  floor: number
  /** 从左边的肩绕过头顶，到右边的肩 */
  curve: Point[]
  /** 插进底座的一截 */
  tongue: { left: number; right: number }
  /** 整块立牌的范围，包括透明边和插脚 */
  box: Box
  /** 底座以自己的左上角为原点；center 是底座中心在立牌坐标里的左右位置 */
  base: { width: number; depth: number; radius: number; center: number; slot: Box }
}

export type PathStep =
  | ['M' | 'L', number, number]
  | ['C', number, number, number, number, number, number]
  | ['Z']

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(Math.max(min, max), value))

/** 留下水平线以上最长的一段；切口正好落在线上，从左到右排列 */
export function cutAtFloor(points: Point[], floor: number): Point[] | null {
  const count = points.length
  const above = points.map(([, y]) => y < floor)
  const cross = ([ax, ay]: Point, [bx, by]: Point): Point => [
    ax + ((bx - ax) * (floor - ay)) / (by - ay),
    floor,
  ]
  let best: Point[] | null = null
  for (let start = 0; start < count; start += 1) {
    const before = (start + count - 1) % count
    if (!above[start] || above[before]) continue
    const run = [cross(points[before], points[start])]
    let i = start
    for (; above[i]; i = (i + 1) % count) run.push(points[i])
    run.push(cross(points[(i + count - 1) % count], points[i]))
    if (!best || run.length > best.length) best = run
  }
  return best && best[0][0] > best[best.length - 1][0] ? best.reverse() : best
}

/** 重心的左右位置 */
function balance(points: Point[]) {
  let [area, moment] = [0, 0]
  points.forEach(([ax, ay], index) => {
    const [bx, by] = points[(index + 1) % points.length]
    const slice = ax * by - bx * ay
    area += slice
    moment += (ax + bx) * slice
  })
  return moment / (3 * area)
}

/**
 * alpha 是画在网格上的人物，四周留空 GRID_PAD；unit 是每格多少毫米。
 * tongueWidth 是想要的插脚宽度，底部不够宽时会收窄。
 */
export function planStand(
  alpha: Uint8ClampedArray,
  columns: number,
  rows: number,
  unit: number,
  tongueWidth: number,
): StandPlan | null {
  const shape = standShape(alpha, columns, rows, CLEAR / unit)
  if (!shape) return null
  const toMm = (value: number) => (value - GRID_PAD) * unit
  const art = {
    width: (columns - GRID_PAD * 2) * unit,
    height: (rows - GRID_PAD * 2) * unit,
  }
  const floor = toMm(shape.foot + 1) + LIFT
  const curve = cutAtFloor(
    shape.points.map(([x, y]): Point => [toMm(x), toMm(y)]),
    floor,
  )
  if (!curve) return null

  const [left, right] = [curve[0][0], curve[curve.length - 1][0]]
  const width = Math.min(tongueWidth, right - left - SHOULDER * 2)
  if (width < TONGUE.min / 2) return null
  // 插脚尽量在重心正下方，立得更稳
  const middle = balance(curve)
  const center = clamp(middle, left + SHOULDER + width / 2, right - SHOULDER - width / 2)
  const tongue = { left: center - width / 2, right: center + width / 2 }

  const xs = curve.map(([x]) => x)
  const top = Math.min(...curve.map(([, y]) => y))
  const box = {
    x: Math.min(...xs),
    y: top,
    width: Math.max(...xs) - Math.min(...xs),
    height: floor + THICKNESS - top,
  }

  const longest = Math.max(art.width, art.height)
  const baseWidth = Math.round(Math.max(longest * 0.7, art.width * 0.94, width + SLOT_EDGE * 2))
  const depth = Math.round(clamp(art.height * 0.42, 32, 60))
  const reach = baseWidth / 2 - SLOT_EDGE - width / 2
  const baseCenter = clamp(middle, center - reach, center + reach)
  return {
    art,
    floor,
    curve,
    tongue,
    box,
    base: {
      width: baseWidth,
      depth,
      radius: depth * 0.24,
      center: baseCenter,
      slot: {
        x: tongue.left - baseCenter + baseWidth / 2,
        y: (depth - THICKNESS) / 2,
        width,
        height: THICKNESS,
      },
    },
  }
}

/** 肩和插脚的转角，接在 curve 后面，从右到左 */
export const standFeet = ({ floor, tongue }: StandPlan): Point[] => [
  [tongue.right, floor],
  [tongue.right, floor + THICKNESS],
  [tongue.left, floor + THICKNESS],
  [tongue.left, floor],
]

/** 立牌的切割线：人物一圈是平滑曲线，肩和插脚是直角 */
export function standPath(plan: StandPlan): PathStep[] {
  const { curve } = plan
  const at = (index: number) => curve[clamp(index, 0, curve.length - 1)]
  const steps: PathStep[] = [['M', ...curve[0]]]
  for (let i = 0; i < curve.length - 1; i += 1) {
    const [before, from, to, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    steps.push([
      'C',
      from[0] + (to[0] - before[0]) / 6,
      from[1] + (to[1] - before[1]) / 6,
      to[0] - (after[0] - from[0]) / 6,
      to[1] - (after[1] - from[1]) / 6,
      to[0],
      to[1],
    ])
  }
  for (const corner of standFeet(plan)) steps.push(['L', ...corner])
  steps.push(['Z'])
  return steps
}

export function roundedPath({ x, y, width, height }: Box, radius: number): PathStep[] {
  const [right, bottom] = [x + width, y + height]
  // 四分之一圆用贝塞尔曲线表示时，控制点到端点的距离
  const pull = radius * (1 - 0.5523)
  return [
    ['M', x + radius, y],
    ['L', right - radius, y],
    ['C', right - pull, y, right, y + pull, right, y + radius],
    ['L', right, bottom - radius],
    ['C', right, bottom - pull, right - pull, bottom, right - radius, bottom],
    ['L', x + radius, bottom],
    ['C', x + pull, bottom, x, bottom - pull, x, bottom - radius],
    ['L', x, y + radius],
    ['C', x, y + pull, x + pull, y, x + radius, y],
    ['Z'],
  ]
}

/** 底座的切割线：外框和插槽 */
export const basePath = ({ base }: StandPlan): PathStep[] => [
  ...roundedPath({ x: 0, y: 0, width: base.width, height: base.depth }, base.radius),
  ...roundedPath(base.slot, 0),
]
