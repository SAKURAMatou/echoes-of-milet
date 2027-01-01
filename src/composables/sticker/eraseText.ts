/** 换字：在框里认出原来的字，用周围的颜色盖掉。只适合纯色、渐变这类平滑的背景 */

export type Rgb = [number, number, number]

/** 一块画面的像素，RGBA */
export interface PixelArea {
  data: Uint8ClampedArray
  width: number
  height: number
}

interface PixelRect {
  x: number
  y: number
  width: number
  height: number
}

export interface TextReading {
  /** 背景平滑，盖掉后看不出痕迹 */
  flat: boolean
  /** 要盖掉的像素：字和四周一圈压缩留下的淡影；长度为宽 × 高 */
  mask: Uint8Array
  /** 和背景明显不一样的像素，包括框外的边线、图案；填色时不能拿它们当背景 */
  strong: Uint8Array
  /** 字的实际范围；没认出字时为 null */
  ink: PixelRect | null
  /** 一行字有多高，竖排时为一列有多宽 */
  lineHeight: number
  lines: number
  vertical: boolean
  bold: boolean
  color: Rgb
  /** 字外面有明显的描边时才有 */
  stroke: Rgb | null
  background: Rgb
  /** 推算出的背景，每个像素三个数；背景不平滑时不可信 */
  model: Float32Array
  /** 背景本身的颗粒感，盖掉后补上同样的颗粒 */
  noise: number
  /** 字写在气泡、字幕条这样的色块上时才有 */
  panel: TextPanel | null
}

export interface TextPanel {
  /** 色块的范围；碰到画面边缘时可能还有一部分在外面 */
  rect: PixelRect
  /** 色块和它围住的字，长度为宽 × 高 */
  inside: Uint8Array
  /** 色块本身的像素 */
  ground: number[]
}

/** 背景的颜色用位置的二次式表示，直线渐变、暗角、柔光都能拟合 */
const TERMS = 6
const terms = (x: number, y: number) => [1, x, y, x * x, x * y, y * y]

/** 解线性方程组，三个颜色通道一起算；数据太少时返回 null */
function solve(matrix: number[][], targets: number[][]): number[][] | null {
  const size = matrix.length
  const rows = matrix.map((row, index) => [...row, ...targets[index]])
  for (let column = 0; column < size; column += 1) {
    let pivot = column
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row
    }
    if (Math.abs(rows[pivot][column]) < 1e-9) return null
    ;[rows[column], rows[pivot]] = [rows[pivot], rows[column]]
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue
      const factor = rows[row][column] / rows[column][column]
      for (let at = column; at < rows[row].length; at += 1) {
        rows[row][at] -= factor * rows[column][at]
      }
    }
  }
  return rows.map((row, index) => row.slice(size).map((value) => value / row[index]))
}

function median(values: number[]) {
  if (!values.length) return 0
  values.sort((a, b) => a - b)
  return values[values.length >> 1]
}

/** 最多用这么多像素来拟合，够准也不慢 */
const FIT_SAMPLES = 12_000

/** 从给定的像素里拟合背景；和多数不一致的（字、边线）自动少算 */
function fitBackground(area: PixelArea, picks: number[], linear: boolean): Float32Array | null {
  const { data, width, height } = area
  const size = linear ? 3 : TERMS
  const place = (index: number) =>
    terms((index % width) / width - 0.5, Math.floor(index / width) / height - 0.5)
  const step = Math.max(1, Math.floor(picks.length / FIT_SAMPLES))
  const samples = picks.filter((_, index) => index % step === 0)
  const middle = [0, 1, 2].map((channel) =>
    median(samples.map((index) => data[index * 4 + channel])),
  )
  let weights = middle.map((value) => [value, ...Array<number>(size - 1).fill(0)])
  const colorAt = (basis: number[], channel: number) => {
    let sum = 0
    for (let term = 0; term < size; term += 1) sum += weights[channel][term] * basis[term]
    return sum
  }
  // 开始时放宽一些，渐变两端不会被当成字；之后逐步收紧
  for (const tolerance of [48, 30, 18, 12, 10, 8]) {
    const matrix = Array.from({ length: size }, () => Array<number>(size).fill(0))
    const targets = Array.from({ length: size }, () => [0, 0, 0])
    for (const index of samples) {
      const basis = place(index)
      let off = 0
      for (let channel = 0; channel < 3; channel += 1) {
        off = Math.max(off, Math.abs(data[index * 4 + channel] - colorAt(basis, channel)))
      }
      const trust = 1 / (1 + (off / tolerance) ** 2) ** 2
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          matrix[row][column] += trust * basis[row] * basis[column]
        }
        for (let channel = 0; channel < 3; channel += 1) {
          targets[row][channel] += trust * basis[row] * data[index * 4 + channel]
        }
      }
    }
    const solved = solve(matrix, targets)
    if (!solved) return null
    weights = [0, 1, 2].map((channel) => solved.map((row) => row[channel]))
  }
  const model = new Float32Array(width * height * 3)
  for (let index = 0; index < width * height; index += 1) {
    const basis = place(index)
    for (let channel = 0; channel < 3; channel += 1) {
      model[index * 3 + channel] = colorAt(basis, channel)
    }
  }
  return model
}

