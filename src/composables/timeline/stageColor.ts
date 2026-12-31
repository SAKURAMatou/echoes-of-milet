/**
 * 阶段主题用到的颜色计算。取色和配色都在 OKLab / OKLCH 里进行：
 * 它的明度与人眼感觉接近，改明度时色相不会跑偏。
 */

export interface Oklab {
  L: number
  a: number
  b: number
}

export type Rgb = readonly [number, number, number]

export const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i

export const toLinear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4

export const toGamma = (value: number) =>
  value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055

/** 各通道 0–1 */
export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

export function rgbToOklab([red, green, blue]: Rgb): Oklab {
  const r = toLinear(red)
  const g = toLinear(green)
  const b = toLinear(blue)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

function oklabToLinearRgb({ L, a, b }: Oklab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const rgbToHex = (rgb: Rgb) =>
  `#${rgb
    .map((value) =>
      Math.round(Math.min(1, Math.max(0, value)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

/** 指定明度、彩度、色相的颜色；屏幕显示不了时只降低彩度，明度和色相不变 */
export function oklchToHex(L: number, chroma: number, hue: number): string {
  let C = Math.max(0, chroma)
  for (;;) {
    const linear = oklabToLinearRgb({ L, a: C * Math.cos(hue), b: C * Math.sin(hue) })
    const displayable = linear.every((value) => value >= -0.0005 && value <= 1.0005)
    if (displayable || C === 0) {
      return rgbToHex(
        linear.map((value) => toGamma(Math.min(1, Math.max(0, value)))) as unknown as Rgb,
      )
    }
    C = Math.max(0, C - 0.004)
  }
}

/** WCAG 相对亮度，0–1 */
export const luminance = ([r, g, b]: Rgb) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)

/** WCAG 对比度，1–21 */
export function contrastRatio(first: string, second: string) {
  const [dark, light] = [first, second].map((hex) => luminance(hexToRgb(hex))).sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

/** 与一组底色之间最低的对比度 */
export const lowestContrast = (color: string, backgrounds: readonly string[]) =>
  Math.min(...backgrounds.map((background) => contrastRatio(color, background)))

/** 两个颜色的视觉距离，黑到白约为 1 */
export function colorDistance(first: string, second: string) {
  const a = rgbToOklab(hexToRgb(first))
  const b = rgbToOklab(hexToRgb(second))
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b)
}
