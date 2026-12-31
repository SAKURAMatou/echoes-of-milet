import { hexToRgb, luminance, toGamma, toLinear, type Rgb } from '../stageColor'
import type { TimelineStageTheme } from '../timelineStages'

export type { Rgb }
type Ctx = CanvasRenderingContext2D

/** 固定的伪随机数：同一个编号每次得到同样的结果，滚回来时树和路灯还在原处 */
export function random(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** 平滑的一维噪声，0–1 */
export function noise(x: number, seed = 0) {
  const cell = Math.floor(x)
  const t = x - cell
  const s = t * t * (3 - 2 * t)
  return random(cell + seed * 57) * (1 - s) + random(cell + 1 + seed * 57) * s
}

export const fractal = (x: number, seed = 0) =>
  noise(x, seed) * 0.58 + noise(x * 2.13, seed + 1) * 0.28 + noise(x * 4.41, seed + 2) * 0.14

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export const rgb = hexToRgb

export const css = (color: Rgb, alpha = 1) =>
  `rgba(${color.map((value) => Math.round(clamp01(value) * 255)).join(',')},${alpha})`

/**
 * 场景里的每个颜色都要经过 tone()：日期和标题直接压在画面上，所以浅色阶段的画面不能暗过
 * 某个亮度，深色阶段不能亮过某个亮度。这样任何配色配任何场景，文字都看得清。
 */
export function createTones(theme: TimelineStageTheme) {
  const dark = theme.mode === 'dark'
  const texts = [
    [luminance(rgb(theme.date)), 4.6],
    [luminance(rgb(theme.title)), 4.6],
    [luminance(rgb(theme.axis)), 3.1],
  ]
  // 文字颜色和 mode 对不上时会超出 0–1，画面退成全黑或全白
  const limit = clamp01(
    dark
      ? Math.min(...texts.map(([value, ratio]) => (value + 0.05) / ratio - 0.05))
      : Math.max(...texts.map(([value, ratio]) => (value + 0.05) * ratio - 0.05)),
  )

  // 深色阶段从底色里最亮的一段开始压缩，不直接截断：否则树、海、云会变成同一个亮度
  const knee = Math.min(limit, Math.max(...theme.bg.map((hex) => luminance(rgb(hex)))))
  const compress = (value: number) => {
    const excess = value - knee
    return knee + (limit - knee) * (excess / (excess + 0.2))
  }

  const tone = (color: Rgb): Rgb => {
    const value = luminance(color)
    if (dark ? value <= knee : value >= limit) return color
    // 深色阶段整体压暗，浅色阶段往白色靠，都保持原来的色相
    const fit = dark
      ? (channel: number) => toLinear(channel) * (compress(value) / value)
      : (channel: number) => {
          const lift = clamp01((limit - value) / (1 - value))
          return toLinear(channel) * (1 - lift) + lift
        }
    return [toGamma(fit(color[0])), toGamma(fit(color[1])), toGamma(fit(color[2]))]
  }
  const [top, middle, bottom] = theme.bg.map((hex) => tone(rgb(hex)))
  return {
    dark,
    tone,
    top,
    middle,
    bottom,
    axis: rgb(theme.axis),
    title: rgb(theme.title),
    /** 从近到远的一组颜色，远处融进空气里 */
    ramp: (near: Rgb, far: Rgb, steps = 16) =>
      Array.from({ length: steps }, (_, index) => css(tone(mix(near, far, index / (steps - 1))))),
  }
}
export type Tones = ReturnType<typeof createTones>

export function verticalGradient(ctx: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1)
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color))
  return gradient
}

/** 柔和的光斑或云雾，可以压扁 */
export function glow(
  ctx: Ctx,
  x: number,
  y: number,
  radius: number,
  color: Rgb,
  alpha: number,
  flatten = 1,
) {
  if (radius <= 0) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, flatten)
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  gradient.addColorStop(0, css(color, alpha))
  gradient.addColorStop(0.45, css(color, alpha * 0.45))
  gradient.addColorStop(1, css(color, 0))
  ctx.fillStyle = gradient
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  ctx.restore()
}

/** 一条山脊：peaks 越大起伏越密，sharp 越大山峰越尖 */
export function ridge(
  ctx: Ctx,
  options: {
    width: number
    base: number
    height: number
    peaks: number
    seed: number
    sharp?: number
    fill: string | CanvasGradient
    /** 按横向位置（0–1）调整高度，用来让两侧高中间低 */
    shape?: (u: number) => number
    /** 山脚向下填充到这里，默认就是 base */
    bottom?: number
  },
) {
  const { width, base, height, peaks, seed, sharp = 1, fill, shape, bottom = base } = options
  const steps = Math.ceil(width / 5)
  ctx.beginPath()
  ctx.moveTo(0, bottom)
  for (let index = 0; index <= steps; index += 1) {
    const u = index / steps
    const rise = Math.pow(fractal(u * peaks, seed), sharp)
    ctx.lineTo(u * width, base - height * rise * (shape ? shape(u) : 1))
  }
  ctx.lineTo(width, bottom)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

/** 一团团叠起来的云 */
export function cloud(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  color: Rgb,
  alpha: number,
  seed: number,
) {
  for (let index = 0; index < 9; index += 1) {
    const spread = (index / 8 - 0.5) * 2
    glow(
      ctx,
      x + spread * size + (random(seed + index) - 0.5) * size * 0.2,
      y - (1 - spread * spread) * size * 0.13 * (0.5 + random(seed + index * 3)),
      size * (0.24 + 0.2 * random(seed + index * 7)),
      color,
      alpha,
      0.42,
    )
  }
}

/** 在单独的小画布上画好的图案，滚动时只需要贴上去 */
export function sprite(width: number, height: number, paint: (ctx: Ctx) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const ctx = canvas.getContext('2d')
  if (ctx) paint(ctx)
  return canvas
}