function residuals({ data, width, height }: PixelArea, model: Float32Array) {
  const off = new Float32Array(width * height)
  for (let index = 0; index < off.length; index += 1) {
    for (let channel = 0; channel < 3; channel += 1) {
      off[index] = Math.max(
        off[index],
        Math.abs(data[index * 4 + channel] - model[index * 3 + channel]),
      )
    }
  }
  return off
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

/** 有字的行（或列）连成一段一段，就是一行一行的字 */
function findLines(counts: number[]): { start: number; end: number }[] {
  const runs: { start: number; end: number }[] = []
  counts.forEach((count, index) => {
    if (!count) return
    const last = runs[runs.length - 1]
    if (last && last.end === index) last.end += 1
    else runs.push({ start: index, end: index + 1 })
  })
  if (!runs.length) return []
  const tallest = Math.max(...runs.map(({ start, end }) => end - start))
  // “二”“う”的上下两部分、字母 i 的点离得很近，仍算同一行
  const merged: typeof runs = []
  for (const run of runs) {
    const last = merged[merged.length - 1]
    const joined = last && run.end - last.start
    if (last && run.start - last.end < tallest * 0.3 && joined <= tallest * 1.35) {
      last.end = run.end
    } else merged.push({ ...run })
  }
  const line = Math.max(...merged.map(({ start, end }) => end - start))
  return merged.filter(({ start, end }) => end - start >= line * 0.4)
}

/** 每个字的像素离边缘有多远，用来分清字芯和描边，也用来估算笔画粗细 */
function depths(mask: Uint8Array, width: number, height: number) {
  const depth = new Int32Array(mask.length)
  for (let pass = 0; pass < 2; pass += 1) {
    for (let step = 0; step < mask.length; step += 1) {
      const index = pass ? mask.length - 1 - step : step
      if (!mask[index]) continue
      const [x, y] = [index % width, Math.floor(index / width)]
      const side = pass ? 1 : -1
      const beside = x + side >= 0 && x + side < width ? depth[index + side] : 0
      const above = y + side >= 0 && y + side < height ? depth[index + side * width] : 0
      const near = Math.min(beside, above) + 1
      depth[index] = pass ? Math.min(depth[index], near) : near
    }
  }
  return depth
}

const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** 颜色离 from–to 这条线多远；两种颜色之间的过渡色都在线上 */
function offLine(color: Rgb, from: Rgb, to: Rgb) {
  const along = to.map((value, channel) => value - from[channel])
  const length = along.reduce((sum, value) => sum + value * value, 0)
  if (!length) return distance(color, from)
  const dot = along.reduce((sum, value, i) => sum + value * (color[i] - from[i]), 0)
  const at = Math.min(1, Math.max(0, dot / length))
  return distance(color, from.map((value, i) => value + along[i] * at) as Rgb)
}

/** 字的颜色；有描边时把描边和字芯分开 */
function readColors(area: PixelArea, strong: Uint8Array, depth: Int32Array, background: Rgb) {
  const { data } = area
  const picks: number[] = []
  for (let index = 0; index < strong.length; index += 1) if (strong[index]) picks.push(index)
  const colorOf = (index: number): Rgb => [
    data[index * 4],
    data[index * 4 + 1],
    data[index * 4 + 2],
  ]
  const middle = (list: number[]): Rgb =>
    [0, 1, 2].map((channel) => median(list.map((index) => data[index * 4 + channel]))) as Rgb
  // 离背景色最远的一批像素不含边缘的过渡色
  const far = picks
    .map((index) => ({ index, off: distance(colorOf(index), background) }))
    .sort((a, b) => b.off - a.off)
  const first = middle(far.slice(0, Math.max(1, Math.ceil(far.length * 0.3))).map((p) => p.index))
  const others = picks.filter(
    (index) =>
      distance(colorOf(index), first) > 70 && offLine(colorOf(index), background, first) > 45,
  )
  if (others.length < picks.length * 0.15) return { color: first, stroke: null }
  const second = middle(others)
  const rest = picks.filter((index) => distance(colorOf(index), first) < 45)
  const mean = (list: number[]) =>
    list.reduce((sum, index) => sum + depth[index], 0) / Math.max(1, list.length)
  // 字芯在里面，离边缘更远
  return mean(rest) >= mean(others)
    ? { color: first, stroke: second }
    : { color: second, stroke: first }
}

/** 和色块颜色差这么多以内都算同一种颜色 */
const PANEL_TOLERANCE = 12
/** 差这么多以内仍可能是色块上的压缩杂色 */
const PANEL_HALO = 40

/** 框里最多的几种颜色，彼此有明显差别 */
function commonColors({ data, width }: PixelArea, box: PixelRect): Rgb[] {
  const bins = new Map<number, { count: number; sum: Rgb }>()
  for (let y = box.y; y < box.y + box.height; y += 1) {
    for (let x = box.x; x < box.x + box.width; x += 1) {
      const at = (y * width + x) * 4
      const key = ((data[at] >> 3) << 10) | ((data[at + 1] >> 3) << 5) | (data[at + 2] >> 3)
      let bin = bins.get(key)
      if (!bin) bins.set(key, (bin = { count: 0, sum: [0, 0, 0] }))
      bin.count += 1
      for (let c = 0; c < 3; c += 1) bin.sum[c] += data[at + c]
    }
  }
  const colors: Rgb[] = []
  for (const { count, sum } of [...bins.values()].sort((m, n) => n.count - m.count).slice(0, 12)) {
    const color = sum.map((value) => value / count) as Rgb
    const known = colors.some((other) =>
      other.every((value, c) => Math.abs(value - color[c]) <= PANEL_TOLERANCE),
    )
    if (!known) colors.push(color)
    if (colors.length === 3) break
  }
  return colors
}

/** 从 starts 出发，走遍满足条件的相连像素 */
function spread(
  { width, height }: PixelArea,
  starts: number[],
  open: (index: number) => boolean,
  seen: Uint8Array,
) {
  const visited: number[] = []
  for (const start of starts) {
    if (seen[start] || !open(start)) continue
    seen[start] = 1
    visited.push(start)
  }
  for (const index of visited) {
    const x = index % width
    for (const next of [
      x > 0 ? index - 1 : -1,
      x < width - 1 ? index + 1 : -1,
      index - width,
      index + width,
    ]) {
      if (next < 0 || next >= width * height || seen[next] || !open(next)) continue
      seen[next] = 1
      visited.push(next)
    }
  }
  return visited
}

/** 以 base 为底色的色块；和外面没有清楚的界线时返回 null */
function panelOf(area: PixelArea, box: PixelRect, base: Rgb) {
  const { data, width, height } = area
  const offBase = (index: number) =>
    Math.max(...base.map((value, c) => Math.abs(data[index * 4 + c] - value)))
  const seen = new Uint8Array(width * height)
  let ground: number[] = []
  for (let index = 0; index < seen.length; index += 1) {
    if (seen[index]) continue
    const part = spread(area, [index], (at) => offBase(at) <= PANEL_TOLERANCE, seen)
    if (part.length > ground.length) ground = part
  }
  if (ground.length < box.width * box.height * 0.08) return null
  const solid = new Uint8Array(width * height)
  for (const index of ground) solid[index] = 1

  // 从四边走进来能到的都在色块外面；到不了的是色块围住的字
  const border: number[] = []
  for (let x = 0; x < width; x += 1) border.push(x, (height - 1) * width + x)
  for (let y = 0; y < height; y += 1) border.push(y * width, y * width + width - 1)
  const outside = new Uint8Array(width * height)
  if (!spread(area, border, (index) => !solid[index], outside).length) return null

  // 界线两侧颜色相差明显才是色块；渐变里的颜色是慢慢变的
  const jumps: number[] = []
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (const index of ground) {
    const [x, y] = [index % width, Math.floor(index / width)]
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [fx, fy, bx, by] = [x + dx * 3, y + dy * 3, x - dx, y - dy]
      if (Math.min(fx, fy, bx, by) < 0 || Math.max(fx, bx) >= width) continue
      if (Math.max(fy, by) >= height || !outside[index + dx + dy * width]) continue
      const [far, back] = [(fy * width + fx) * 4, (by * width + bx) * 4]
      jumps.push(Math.max(...[0, 1, 2].map((c) => Math.abs(data[far + c] - data[back + c]))))
    }
  }
  if (jumps.length < 8 || median(jumps) < 8) return null

  // 色块围住了多少别的颜色，以及底色占整块的比例
  let [held, plain] = [0, 0]
  for (let index = 0; index < outside.length; index += 1) {
    if (outside[index]) continue
    if (offBase(index) > PANEL_HALO) held += 1
    else plain += 1
  }
  const rect = { x: left, y: top, width: right - left, height: bottom - top }
  return {
    panel: { rect, inside: outside.map((value) => 1 - value), ground },
    large: ground.length >= box.width * box.height * 0.3,
    // “国”“口”这样的字也围着一块地方，但笔画占不到这么多
    framed: held > ground.length * 0.005 && plain >= rect.width * rect.height * 0.58,
  }
}

