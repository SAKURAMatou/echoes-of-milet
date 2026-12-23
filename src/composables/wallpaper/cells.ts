import {
  cellSpan,
  createSplit,
  findDividers,
  isValidLayout,
  resolveCells,
  updateDivider,
} from './dividers'
import type { WallpaperLayout, WallpaperSplit } from './types'

/**
 * 自由版式：在分割树上切开、删除、对调格子，或者随机生成一整套。
 * 格子编号就是照片顺序；编号大于等于照片数量的是空格子，导出时露出背景。
 */

type Axis = WallpaperSplit['axis']
type Leaf = (index: number) => WallpaperLayout

const isSplit = (node: WallpaperLayout): node is WallpaperSplit =>
  node !== null && typeof node === 'object'

function mapLeaves(node: WallpaperLayout, leaf: Leaf): WallpaperLayout {
  if (typeof node === 'number') return leaf(node)
  if (!isSplit(node)) return node
  return { ...node, before: mapLeaves(node.before, leaf), after: mapLeaves(node.after, leaf) }
}

export function countCells(node: WallpaperLayout): number {
  if (typeof node === 'number') return 1
  return isSplit(node) ? countCells(node.before) + countCells(node.after) : 0
}

export const swapCells = (layout: WallpaperLayout, a: number, b: number) =>
  mapLeaves(layout, (index) => (index === a ? b : index === b ? a : index))

/** 横竖屏切换时把版式沿对角线翻转，左右分的变成上下分 */
export function transposeLayout(node: WallpaperLayout): WallpaperLayout {
  if (!isSplit(node)) return node
  return {
    ...node,
    axis: node.axis === 'x' ? 'y' : 'x',
    before: transposeLayout(node.before),
    after: transposeLayout(node.after),
  }
}

const UNIT = 1000
const unitCells = (layout: WallpaperLayout) =>
  resolveCells(layout, UNIT, UNIT, { gap: 0, margin: 0, radius: 0 })

/** 从中间切开一格，原来的照片留在左边或上边，新格子用 next 编号；太小切不开时返回 null */
export function cutCell(
  layout: WallpaperLayout,
  index: number,
  axis: Axis,
  next = countCells(layout),
  slanted = false,
): WallpaperLayout | null {
  const cell = unitCells(layout)[index]
  if (!cell) return null
  const center = axis === 'x' ? cell.y + cell.height / 2 : cell.x + cell.width / 2
  const [from, to] = cellSpan(cell, axis, center)
  const position = (from + to) / 2 / UNIT
  // 斜线放不下时逐步放平；完全放平仍不行才算切不开
  for (const slant of slanted ? [0.17, 0.12, 0.07] : [0]) {
    const split = createSplit(axis, position, index, next, {
      slant: (-slant * (to - from)) / UNIT,
    })
    const result = mapLeaves(layout, (leaf) => (leaf === index ? split : leaf))
    if (isValidLayout(result)) return result
  }
  return null
}

/** 沿较长的一边切；ratio 是画面宽高比 */
export function longAxis(layout: WallpaperLayout, index: number, ratio: number): Axis {
  const cell = unitCells(layout)[index]
  return cell && cell.width * ratio < cell.height ? 'y' : 'x'
}

/** 照片比格子多一张时，切开面积最大的一格放进去 */
export function growLayout(layout: WallpaperLayout, ratio: number): WallpaperLayout | null {
  const order = unitCells(layout)
    .map((cell, index) => ({ index, area: cell.width * cell.height }))
    .sort((a, b) => b.area - a.area)
  for (const { index } of order) {
    const axis = longAxis(layout, index, ratio)
    const result = cutCell(layout, index, axis) ?? cutCell(layout, index, axis === 'x' ? 'y' : 'x')
    if (result) return result
  }
  return null
}

/** 把一段区域拉伸到新的范围，里面同方向的分割线按比例移动 */
function stretch(node: WallpaperLayout, axis: Axis, map: (position: number) => number) {
  if (!isSplit(node)) return node
  const result: WallpaperSplit = {
    ...node,
    position: node.axis === axis ? map(node.position) : node.position,
    before: stretch(node.before, axis, map),
    after: stretch(node.after, axis, map),
  }
  return result
}

const straighten = (node: WallpaperLayout): WallpaperLayout =>
  isSplit(node)
    ? {
        ...node,
        slant: 0,
        bend: 0,
        curve: 'line',
        before: straighten(node.before),
        after: straighten(node.after),
      }
    : node

