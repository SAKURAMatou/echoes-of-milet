import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { createRandom } from './random'
import type { PatternId } from './types'

export interface PatternInk {
  main: string
  accent: string
}

interface Brush {
  context: CanvasRenderingContext2D
  width: number
  height: number
  /** 线条粗细和间距的倍数 */
  scale: number
  /** 成品像素是设计尺寸的几倍，印刷时用；图案本身不变 */
  sharp: number
  ink: PatternInk
  random: () => number
}

/** 平滑的二维噪声，0 到 1 */
function createNoise(random: () => number) {
  const grid = Array.from({ length: 256 }, random)
  const at = (x: number, y: number) => grid[(x & 15) + (y & 15) * 16]
  const fade = (t: number) => t * t * (3 - 2 * t)
  return (x: number, y: number) => {
    const [left, top] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [fade(x - left), fade(y - top)]
    const upper = at(left, top) * (1 - u) + at(left + 1, top) * u
    const lower = at(left, top + 1) * (1 - u) + at(left + 1, top + 1) * u
    return upper * (1 - v) + lower * v
  }
}

/** 回声：几个声源发出的同心圆互相交错 */
function drawEcho({ context, width, height, scale, ink, random }: Brush) {
  const sources = 2 + Math.floor(random() * 3)
  for (let source = 0; source < sources; source += 1) {
    const [x, y] = [random() * width, random() * height]
    const gap = (13 + random() * 16) * scale
    const reach = (0.35 + random() * 0.75) * height
    let radius = gap
    for (let ring = 0; radius < reach; ring += 1) {
      const strong = ring % 6 === 3
      context.strokeStyle = strong ? ink.accent : ink.main
      context.lineWidth = (strong ? 4.2 : 1.6 + random() * 1.2) * scale
      context.globalAlpha = 0.95 * (1 - (radius / reach) ** 2)
      context.beginPath()
      context.arc(x, y, radius, 0, Math.PI * 2)
      context.stroke()
      radius += gap * (1 + ring * 0.018)
    }
  }
}

/** 星图：大小不一的星，近的几颗连成星座 */
function drawStars({ context, width, height, scale, ink, random }: Brush) {
  const count = Math.round((width * height) / (5200 * scale * scale))
  const stars = Array.from({ length: count }, () => ({
    x: random() * width,
    y: random() * height,
    size: random(),
  }))
  context.strokeStyle = ink.main
  context.lineWidth = 1.5 * scale
  context.globalAlpha = 0.75
  stars.forEach((star, index) => {
    if (random() >= 0.5) return
    const distance = (other: (typeof stars)[number]) =>
      Math.hypot(star.x - other.x, star.y - other.y)
    const [near] = stars.slice(index + 1).sort((a, b) => distance(a) - distance(b))
    if (!near || distance(near) > 105 * scale) return
    context.beginPath()
    context.moveTo(star.x, star.y)
    context.lineTo(near.x, near.y)
    context.stroke()
  })
  context.globalAlpha = 1
  for (const { x, y, size } of stars) {
    context.fillStyle = size > 0.8 ? ink.accent : ink.main
    context.beginPath()
    if (size > 0.8) {
      const radius = (size > 0.93 ? 12 : 6) * scale
      for (let point = 0; point < 8; point += 1) {
        const angle = (point * Math.PI) / 4
        const reach = point % 2 ? radius * 0.26 : radius * 1.35
        context.lineTo(x + Math.sin(angle) * reach, y - Math.cos(angle) * reach)
      }
    } else context.arc(x, y, (1.8 + size * 2) * scale, 0, Math.PI * 2)
    context.fill()
  }
}

function readColor(color: string) {
  const context = context2d(createCanvas(1, 1))
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  return context.getImageData(0, 0, 1, 1).data
}

/** 等高线：一片随机起伏的地形 */
function drawContour({ context, width, height, scale, sharp, ink, random }: Brush) {
  const noise = createNoise(random)
  const zoom = ((2.2 + random() * 2) * scale) / width
  const levels = 9 + Math.floor(random() * 6)
  // 按一半大小计算，再放大画上去
  const canvas = createCanvas((width / 2) * sharp, (height / 2) * sharp)
  const { width: columns, height: rows } = canvas
  const ground = new Float32Array((columns + 1) * (rows + 1))
  for (let y = 0; y <= rows; y += 1) {
    for (let x = 0; x <= columns; x += 1) {
      const [u, v] = [((x * 2) / sharp) * zoom, ((y * 2) / sharp) * zoom]
      ground[y * (columns + 1) + x] =
        (noise(u, v) * 0.7 + noise(u * 2.3 + 7, v * 2.3 + 3) * 0.3) * levels
    }
  }
  const target = context2d(canvas)
  const image = target.createImageData(columns, rows)
  const [main, accent] = [readColor(ink.main), readColor(ink.accent)]
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const i = y * (columns + 1) + x
      const value = ground[i]
      const slope = Math.hypot(ground[i + 1] - value, ground[i + columns + 1] - value) + 0.0001
      const level = Math.round(value)
      const strong = level % 4 === 0
      const distance = Math.abs(value - level) / slope
      const alpha = Math.min(1, Math.max(0, (strong ? 1.5 : 0.8) * scale * sharp + 0.5 - distance))
      const color = strong ? accent : main
      const p = (y * columns + x) * 4
      image.data[p] = color[0]
      image.data[p + 1] = color[1]
      image.data[p + 2] = color[2]
      image.data[p + 3] = alpha * 255
    }
  }
  target.putImageData(image, 0, 0)
  context.imageSmoothingQuality = 'high'
  context.drawImage(canvas, 0, 0, width, height)
}

/** 声波：一行行波形，有一段突然变得激烈 */
function drawWave({ context, width, height, scale, ink, random }: Brush) {
  const noise = createNoise(random)
  const gap = (17 + random() * 9) * scale
  const drift = 0.5 + random() * 2
  const peak = random()
  const spread = 0.1 + random() * 0.16
  context.globalAlpha = 0.95
  for (let row = 0; row * gap < height + gap * 5; row += 1) {
    const strong = row % 5 === 2
    context.strokeStyle = strong ? ink.accent : ink.main
    context.lineWidth = (strong ? 3.6 : 1.8) * scale
    context.beginPath()
    const center = peak + 0.16 * Math.sin(row * drift * 0.35)
    for (let x = -4; x <= width + 4; x += 4) {
      const loud = Math.exp(-(((x / width - center) / spread) ** 2)) + 0.14
      const lift = (noise(x / (15 * scale) + 40, row * 1.7) - 0.35) * loud * gap * 3.6
      context.lineTo(x, (row - 1) * gap - lift)
    }
    context.stroke()
  }
}

const PAINTERS: Record<PatternId, (brush: Brush) => void> = {
  echo: drawEcho,
  stars: drawStars,
  contour: drawContour,
  wave: drawWave,
}

/** 画在透明底上的花纹；种子相同，画出来就相同 */
export function paintPattern(
  id: PatternId,
  seed: number,
  width: number,
  height: number,
  scale: number,
  ink: PatternInk,
  sharp = 1,
) {
  const canvas = createCanvas(width * sharp, height * sharp)
  const context = context2d(canvas)
  context.scale(sharp, sharp)
  context.lineCap = context.lineJoin = 'round'
  PAINTERS[id]({ context, width, height, scale, sharp, ink, random: createRandom(seed) })
  return canvas
}