/**
 * 找出字下面的色块，例如聊天气泡、字幕条。气泡的留白很窄，框稍大就会越过边缘，
 * 认出色块后就只处理里面的字。一层套一层时取最里面、确实围着字的那层。
 * 整片都是同一种背景、渐变或花纹时返回 null
 */
function findPanel(area: PixelArea, box: PixelRect): TextPanel | null {
  const [first, ...rest] = commonColors(area, box).map((color) => panelOf(area, box, color))
  const areaOf = ({ panel }: typeof first) => panel.rect.width * panel.rect.height
  const framed = [first, ...rest]
    .filter((found) => found?.framed)
    .sort((m, n) => areaOf(m) - areaOf(n))
  return (framed[0] ?? (first?.large ? first : null))?.panel ?? null
}

/** 一行字的笔画高度占字号的比例 */
const INK_RATIO = 0.98
/** 描边让笔画高度多出来的部分 */
const STROKE_RATIO = 0.88
/** JPEG 以 8 个像素为一格压缩，字的淡影最多扩散这么远 */
const HALO = 8

/**
 * 认出 box 里的字。area 要比 box 大一圈，外圈的像素用来判断背景。
 * 认的是“和平滑背景不一样的像素”，不识别内容
 */
export function readText(area: PixelArea, box: PixelRect): TextReading {
  const { data, width, height } = area
  const inBox = (x: number, y: number) =>
    x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height
  const panel = findPanel(area, box)
  const ring: number[] = []
  const all: number[] = []
  for (let index = 0; index < width * height; index += 1) {
    if (panel && !panel.inside[index]) continue
    all.push(index)
    if (!inBox(index % width, Math.floor(index / width))) ring.push(index)
  }
  // 框贴着画面边缘时外圈可能不够，改用整块
  const around = panel?.ground ?? (ring.length >= 40 ? ring : all)
  const rough = fitBackground(area, around, true)
  const model =
    (rough &&
      fitBackground(
        area,
        (() => {
          const off = residuals(area, rough)
          const near = all.filter((index) => off[index] < 32)
          return near.length > all.length * 0.3 ? near : around
        })(),
        false,
      )) ??
    rough ??
    new Float32Array(width * height * 3)
  const off = residuals(area, model)

  const edge = around.map((index) => off[index])
  const quiet = median(edge.filter((value) => value < 24))
  const noise = Math.min(12, quiet * 1.2)
  const flat = edge.filter((value) => value < 24).length >= edge.length * 0.85 && quiet < 8
  const background = [0, 1, 2].map((channel) =>
    median(around.map((index) => data[index * 4 + channel])),
  ) as Rgb

  const threshold = Math.min(44, Math.max(20, quiet * 5))
  // 色块外面的像素一律不碰，也不拿来填色
  const strong = panel ? panel.inside.map((value) => 1 - value) : new Uint8Array(width * height)
  const inside: number[] = []
  for (const index of all) {
    if (off[index] <= threshold) continue
    strong[index] = 1
    if (inBox(index % width, Math.floor(index / width))) inside.push(index)
  }
  // 量字的大小时用更严的标准，虚边和压缩的淡影不算
  const contrast = inside.map((index) => off[index]).sort((x, y) => x - y)
  const firm = Math.max(threshold, (contrast[Math.floor(contrast.length * 0.9)] ?? 0) * 0.45)
  const letters = new Uint8Array(width * height)
  const rows = Array<number>(height).fill(0)
  const columns = Array<number>(width).fill(0)
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (const index of inside) {
    if (off[index] <= firm) continue
    const [x, y] = [index % width, Math.floor(index / width)]
    letters[index] = 1
    rows[y] += 1
    columns[x] += 1
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
  }
  const ink = right > left ? { x: left, y: top, width: right - left, height: bottom - top } : null
  // 又窄又高的一条是竖排
  const vertical = Boolean(ink && ink.height > ink.width * 2.2)
  const lines = findLines(vertical ? columns : rows)
  const lineInk = Math.max(0, ...lines.map(({ start, end }) => end - start))

  const depth = depths(letters, width, height)
  const { color, stroke } = ink
    ? readColors(area, letters, depth, background)
    : { color: [26, 44, 80] as Rgb, stroke: null }
  // 笔画的平均粗细：像素到边缘的平均距离约为粗细的四分之一
  let [sum, count] = [0, 0]
  for (let index = 0; index < letters.length; index += 1) {
    if (!letters[index]) continue
    sum += depth[index]
    count += 1
  }
  const thickness = count ? ((sum / count - 0.5) * 4) / Math.max(1, lineInk) : 0

  // 平滑的背景填得准，多盖一圈把淡影一起去掉；复杂的背景只盖字本身
  const reach = Math.max(1, Math.round(lineInk * 0.05)) + (flat ? HALO : 1)
  const core = new Uint8Array(width * height)
  // 框画得紧时字会露出一点在外面，顺着连在一起的像素补上
  const slack = Math.round(lineInk * 0.12) + 2
  const queue = [...inside]
  for (const index of queue) core[index] = 1
  while (queue.length) {
    const index = queue.pop()!
    const [x, y] = [index % width, Math.floor(index / width)]
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      const next = ny * width + nx
      const near =
        nx >= Math.max(0, box.x - slack) &&
        nx < Math.min(width, box.x + box.width + slack) &&
        ny >= Math.max(0, box.y - slack) &&
        ny < Math.min(height, box.y + box.height + slack)
      if (!near || !strong[next] || core[next]) continue
      core[next] = 1
      queue.push(next)
    }
  }
  const mask = dilate(core, width, height, reach)
  for (let index = 0; index < mask.length; index += 1) {
    if (strong[index] && !core[index]) mask[index] = 0
  }
  return {
    flat,
    mask,
    strong,
    ink,
    lineHeight: (lineInk / INK_RATIO) * (stroke ? STROKE_RATIO : 1),
    lines: Math.max(1, lines.length),
    vertical,
    // 字越小，虚边占的比例越大
    bold: thickness > 0.1 + 0.5 / Math.max(1, lineInk),
    color,
    stroke,
    background,
    model,
    noise,
    panel,
  }
}

