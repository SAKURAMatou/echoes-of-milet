export type Rgb = [number, number, number]

/** 一块画面的像素，RGBA */
export interface PixelArea {
  data: Uint8ClampedArray
  width: number
  height: number
}

export interface PixelRect {
  x: number
  y: number
  width: number
  height: number
}

export function median(values: number[]) {
  if (!values.length) return 0
  // 定型数组按数值排序，比带比较函数的快很多
  return Float64Array.from(values).sort()[values.length >> 1]
}

/** 向外扩 radius 个像素；先横后竖 */
export function dilate(mask: Uint8Array, width: number, height: number, radius: number) {
  const grow = (source: Uint8Array, count: number, length: number, at: number, next: number) => {
    const target = new Uint8Array(source.length)
    for (let line = 0; line < count; line += 1) {
      let reach = -1
      for (let pass = 0; pass < 2; pass += 1) {
        reach = -1
        for (let step = 0; step < length; step += 1) {
          const index = line * at + (pass ? length - 1 - step : step) * next
          if (source[index]) reach = step + radius
          if (step <= reach) target[index] = 1
        }
      }
    }
    return target
  }
  return grow(grow(mask, height, width, width, 1), width, height, 1, width)
}

/** 每个像素到最近的 mask 像素有多远，近似直线距离 */
function distances(mask: Uint8Array, width: number, height: number) {
  const far = Float32Array.from(mask, (value) => (value ? 0 : Infinity))
  const near = (index: number, x: number, side: number) => {
    const row = index + side * width
    let best = far[index]
    if (x + side >= 0 && x + side < width) best = Math.min(best, far[index + side] + 1)
    if (row < 0 || row >= far.length) return best
    best = Math.min(best, far[row] + 1)
    if (x > 0) best = Math.min(best, far[row - 1] + Math.SQRT2)
    if (x < width - 1) best = Math.min(best, far[row + 1] + Math.SQRT2)
    return best
  }
  for (let index = 0; index < far.length; index += 1) far[index] = near(index, index % width, -1)
  for (let index = far.length - 1; index >= 0; index -= 1) {
    far[index] = near(index, index % width, 1)
  }
  return far
}

const flip = (mask: Uint8Array) => mask.map((value) => 1 - value)
/** 用圆形向外扩 */
export const swell = (mask: Uint8Array, width: number, height: number, radius: number) =>
  Uint8Array.from(distances(mask, width, height), (far) => (far <= radius ? 1 : 0))

/** 先缩小再放大：比 radius 的两倍还细的部分会消失，直边不变 */
export const dropThin = (mask: Uint8Array, width: number, height: number, radius: number) =>
  swell(flip(swell(flip(mask), width, height, radius)), width, height, radius)
/** 先放大再缩小：填平边缘上的小缺口 */
export const fillNicks = (mask: Uint8Array, width: number, height: number, radius: number) =>
  flip(dropThin(flip(mask), width, height, radius))

/** 从 starts 出发，走遍满足条件的相连像素；open 的第二个参数是从哪个像素走过来的 */
export function spread(
  width: number,
  height: number,
  starts: Iterable<number>,
  open: (index: number, from: number) => boolean,
  seen: Uint8Array,
) {
  const visited: number[] = []
  for (const start of starts) {
    if (seen[start] || !open(start, start)) continue
    seen[start] = 1
    visited.push(start)
  }
  const size = width * height
  const visit = (next: number, from: number) => {
    if (seen[next] || !open(next, from)) return
    seen[next] = 1
    visited.push(next)
  }
  for (let step = 0; step < visited.length; step += 1) {
    const index = visited[step]
    const x = index % width
    if (x > 0) visit(index - 1, index)
    if (x < width - 1) visit(index + 1, index)
    if (index >= width) visit(index - width, index)
    if (index < size - width) visit(index + width, index)
  }
  return visited
}

/** 最外面一圈像素 */
export function edgePixels(width: number, height: number) {
  const edge: number[] = []
  for (let x = 0; x < width; x += 1) edge.push(x, (height - 1) * width + x)
  for (let y = 0; y < height; y += 1) edge.push(y * width, y * width + width - 1)
  return edge
}
