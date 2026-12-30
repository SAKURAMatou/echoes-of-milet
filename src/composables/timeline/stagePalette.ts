import { colorDistance, lowestContrast, oklchToHex, rgbToOklab, type Oklab } from './stageColor'
import { GRAPHIC_CONTRAST, TEXT_CONTRAST, type TimelineStageTheme } from './timelineStages'

/**
 * 从主视觉图生成阶段配色。图片只决定色相和鲜艳程度，明暗由规则决定，
 * 所以日期和轴线在任何图片上都看得清；好不好看由人从候选里挑。
 */

export interface StageSwatch {
  hex: string
  L: number
  C: number
  hue: number
  /** 占图片的比例，0–1 */
  weight: number
}

export type StageCandidateId = 'airy' | 'rich' | 'deep'

export interface StageCandidate {
  id: StageCandidateId
  theme: TimelineStageTheme
}

const SWATCH_COUNT = 6
const ITERATIONS = 24
/** 低于这个彩度看起来就是灰色，色相没有意义，不能放大 */
const NEUTRAL_CHROMA = 0.008

const distanceSquared = (a: Oklab, b: Oklab) =>
  (a.L - b.L) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2

function nearestIndex(point: Oklab, centers: readonly Oklab[]) {
  let best = 0
  let bestDistance = Infinity
  centers.forEach((center, index) => {
    const distance = distanceSquared(point, center)
    if (distance < bestDistance) {
      bestDistance = distance
      best = index
    }
  })
  return best
}

/** 起点固定从离平均色最近的像素开始，再依次取最远的，同一张图每次得到同样的结果 */
function initialCenters(points: readonly Oklab[]) {
  const mean = averageOf(points)
  const centers = [points[nearestIndex(mean, points)]]
  while (centers.length < SWATCH_COUNT) {
    let farthest = points[0]
    let farthestDistance = 0
    for (const point of points) {
      const distance = Math.min(...centers.map((center) => distanceSquared(point, center)))
      if (distance > farthestDistance) {
        farthestDistance = distance
        farthest = point
      }
    }
    // 颜色种类比要取的少（纯色图），不再凑数
    if (farthestDistance < 1e-6) break
    centers.push(farthest)
  }
  return centers
}

function averageOf(points: readonly Oklab[]): Oklab {
  const sum = { L: 0, a: 0, b: 0 }
  for (const point of points) {
    sum.L += point.L
    sum.a += point.a
    sum.b += point.b
  }
  return { L: sum.L / points.length, a: sum.a / points.length, b: sum.b / points.length }
}

/** RGBA 像素聚成几种主要颜色，占比大的在前；透明像素不计入 */
export function extractSwatches(pixels: ArrayLike<number>): StageSwatch[] {
  const points: Oklab[] = []
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue
    points.push(rgbToOklab([pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255]))
  }
  if (!points.length) return []

  let centers = initialCenters(points)
  let members: Oklab[][] = []
  for (let round = 0; round < ITERATIONS; round += 1) {
    members = centers.map(() => [])
    for (const point of points) members[nearestIndex(point, centers)].push(point)
    centers = centers.map((center, index) =>
      members[index].length ? averageOf(members[index]) : center,
    )
  }

  return centers
    .map((center, index) => {
      const C = Math.hypot(center.a, center.b)
      const hue = Math.atan2(center.b, center.a)
      return {
        hex: oklchToHex(center.L, C, hue),
        L: center.L,
        C,
        hue,
        weight: members[index].length / points.length,
      }
    })
    .filter((swatch) => swatch.weight > 0)
    .sort((a, b) => b.weight - a.weight)
}

/**
 * 底色取占比最大的颜色，不取全图平均：米色墙加蓝衣服的平均色是图里没有的灰绿。
 * 留白和纯黑不代表图片的颜色，只有整张图都是黑白灰时才会选中。
 */
export function pickBaseSwatch(swatches: readonly StageSwatch[]) {
  const score = (swatch: StageSwatch) =>
    swatch.weight * (swatch.C < NEUTRAL_CHROMA || swatch.L > 0.98 || swatch.L < 0.1 ? 0.2 : 1)
  return swatches.reduce((best, swatch) => (score(swatch) > score(best) ? swatch : best))
}

/** 强调色要鲜艳、有一定面积，并尽量和底色不同色相 */
export function pickAccentSwatch(swatches: readonly StageSwatch[], base: StageSwatch) {
  const score = (swatch: StageSwatch) => {
    const turn = Math.abs(swatch.hue - base.hue) % (2 * Math.PI)
    const hueGap = Math.min(turn, 2 * Math.PI - turn) / Math.PI
    return swatch.C * Math.sqrt(swatch.weight) * (0.6 + 0.4 * hueGap)
  }
  return swatches.reduce((best, swatch) => (score(swatch) > score(best) ? swatch : best))
}

/** 从中间调往深（浅底）或往浅（深底）走，直到在三段底色上都达到要求的对比度 */
function readableColor(options: {
  hue: number
  chroma: number
  backgrounds: readonly string[]
  minimum: number
  dark: boolean
}) {
  const { hue, chroma, backgrounds, minimum, dark } = options
  // 留一点余量，避免取整到 #rrggbb 后刚好不够
  const target = minimum + 0.1
  const step = dark ? 0.01 : -0.01
  for (let L = 0.62; L > 0.05 && L < 1; L += step) {
    const color = oklchToHex(L, chroma, hue)
    if (lowestContrast(color, backgrounds) >= target) return color
  }
  return dark ? '#ffffff' : '#000000'
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const CANDIDATE_RULES: Array<{
  id: StageCandidateId
  lightness: [number, number, number]
  /** 图片底色的彩度乘以 boost，再限制在范围内 */
  boost: number
  chroma: [number, number]
}> = [
  { id: 'airy', lightness: [0.972, 0.944, 0.9], boost: 1, chroma: [0.012, 0.034] },
  { id: 'rich', lightness: [0.935, 0.885, 0.82], boost: 1.6, chroma: [0.036, 0.085] },
  { id: 'deep', lightness: [0.24, 0.2, 0.155], boost: 1.2, chroma: [0.028, 0.07] },
]

/** 由底色和强调色生成三组候选：清透、浓郁、深色 */
export function buildStageCandidates(
  base: Pick<StageSwatch, 'C' | 'hue'>,
  accent: Pick<StageSwatch, 'C' | 'hue'>,
): StageCandidate[] {
  return CANDIDATE_RULES.map(({ id, lightness, boost, chroma }) => {
    const dark = id === 'deep'
    const baseChroma = base.C < NEUTRAL_CHROMA ? base.C : clamp(base.C * boost, ...chroma)
    const bg = lightness.map((L) => oklchToHex(L, baseChroma, base.hue)) as [string, string, string]
    const readable = (maxChroma: number, minimum: number) =>
      readableColor({
        hue: accent.hue,
        chroma: Math.min(accent.C, maxChroma),
        backgrounds: bg,
        minimum,
        dark,
      })
    return {
      id,
      theme: {
        mode: dark ? 'dark' : 'light',
        bg,
        axis: readable(0.16, GRAPHIC_CONTRAST),
        date: readable(0.13, TEXT_CONTRAST),
        title: readable(0.09, 7),
      },
    }
  })
}

/** 相邻两个阶段的底色近到换背景时几乎看不出变化 */
export const isThemeTooSimilar = (first: TimelineStageTheme, second: TimelineStageTheme) =>
  colorDistance(first.bg[1], second.bg[1]) < 0.035
