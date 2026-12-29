import { createRandom } from './random'

/** 色相（弧度）和鲜艳程度，OKLCH 色彩空间 */
export interface Tone {
  hue: number
  chroma: number
}

export interface PhotoPalette {
  main: Tone
  /** 和主色明显不同的点缀色 */
  second: Tone
}

const TURN = Math.PI * 2
const HUE_BINS = 24
/** 照片接近黑白时用的默认色：网站的蓝绿 */
const NEUTRAL: Tone = { hue: 3.9, chroma: 0.05 }

const toLinear = (value: number) => {
  const v = value / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const toByte = (value: number) => {
  const v = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
  return Math.round(255 * Math.min(1, Math.max(0, v)))
}

function toOklab(red: number, green: number, blue: number) {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function oklch(lightness: number, chroma: number, hue: number, alpha = 1) {
  const a = chroma * Math.cos(hue)
  const b = chroma * Math.sin(hue)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(toByte)
  return `rgba(${rgb.join(',')},${alpha})`
}

/** 同一个颜色的全透明版；渐变从它开始，中间不会发黑 */
export const cleared = (color: string) => color.replace(/,[^,]*\)$/, ',0)')

const hueDistance = (a: number, b: number) =>
  Math.abs(((((a - b + Math.PI) % TURN) + TURN) % TURN) - Math.PI)
const degrees = (hue: number) => ((hue * 360) / TURN + 360) % 360

/** 从照片取主色和点缀色；inside 是同样大小的人物透明度 */
export function readPalette(
  pixels: Uint8ClampedArray,
  inside: Uint8ClampedArray | null,
): PhotoPalette {
  const bins = Array.from({ length: HUE_BINS }, () => ({ weight: 0, a: 0, b: 0 }))
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue
    const [lightness, a, b] = toOklab(pixels[i], pixels[i + 1], pixels[i + 2])
    const chroma = Math.hypot(a, b)
    if (chroma < 0.03 || lightness < 0.15) continue
    const hue = Math.atan2(b, a)
    const degree = degrees(hue)
    // 肤色几乎每张照片都有，降低它的分量，配色才会跟着衣服和灯光走
    const skin = degree > 35 && degree < 72 && chroma < 0.13 && lightness > 0.45
    const person = !inside || inside[i + 3] > 200
    const weight = chroma * (person ? 1 : 0.45) * (skin ? 0.18 : 1)
    const bin = bins[Math.min(HUE_BINS - 1, Math.floor((degree / 360) * HUE_BINS))]
    bin.weight += weight
    bin.a += a * weight
    bin.b += b * weight
  }
  const tones = bins
    .filter(({ weight }) => weight > 0)
    .sort((x, y) => y.weight - x.weight)
    .map(({ weight, a, b }) => ({
      weight,
      hue: Math.atan2(b, a),
      chroma: Math.hypot(a, b) / weight,
    }))
  const enough = pixels.length / 4 / 500
  const main = tones[0]?.weight > enough * 0.03 ? tones[0] : null
  if (!main) return { main: NEUTRAL, second: { hue: NEUTRAL.hue + 2.6, chroma: 0.08 } }
  const second = tones.find(
    (tone) => tone.weight > main.weight * 0.04 && hueDistance(tone.hue, main.hue) > 0.7,
  )
  return {
    main: { hue: main.hue, chroma: main.chroma },
    second: second
      ? { hue: second.hue, chroma: second.chroma }
      : { hue: main.hue + 2.4, chroma: 0.08 },
  }
}

export interface CardColors {
  dark: boolean
  hue: number
  /** 底色渐变的两端 */
  base: [string, string]
  /** 花纹和点缀 */
  ink: string
  accent: string
  text: string
  /** 画框的金属边 */
  metal: string
  /** 人物背后的亮处和暗处 */
  glow: string
  shade: string
  /** 页面和导出图片的背景 */
  backdrop: [string, string]
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
/** 黄棕色压暗会发褐 */
const muddy = ({ hue }: Tone) => degrees(hue) > 35 && degrees(hue) < 115

/** 同一组照片颜色，按种子变出不同的明暗和主次 */
export function cardColors(palette: PhotoPalette, seed: number): CardColors {
  const random = createRandom(seed)
  const dark = random() < 0.62
  let swap = random() < 0.32
  const pick = (swapped: boolean) =>
    swapped ? [palette.second, palette.main] : [palette.main, palette.second]
  if (dark && muddy(pick(swap)[0]) && !muddy(pick(!swap)[0])) swap = !swap
  const [first, second] = pick(swap)
  const hue = first.hue + (random() - 0.5) * 0.24
  const chroma = clamp(first.chroma, 0.05, 0.13)
  const accentHue = second.hue + (random() - 0.5) * 0.2
  const accentChroma = clamp(second.chroma, 0.07, 0.14)
  const backdrop: [string, string] = [oklch(0.925, 0.016, hue), oklch(0.965, 0.008, hue)]
  return dark
    ? {
        dark,
        hue,
        base: [oklch(0.27, chroma * 0.8, hue), oklch(0.4, chroma, hue + 0.25)],
        ink: oklch(0.84, chroma * 0.6, hue),
        accent: oklch(0.84, accentChroma, accentHue),
        text: '#ffffff',
        metal: oklch(0.62, chroma, hue),
        glow: oklch(0.62, 0.06, hue + 0.25, 0.75),
        shade: oklch(0.2, 0.05, hue, 0.35),
        backdrop,
      }
    : {
        dark,
        hue,
        base: [oklch(0.88, chroma * 0.42, hue), oklch(0.78, chroma * 0.7, hue + 0.25)],
        ink: oklch(0.5, chroma, hue),
        accent: oklch(0.52, accentChroma, accentHue),
        text: oklch(0.27, chroma * 0.7, hue),
        metal: oklch(0.72, chroma * 0.7, hue),
        glow: oklch(0.98, 0.03, hue + 0.25, 0.75),
        shade: oklch(0.8, 0.05, hue, 0.35),
        backdrop,
      }
}