/** 把空缺处填成四周颜色的平滑过渡：先在缩小的图上填，再逐级放大修正 */
function fillSmooth(values: Float32Array, holes: Uint8Array, width: number, height: number) {
  if (!holes.includes(1)) return
  if (Math.min(width, height) > 4) {
    const [w, h] = [Math.ceil(width / 2), Math.ceil(height / 2)]
    const small = new Float32Array(w * h * 3)
    const known = new Float32Array(w * h)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x
        if (holes[index]) continue
        const target = (y >> 1) * w + (x >> 1)
        known[target] += 1
        for (let c = 0; c < 3; c += 1) small[target * 3 + c] += values[index * 3 + c]
      }
    }
    const rest = new Uint8Array(w * h)
    for (let index = 0; index < rest.length; index += 1) {
      if (!known[index]) rest[index] = 1
      else for (let c = 0; c < 3; c += 1) small[index * 3 + c] /= known[index]
    }
    // 全是空缺时无从填起，保持给定的初值
    if (rest.includes(0)) fillSmooth(small, rest, w, h)
    for (let index = 0; index < holes.length; index += 1) {
      if (!holes[index]) continue
      const target = (Math.floor(index / width) >> 1) * w + (index % width >> 1)
      for (let c = 0; c < 3; c += 1) values[index * 3 + c] = small[target * 3 + c]
    }
  } else {
    // 最小的一级直接取平均当起点
    const mean = [0, 0, 0]
    let count = 0
    for (let index = 0; index < holes.length; index += 1) {
      if (holes[index]) continue
      count += 1
      for (let c = 0; c < 3; c += 1) mean[c] += values[index * 3 + c]
    }
    for (let index = 0; index < holes.length && count; index += 1) {
      if (holes[index]) for (let c = 0; c < 3; c += 1) values[index * 3 + c] = mean[c] / count
    }
  }
  const spots: number[] = []
  for (let index = 0; index < holes.length; index += 1) if (holes[index]) spots.push(index)
  // 起点已经很接近，大块的地方少修几遍，不让页面卡住
  const rounds = spots.length > 150_000 ? 6 : 24
  for (let round = 0; round < rounds; round += 1) {
    for (const index of spots) {
      const [x, y] = [index % width, Math.floor(index / width)]
      const a = x > 0 ? index - 1 : index + 1
      const b = x < width - 1 ? index + 1 : index - 1
      const e = y > 0 ? index - width : index + width
      const f = y < height - 1 ? index + width : index - width
      for (let c = 0; c < 3; c += 1) {
        values[index * 3 + c] =
          (values[a * 3 + c] + values[b * 3 + c] + values[e * 3 + c] + values[f * 3 + c]) / 4
      }
    }
  }
}

