export type Point = [x: number, y: number]

export interface StandShape {
  /** 外轮廓，像素坐标，首尾不重复 */
  points: Point[]
  /** 人物最低的一行，也是插进底座的位置 */
  foot: number
  /** 插进底座的一段 */
  tab: { left: number; right: number }
}

const SOLID = 110

/** 每个像素到人物的距离 */
function distanceField(alpha: Uint8ClampedArray, width: number, height: number) {
  const field = new Float32Array(width * height)
  for (let i = 0; i < field.length; i += 1) field[i] = alpha[i] > SOLID ? 0 : 1e6
  const relax = (i: number, j: number, step: number) => {
    if (field[j] + step < field[i]) field[i] = field[j] + step
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x
      if (x) relax(i, i - 1, 1)
      if (!y) continue
      relax(i, i - width, 1)
      if (x) relax(i, i - width - 1, Math.SQRT2)
      if (x < width - 1) relax(i, i - width + 1, Math.SQRT2)
    }
  }
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const i = y * width + x
      if (x < width - 1) relax(i, i + 1, 1)
      if (y === height - 1) continue
      relax(i, i + width, 1)
      if (x < width - 1) relax(i, i + width + 1, Math.SQRT2)
      if (x) relax(i, i + width - 1, Math.SQRT2)
    }
  }
  return field
}

/** 抹平小锯齿和窄缝，切割出来的边才顺 */
function smooth(plate: Float32Array, width: number, height: number, times: number) {
  for (let round = 0; round < times; round += 1) {
    const before = plate.slice()
    for (let y = 2; y < height - 2; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const i = y * width + x
        let sum = 0
        for (let k = -2; k <= 2; k += 1) sum += before[i + k] + before[i + k * width]
        plate[i] = sum / 10
      }
    }
  }
}

/** 找出连在一起的几块，返回每个像素属于哪一块，以及每块的面积 */
function label(plate: Float32Array, width: number) {
  const labels = new Int32Array(plate.length)
  const areas = [0]
  const stack: number[] = []
  for (let start = 0; start < plate.length; start += 1) {
    if (plate[start] < 0.5 || labels[start]) continue
    const id = areas.length
    let area = 0
    labels[start] = id
    stack.push(start)
    while (stack.length) {
      const i = stack.pop()!
      const x = i % width
      area += 1
      for (const j of [x ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= plate.length || labels[j] || plate[j] < 0.5) continue
        labels[j] = id
        stack.push(j)
      }
    }
    areas.push(area)
  }
  return { labels, areas }
}

/** 沿着一块的外边走一圈 */
function walk(inside: (x: number, y: number) => boolean, start: Point) {
  const steps = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]
  const points: Point[] = []
  let [x, y] = start
  let direction = 0
  do {
    points.push([x, y])
    const around = [inside(x, y - 1), inside(x, y), inside(x - 1, y), inside(x - 1, y - 1)]
    // 右手边始终是板子
    if (around[direction]) direction = (direction + 3) % 4
    else if (!around[(direction + 1) % 4]) direction = (direction + 1) % 4
    x += steps[direction][0]
    y += steps[direction][1]
  } while ((x !== start[0] || y !== start[1]) && points.length < 40_000)
  return points
}

function smoothPoints(points: Point[], reach: number, keepEvery: number) {
  const count = points.length
  return points
    .map((_, index): Point => {
      let [x, y] = [0, 0]
      for (let k = -reach; k <= reach; k += 1) {
        const point = points[(index + k + count) % count]
        x += point[0]
        y += point[1]
      }
      return [x / (reach * 2 + 1), y / (reach * 2 + 1)]
    })
    .filter((_, index) => index % keepEvery === 0)
}

/** 立牌的切割轮廓：人物外扩一圈，底部补平插进底座；分开的几块会用更宽的边连起来 */
export function standShape(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  margin: number,
): StandShape | null {
  const field = distanceField(alpha, width, height)
  let foot = -1
  for (let i = field.length - 1; i >= 0 && foot < 0; i -= 1) {
    if (field[i] === 0) foot = Math.floor(i / width)
  }
  if (foot < 0) return null

  // 底部一段的左右范围，至少占三分之一宽
  let [left, right] = [width, 0]
  for (let y = Math.max(0, Math.floor(foot - height * 0.08)); y <= foot; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (field[y * width + x] !== 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
    }
  }
  const middle = (left + right) / 2
  const half = Math.max((right - left) / 2, width * 0.17)
  const tab = {
    left: Math.max(3, Math.round(middle - half)),
    right: Math.min(width - 4, Math.round(middle + half)),
  }

  for (const widen of [1, 1.7, 2.8, 4.5]) {
    const plate = field.map((distance) =>
      Math.min(1, Math.max(0, (margin * widen + 1.5 - distance) / 3)),
    )
    for (let y = Math.max(0, foot - 5); y < Math.min(height, foot + margin * 0.6); y += 1) {
      plate.fill(1, y * width + tab.left, y * width + tab.right + 1)
    }
    smooth(plate, width, height, 5)
    const { labels, areas } = label(plate, width)
    const main = areas.indexOf(Math.max(...areas))
    const total = areas.reduce((sum, area) => sum + area, 0)
    if (areas[main] < total * 0.985 && widen < 4.5) continue
    const first = labels.indexOf(main)
    const inside = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < width && y < height && labels[y * width + x] === main
    const points = walk(inside, [first % width, Math.floor(first / width)])
    return { points: smoothPoints(points, 4, 3), foot, tab }
  }
  return null
}