/** 删掉一格，相邻的格子扩大补上，后面的编号依次前移 */
export function removeCell(layout: WallpaperLayout, index: number): WallpaperLayout {
  type Range = Record<Axis, [number, number]>
  const visit = (node: WallpaperLayout, range: Range): WallpaperLayout => {
    if (!isSplit(node)) return node
    const { axis, position } = node
    const [low, high] = range[axis]
    if (node.before === index) {
      const ratio = (high - low) / (high - position)
      return stretch(node.after, axis, (value) => low + (value - position) * ratio)
    }
    if (node.after === index) {
      const ratio = (high - low) / (position - low)
      return stretch(node.before, axis, (value) => low + (value - low) * ratio)
    }
    return {
      ...node,
      before: visit(node.before, { ...range, [axis]: [low, position] }),
      after: visit(node.after, { ...range, [axis]: [position, high] }),
    }
  }
  const merged = visit(layout, { x: [0, 1], y: [0, 1] })
  const result = mapLeaves(merged, (leaf) => (leaf > index ? leaf - 1 : leaf))
  // 最后一格删掉后留一个空格子；补位后斜线放不下就拉直
  if (!countCells(result)) return 0
  return isValidLayout(result) ? result : straighten(result)
}

/* ---------- 随机版式 ---------- */

export type LineStyle = 'line' | 'slant' | 'curve'
type Random = () => number

/** 可复现的随机数，内置版式每次打开都一样 */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** 连续的几张照片分在一起，画面上的先后和照片顺序大致一致 */
function randomTree(from: number, to: number, box: Box, ratio: number, random: Random) {
  const boxes: Box[] = []
  const visit = (first: number, last: number, area: Box): WallpaperLayout => {
    if (first === last) {
      boxes[first] = area
      return first
    }
    const wide = (area.width * ratio) / area.height
    const axis: Axis = random() < wide / (wide + 1 / wide) ? 'x' : 'y'
    const middle = first + Math.floor(random() * (last - first))
    const before = (middle - first + 1) ** 0.75 * (0.7 + random() * 0.9)
    const after = (last - middle) ** 0.75 * (0.7 + random() * 0.9)
    const share = before / (before + after)
    const [a, b] = [{ ...area }, { ...area }]
    let position: number
    if (axis === 'x') {
      a.width = area.width * share
      b.x = position = area.x + a.width
      b.width = area.width - a.width
    } else {
      a.height = area.height * share
      b.y = position = area.y + a.height
      b.height = area.height - a.height
    }
    return createSplit(axis, position, visit(first, middle, a), visit(middle + 1, last, b))
  }
  return { layout: visit(from, to, box), boxes }
}

/** 越小越好：照片裁掉得少，大小有主次，但不能有特别小的格子 */
function penalty(boxes: Box[], ratio: number, photos: (number | undefined)[]) {
  const areas = boxes.map(({ width, height }) => width * height)
  const crop = boxes.reduce((sum, { width, height }, index) => {
    const shape = Math.log((width * ratio) / height)
    const photo = photos[index]
    const off = photo ? Math.abs(shape - Math.log(photo)) : Math.max(0, Math.abs(shape) - 0.45)
    return sum + off ** 1.5
  }, 0)
  const contrast = Math.max(...areas) / Math.min(...areas)
  const target = Math.min(4.5, 1.8 + boxes.length * 0.35)
  return crop / boxes.length + Math.abs(Math.log(contrast / target)) * 0.35
}

function shapeLines(layout: WallpaperLayout, style: LineStyle, random: Random) {
  if (style === 'line') return layout
  const amount = (base: number) => (random() < 0.5 ? -1 : 1) * base * (0.7 + random() * 0.6)
  // 同一方向的斜线朝同一边倾斜，画面不会显得杂乱
  const lean = { x: amount(0.06), y: amount(0.05) }
  return findDividers(layout).reduce((current, line, order) => {
    const { axis } = line.split
    if (style === 'slant') return updateDivider(current, line.id, { slant: lean[axis] })
    // 弧线太多会乱，只弯最主要的两条
    if (order > 1) return current
    return updateDivider(current, line.id, { curve: 'arc', bend: amount(0.07) })
  }, layout)
}

/** photos 是每张照片的宽高比，未知时留空 */
export function randomLayout(
  count: number,
  ratio: number,
  photos: (number | undefined)[],
  style: LineStyle,
  random: Random = Math.random,
): WallpaperLayout {
  if (count < 2) return 0
  let best: { layout: WallpaperLayout; score: number } | null = null
  // 至少试 60 次；格子多时合格的较少，多试一些
  for (let i = 0; i < 600 && (i < 60 || !best); i += 1) {
    const box = { x: 0, y: 0, width: 1, height: 1 }
    const { layout, boxes } = randomTree(0, count - 1, box, ratio, random)
    if (boxes.some(({ width, height }) => width < 0.14 || height < 0.14)) continue
    const score = penalty(boxes, ratio, photos)
    if (best && score >= best.score) continue
    if (isValidLayout(layout)) best = { layout, score }
  }
  return best ? shapeLines(best.layout, style, random) : 0
}