/** 固定的伪随机颗粒，同一块画面每次结果一样 */
function grains() {
  let state = 20270101
  const next = () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state / 0x7fffffff
  }
  return () => next() + next() + next() - 1.5
}

/**
 * 盖掉 mask 里的像素，返回新的一块画面。
 * 背景平滑时以推算的背景为底，只填它和四周的差别，渐变可以原样接上
 */
export function coverPixels(
  area: PixelArea,
  mask: Uint8Array,
  { model, flat, noise, strong }: Pick<TextReading, 'model' | 'flat' | 'noise' | 'strong'>,
): PixelArea {
  const { width, height } = area
  const values = new Float32Array(width * height * 3)
  for (let index = 0; index < width * height; index += 1) {
    for (let c = 0; c < 3; c += 1) {
      values[index * 3 + c] = area.data[index * 4 + c] - (flat ? model[index * 3 + c] : 0)
    }
  }
  // 旁边的边线、图案不参与填色，否则颜色会渗进来
  const holes = flat ? mask.map((hole, index) => hole | strong[index]) : mask
  // 四周没有可以参考的像素时，直接用推算的背景
  if (flat) {
    for (let index = 0; index < holes.length; index += 1) {
      if (holes[index]) values.fill(0, index * 3, index * 3 + 3)
    }
  }
  fillSmooth(values, holes, width, height)
  const data = new Uint8ClampedArray(area.data)
  const grain = grains()
  for (let index = 0; index < mask.length; index += 1) {
    if (!mask[index]) continue
    const speck = noise > 1 ? grain() * noise * 1.6 : 0
    for (let c = 0; c < 3; c += 1) {
      data[index * 4 + c] = values[index * 3 + c] + (flat ? model[index * 3 + c] : 0) + speck
    }
  }
  return { data, width, height }
}

/** 整块都盖掉时用的遮罩；四周要留出没盖的像素，碰到画面边缘除外 */
export function boxMask(area: PixelArea, box: PixelRect, panel: TextPanel | null = null) {
  const mask = new Uint8Array(area.width * area.height)
  for (let y = box.y; y < box.y + box.height; y += 1) {
    mask.fill(1, y * area.width + box.x, y * area.width + box.x + box.width)
  }
  return panel ? mask.map((value, index) => value & panel.inside[index]) : mask
}

export const toHex = (color: Rgb) =>
  `#${color.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`
