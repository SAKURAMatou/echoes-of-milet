import type { WallpaperRect } from './types'

/** 低于这个透明度的像素不参与连成一块 */
const JOINED = 0.15

/** 从 start 出发，把连在一起的像素标上 label，返回其中较实的像素数 */
function fillRegion(
  mask: ArrayLike<number>,
  width: number,
  start: number,
  minimum: number,
  labels: Int32Array,
  label: number,
  stack: Int32Array,
  solid: number,
) {
  const last = mask.length - width
  let size = 1
  let area = 0
  stack[0] = start
  labels[start] = label
  const visit = (next: number) => {
    if (labels[next] || mask[next] < minimum) return
    labels[next] = label
    stack[size] = next
    size += 1
  }
  while (size) {
    const index = stack[(size -= 1)]
    const x = index % width
    if (mask[index] > solid) area += 1
    if (x > 0) visit(index - 1)
    if (x < width - 1) visit(index + 1)
    if (index >= width) visit(index - width)
    if (index < last) visit(index + width)
  }
  return area
}

/** 去掉零散的误识别（灯光、麦克风架等）：只保留最大的一块，以及面积与它相当的其他人 */
export function keepMainSubjects(mask: Float32Array, width: number) {
  const labels = new Int32Array(mask.length)
  const stack = new Int32Array(mask.length)
  const areas = [0]
  for (let start = 0; start < mask.length; start += 1) {
    if (labels[start] || mask[start] < JOINED) continue
    areas.push(fillRegion(mask, width, start, JOINED, labels, areas.length, stack, 0.5))
  }
  const threshold = areas.reduce((max, area) => Math.max(max, area), 0) * 0.12
  for (let i = 0; i < mask.length; i += 1) {
    if (areas[labels[i]] < threshold || !labels[i]) mask[i] = 0
  }
}

/** 擦掉点中的那一整块；data 是 RGBA，点在空白处时返回 false */
export function eraseRegion(data: Uint8ClampedArray, width: number, x: number, y: number) {
  const height = data.length / 4 / width
  if (x < 0 || y < 0 || x >= width || y >= height) return false
  const alpha = new Uint8Array(data.length / 4)
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3]
  const start = Math.floor(y) * width + Math.floor(x)
  // 门槛取中间值：两个人之间只隔着半透明的一层时，也能分开擦
  const minimum = 110
  if (alpha[start] < minimum) return false
  const labels = new Int32Array(alpha.length)
  fillRegion(alpha, width, start, minimum, labels, 1, new Int32Array(alpha.length), 0)
  // 连同外圈半透明的边缘一起擦掉，但不越过别的实心区域
  const rim = 12
  const axes = [
    [height, width, (line: number, i: number) => line * width + i],
    [width, height, (line: number, i: number) => i * width + line],
  ] as const
  for (const [count, length, at] of axes) {
    for (let line = 0; line < count; line += 1) {
      for (const backward of [false, true]) {
        let distance = rim + 1
        for (let step = 0; step < length; step += 1) {
          const i = at(line, backward ? length - 1 - step : step)
          if (labels[i] === 1) distance = 0
          else if (alpha[i] >= minimum) distance = rim + 1
          else if ((distance += 1) <= rim) labels[i] = 2
        }
      }
    }
  }
  for (let i = 0; i < alpha.length; i += 1) if (labels[i]) data[i * 4 + 3] = 0
  return true
}

/** 正方形范围内的最大值，横竖各扫一遍 */
function localMaximum(input: Float32Array, width: number, height: number, radius: number) {
  const sweep = (
    source: Float32Array,
    count: number,
    length: number,
    at: (l: number, i: number) => number,
  ) => {
    const output = new Float32Array(source.length)
    const queue = new Int32Array(length)
    for (let line = 0; line < count; line += 1) {
      let head = 0
      let tail = 0
      for (let i = 0; i < length + radius; i += 1) {
        if (i < length) {
          const value = source[at(line, i)]
          while (tail > head && source[at(line, queue[tail - 1])] <= value) tail -= 1
          queue[tail] = i
          tail += 1
        }
        const center = i - radius
        if (center < 0) continue
        while (queue[head] < center - radius) head += 1
        output[at(line, center)] = source[at(line, queue[head])]
      }
    }
    return output
  }
  const rows = sweep(input, height, width, (line, i) => line * width + i)
  return sweep(rows, width, height, (line, i) => i * width + line)
}

/**
 * 整理精细模型的输出：发丝的半透明总是挨着实心的身体；
 * 离身体较远、又一直是半透明的，是背景里没清干净的残影，去掉。
 */
export function cleanMatte(matte: Float32Array, width: number, height: number) {
  const radius = Math.max(2, Math.round(Math.max(width, height) * 0.018))
  const nearby = localMaximum(matte, width, height, radius)
  for (let i = 0; i < matte.length; i += 1) {
    const support = Math.min(1, Math.max(0, (nearby[i] - 0.55) / 0.3))
    const value = Math.min(1, Math.max(0, (matte[i] - 0.04) / 0.92))
    matte[i] = value * support
  }
  keepMainSubjects(matte, width)
}

/** 所有可见像素的范围；手指、麦克风杆这类细的部分也算在内 */
export function matteBounds(
  matte: Float32Array,
  width: number,
  height: number,
): WallpaperRect | null {
  let [left, top, right, bottom] = [width, height, -1, -1]
  let solid = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = matte[y * width + x]
      if (value < 0.2) continue
      if (value > 0.5) solid += 1
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  if (solid < width * height * 0.004) return null
  return {
    x: left / width,
    y: top / height,
    width: (right - left + 1) / width,
    height: (bottom - top + 1) / height,
  }
}
