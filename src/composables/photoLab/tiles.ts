/** 大图切成有重叠的小块逐块处理，再把接缝融合起来。只做数值计算，方便单独测试。 */

export interface Picture {
  width: number
  height: number
  /** RGBA，每个像素 4 个字节 */
  data: Uint8ClampedArray
}

/** 一条边上每一块的起点：首尾贴边，中间均匀分布，相邻两块至少重叠 overlap */
export function tileStarts(length: number, tile: number, overlap: number) {
  if (length <= tile) return [0]
  const count = Math.ceil((length - overlap) / (tile - overlap))
  return Array.from({ length: count }, (_, index) =>
    Math.round((index * (length - tile)) / (count - 1)),
  )
}

/** 超出图片的位置按镜像取，小图也能凑满一块 */
export function mirror(index: number, length: number) {
  if (length === 1) return 0
  const period = (length - 1) * 2
  const position = ((index % period) + period) % period
  return position < length ? position : period - position
}

/** 取出一块，按模型要求排成 [R…, G…, B…]，数值 0–1 */
export function readTile(source: Picture, left: number, top: number, tile: number) {
  const area = tile * tile
  const output = new Float32Array(area * 3)
  for (let y = 0; y < tile; y += 1) {
    const row = mirror(top + y, source.height) * source.width
    for (let x = 0; x < tile; x += 1) {
      const from = (row + mirror(left + x, source.width)) * 4
      const to = y * tile + x
      output[to] = source.data[from] / 255
      output[area + to] = source.data[from + 1] / 255
      output[area * 2 + to] = source.data[from + 2] / 255
    }
  }
  return output
}

/**
 * 修复只改细节，整块的平均颜色不会明显变化；变化大说明算错了（例如显卡半精度溢出）。
 * 返回红绿蓝里差得最多的一个，数值 0–1。
 */
export function colorShift(input: Float32Array, output: Float32Array) {
  const mean = (data: Float32Array, channel: number) => {
    const area = data.length / 3
    let sum = 0
    for (let i = channel * area; i < (channel + 1) * area; i += 1) sum += data[i]
    return sum / area
  }
  return Math.max(
    ...[0, 1, 2].map((channel) => Math.abs(mean(output, channel) - mean(input, channel))),
  )
}

/** 模型固定放大 4 倍；需要的倍数更小时，在块内取平均缩回来 */
export function shrinkTile(tile: Float32Array, edge: number, factor: number) {
  if (factor === 1) return tile
  const size = edge / factor
  const output = new Float32Array(size * size * 3)
  for (let channel = 0; channel < 3; channel += 1) {
    const base = channel * edge * edge
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0
        for (let dy = 0; dy < factor; dy += 1) {
          const row = base + (y * factor + dy) * edge + x * factor
          for (let dx = 0; dx < factor; dx += 1) sum += tile[row + dx]
        }
        output[channel * size * size + y * size + x] = sum / (factor * factor)
      }
    }
  }
  return output
}

/**
 * 与前一块重叠的部分，新的一块占多少。
 * 两块各自最靠边的四分之一不用（模型在边缘看不到外面，效果差），中间一半平滑过渡。
 */
export function blendRamp(distance: number, overlap: number) {
  if (overlap <= 0) return 1
  return Math.min(1, Math.max(0, ((distance + 0.5) / overlap - 0.25) * 2))
}

/** 按比例盖到已有的颜色上；share 是新颜色占的份量 */
function mixPixel(
  target: Uint8ClampedArray,
  to: number,
  share: number,
  red: number,
  green: number,
  blue: number,
) {
  const keep = 1 - share
  target[to] = keep ? target[to] * keep + red * share : red
  target[to + 1] = keep ? target[to + 1] * keep + green * share : green
  target[to + 2] = keep ? target[to + 2] * keep + blue * share : blue
  target[to + 3] = 255
}

/** 把一块接到这一行的右边 */
function joinTile(strip: Picture, tile: Float32Array, edge: number, left: number, overlap: number) {
  const area = edge * edge
  const width = Math.min(edge, strip.width - left)
  for (let x = 0; x < width; x += 1) {
    const share = blendRamp(x, overlap)
    if (share === 0) continue
    for (let y = 0; y < strip.height; y += 1) {
      const from = y * edge + x
      const to = (y * strip.width + left + x) * 4
      mixPixel(
        strip.data,
        to,
        share,
        tile[from] * 255,
        tile[area + from] * 255,
        tile[area * 2 + from] * 255,
      )
    }
  }
}

/** 把拼好的一行接到结果的下边 */
function joinStrip(target: Picture, strip: Picture, top: number, overlap: number) {
  const rowBytes = target.width * 4
  const { data } = strip
  for (let y = 0; y < strip.height; y += 1) {
    const share = blendRamp(y, overlap)
    if (share === 0) continue
    const from = y * rowBytes
    const to = (top + y) * rowBytes
    if (share === 1) {
      target.data.set(data.subarray(from, from + rowBytes), to)
      continue
    }
    for (let i = 0; i < rowBytes; i += 4) {
      mixPixel(target.data, to + i, share, data[from + i], data[from + i + 1], data[from + i + 2])
    }
  }
}

export interface TileOptions {
  tile: number
  overlap: number
  /** 模型本身放大几倍 */
  modelScale: number
  /** 最后需要几倍，不能大于 modelScale */
  scale: number
}

export async function processTiles(
  source: Picture,
  { tile, overlap, modelScale, scale }: TileOptions,
  run: (input: Float32Array, tile: number) => Promise<Float32Array>,
  onTile: (done: number, total: number) => void = () => {},
): Promise<Picture> {
  const columns = tileStarts(source.width, tile, overlap)
  const rows = tileStarts(source.height, tile, overlap)
  const width = source.width * scale
  const height = source.height * scale
  const target: Picture = { width, height, data: new Uint8ClampedArray(width * height * 4) }
  const gap = (starts: number[], index: number) =>
    index ? (starts[index - 1] + tile - starts[index]) * scale : 0
  const edge = tile * scale
  let done = 0
  for (const [row, top] of rows.entries()) {
    // 先把一行拼完整再和上一行融合；四块交汇的地方逐块融合的话，会留下某一块边缘的误差
    const stripHeight = Math.min(edge, height - top * scale)
    const strip: Picture = {
      width,
      height: stripHeight,
      data: new Uint8ClampedArray(width * stripHeight * 4),
    }
    for (const [column, left] of columns.entries()) {
      const output = await run(readTile(source, left, top, tile), tile)
      const result = shrinkTile(output, tile * modelScale, modelScale / scale)
      joinTile(strip, result, edge, left * scale, gap(columns, column))
      done += 1
      onTile(done, columns.length * rows.length)
    }
    joinStrip(target, strip, top * scale, gap(rows, row))
  }
  return target
}
