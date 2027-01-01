export type Point = [x: number, y: number]

export interface StandShape {
  /** 外轮廓，像素坐标，首尾不重复 */
  points: Point[]
  /** 人物最低的一行 */
  foot: number
  /** 底部补平的一段，插脚从这里伸出去 */
  tab: { left: number; right: number }
}

const SOLID = 110
/** 比最低的脚高出多少以内，还算是站在地上的脚（占图高） */
const RAISED = 0.16
/** 没有脚的地方补多高，是透明边宽度的几倍 */
const PROP = 2.7
/** 内凹处圆角的半径，同样按透明边宽度算；比两倍半径还窄的缝会填上 */
const ROUND = 0.67

/** 每个像素到人物的距离 */
export function distanceField(alpha: Uint8ClampedArray, width: number, height: number) {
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

/** 白墨的范围：比画面往里缩一点，印刷有偏移时不会露出白边。返回每个像素要不要印 */
export function insetSolid(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  inset: number,
): Uint8Array {
  const outside = new Uint8ClampedArray(alpha.length)
  for (let i = 0; i < alpha.length; i += 1) outside[i] = alpha[i] > SOLID ? 0 : 255
  const field = distanceField(outside, width, height)
  return Uint8Array.from(field, (distance, i) => {
    const [x, y] = [i % width, Math.floor(i / width)]
    // 画布外面也算没有画面
    return Math.min(distance, x + 1, width - x, y + 1, height - y) > inset ? 1 : 0
  })
}

/** 先外扩再收回：外形不变，尖锐的内凹变成圆角。亚克力脆，尖缝容易裂开 */
function closeGaps(solid: Uint8ClampedArray, width: number, height: number, radius: number) {
  const grown = distanceField(solid, width, height)
  const outside = Uint8ClampedArray.from(grown, (distance) => (distance <= radius ? 0 : 255))
  return distanceField(outside, width, height).map((distance) =>
    Math.min(1, Math.max(0, (distance - radius) / 3 + 0.5)),
  )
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
export function label(plate: Float32Array, width: number) {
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

  // 脚下补到底；两脚之间也补一段高度，立牌才不会只靠一条细边撑着
  const props: number[] = []
  for (let x = tab.left; x <= tab.right; x += 1) {
    let lowest = foot
    const limit = Math.max(0, foot - height * RAISED)
    while (lowest > limit && field[lowest * width + x] !== 0) lowest -= 1
    props.push(lowest > limit ? lowest : Math.max(0, Math.round(foot - margin * PROP)))
  }

  for (const widen of [1, 1.7, 2.8, 4.5]) {
    const rough = Uint8ClampedArray.from(field, (distance) =>
      distance <= margin * widen ? 255 : 0,
    )
    props.forEach((top, index) => {
      for (let y = top; y < Math.min(height, foot + margin); y += 1) {
        rough[y * width + tab.left + index] = 255
      }
    })
    const plate = closeGaps(rough, width, height, margin * ROUND)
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
