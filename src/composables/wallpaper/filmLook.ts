import { createRandom } from './tiles'
import type { WallpaperEffect, WallpaperSettings } from './types'

/** 小于它的编号来自旧设计和旧草稿，沿用原来固定的胶片效果，还原出来不变 */
const FIRST_RANDOM_SEED = 1000
const LAST_RANDOM_SEED = 999_999

/** 旧胶片纹理的磨损程度，1 为原来的样子：划痕、灰尘、细毛、颗粒 */
export type FilmWear = [scratches: number, dust: number, hairs: number, grain: number]
const WEARS: { min: FilmWear; max: FilmWear }[] = [
  // 划痕多
  { min: [1.7, 0.3, 0, 0.7], max: [2.2, 0.9, 0.6, 1.1] },
  // 灰尘多
  { min: [0, 2.6, 0.2, 0.7], max: [0.4, 4, 1, 1.2] },
  // 细毛和零星划痕
  { min: [0.2, 0.5, 1.6, 0.6], max: [0.7, 1.2, 2, 1] },
  // 只有粗颗粒
  { min: [0, 0, 0, 1.9], max: [0.25, 0.5, 0.2, 2.6] },
  // 磨损均匀
  { min: [0.8, 1, 0.7, 0.9], max: [1.3, 2, 1.3, 1.4] },
]

type Range = [min: number, max: number]
type Tone = 'brightness' | 'contrast' | 'saturation' | 'warmth'
interface FilmStock {
  tone: Record<Tone, Range>
  /** 相框颜色 */
  frames: string[]
}
const STOCKS: FilmStock[] = [
  // 暖调
  {
    tone: { brightness: [3, 9], contrast: [-14, -4], saturation: [-16, -4], warmth: [14, 28] },
    frames: ['#fffdf6', '#f3e8d6'],
  },
  // 冷调
  {
    tone: { brightness: [2, 8], contrast: [-8, 6], saturation: [-20, -6], warmth: [-28, -14] },
    frames: ['#f4f7f8', '#dfe8ec'],
  },
  // 褪色
  {
    tone: { brightness: [8, 14], contrast: [-30, -18], saturation: [-46, -28], warmth: [4, 14] },
    frames: ['#efe6d8', '#e4ddd3'],
  },
  // 浓郁
  {
    tone: { brightness: [-3, 3], contrast: [10, 20], saturation: [12, 26], warmth: [2, 14] },
    frames: ['#15161a', '#fffdf6'],
  },
  // 黑白
  {
    tone: { brightness: [-2, 5], contrast: [8, 20], saturation: [-100, -100], warmth: [0, 0] },
    frames: ['#15161a', '#ffffff'],
  },
]

const isRandom = (seed: number) => seed >= FIRST_RANDOM_SEED
const pick = (random: () => number, count: number) =>
  Math.min(count - 1, Math.floor(random() * count))
const between = (random: () => number, [min, max]: Range) => min + (max - min) * random()
/** 同一个编号总得到同一种结果，所以撤销、草稿和设计参考只需记住编号 */
const wearIndex = (seed: number) => pick(createRandom(seed), WEARS.length)
const stockIndex = (seed: number) => pick(createRandom(seed + 1), STOCKS.length)

/** 随机换一个编号；磨损和色调的类型都与上一次不同，每次点都看得出变化 */
export function nextFilmSeed(previous: number, random = Math.random) {
  const changed = (seed: number) =>
    !isRandom(previous) ||
    (wearIndex(seed) !== wearIndex(previous) && stockIndex(seed) !== stockIndex(previous))
  let seed = previous
  for (let tries = 0; tries < 60; tries += 1) {
    const span = LAST_RANDOM_SEED - FIRST_RANDOM_SEED + 1
    seed = FIRST_RANDOM_SEED + Math.min(span - 1, Math.floor(random() * span))
    if (changed(seed)) break
  }
  return seed
}

export function filmWear(seed: number): FilmWear {
  if (!isRandom(seed)) return [1, 1, 1, 1]
  const random = createRandom(seed)
  const { min, max } = WEARS[pick(random, WEARS.length)]
  return min.map((value, index) => between(random, [value, max[index]])) as FilmWear
}

/** “柔光胶片”风格：色调、颗粒、相框，以及有时出现的划痕或漏光 */
export function filmPreset(seed: number): {
  settings: Partial<WallpaperSettings>
  effect: Partial<WallpaperEffect>
} {
  if (!isRandom(seed)) {
    return {
      settings: { gap: 2.4, margin: 4, radius: 2.5, backdrop: '#fffdf6', grain: 34, unify: 65 },
      effect: {
        background: 'blur',
        blur: 28,
        dim: 0,
        brightness: 6,
        contrast: -10,
        saturation: -12,
        warmth: 16,
      },
    }
  }
  const random = createRandom(seed + 1)
  const { tone, frames } = STOCKS[pick(random, STOCKS.length)]
  const whole = (range: Range) => Math.round(between(random, range))
  const tenth = (range: Range) => Math.round(between(random, range) * 10) / 10
  const overlay = random()
  const texture: Partial<WallpaperSettings> =
    overlay < 0.5
      ? { texture: 'film', textureBlend: 'hard-light', textureStrength: whole([30, 55]) }
      : overlay < 0.8
        ? { texture: 'leak', textureBlend: 'screen', textureStrength: whole([30, 55]) }
        : {}
  return {
    settings: {
      gap: tenth([1.4, 3]),
      margin: tenth([2.5, 5]),
      radius: tenth([0, 3]),
      backdrop: frames[pick(random, frames.length)],
      grain: whole([22, 48]),
      vignette: whole([0, 32]),
      unify: whole([50, 75]),
      ...texture,
      textureScope: 'all',
      textureSeed: seed,
    },
    effect: {
      background: 'blur',
      blur: whole([15, 35]),
      dim: 0,
      brightness: whole(tone.brightness),
      contrast: whole(tone.contrast),
      saturation: whole(tone.saturation),
      warmth: whole(tone.warmth),
    },
  }
}
