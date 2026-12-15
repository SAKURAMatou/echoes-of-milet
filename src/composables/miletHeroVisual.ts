import type { MenuTrackColor } from '@/composables/SideMenueData'
import {
  HERO_MUSIC_PLACEHOLDER,
  HERO_SITE_PLACEHOLDER,
  heroClipSources,
  type HeroPlaceholderClipOptions,
} from '@/config/miletHero'

/**
 * /milet 首屏封面上的环形律动。
 *
 * - 服务端与首帧：按固定种子生成一圈静态柱（SVG），结果确定，不依赖时间和随机数。
 * - 客户端：读取片段可视化数据（或占位数据），在 canvas 上按帧绘制。
 * 圆周按侧栏曲目分段、使用各自的曲目色，段与段之间留一格，像 CD 的音轨分隔。
 */

export const HERO_RING = {
  /** SVG / canvas 的逻辑坐标尺寸 */
  size: 400,
  center: 200,
  bars: 120,
  inner: 70,
  reach: 96,
  lineWidth: 2.8,
} as const

/** 所有片段统一成这个频段数，切换时才能逐段混合 */
export const HERO_BANDS = 48
const HERO_CLIP_FPS = 20

export function hashString(value: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

export function seededRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

/** 每根柱所属的分段下标；-1 表示分段之间的空格 */
export function heroRingLayout(segmentCount: number) {
  const segments = Math.max(1, segmentCount)
  const perSegment = HERO_RING.bars / segments
  return Array.from({ length: HERO_RING.bars }, (_, index) => {
    const segment = Math.floor(index / perSegment)
    const next = Math.floor((index + 1) / perSegment)
    return segments > 1 && next !== segment ? -1 : Math.min(segment, segments - 1)
  })
}

function barAngle(index: number) {
  return (index / HERO_RING.bars) * Math.PI * 2 - Math.PI / 2
}

export interface HeroRingStaticBar {
  x1: number
  y1: number
  x2: number
  y2: number
  opacity: number
}

export interface HeroRingStaticGroup {
  color: MenuTrackColor
  bars: HeroRingStaticBar[]
}

const round1 = (value: number) => Math.round(value * 10) / 10

/** 首屏静态环：几组正弦叠加 + 少量噪声，按种子固定，SSR 与客户端输出一致 */
export function buildStaticHeroRing(
  colors: MenuTrackColor[],
  seedText = 'echoes of milet',
): HeroRingStaticGroup[] {
  const { bars, center, inner, reach } = HERO_RING
  const random = seededRandom(hashString(seedText))
  const waves = [
    { freq: 2 + Math.floor(random() * 3), phase: random() * Math.PI * 2, weight: 0.1 },
    { freq: 5 + Math.floor(random() * 4), phase: random() * Math.PI * 2, weight: 0.18 },
    { freq: 11 + Math.floor(random() * 6), phase: random() * Math.PI * 2, weight: 0.14 },
  ]
  const raw = Array.from({ length: bars }, (_, index) => {
    const angle = (index / bars) * Math.PI * 2
    const wave = waves.reduce(
      (sum, item) => sum + item.weight * Math.sin(item.freq * angle + item.phase),
      0,
    )
    return 0.5 + wave + (random() - 0.5) * 0.5
  })
  const smooth = raw.map(
    (value, index) => (raw[(index - 1 + bars) % bars]! + value * 2 + raw[(index + 1) % bars]!) / 4,
  )
  const min = Math.min(...smooth)
  const max = Math.max(...smooth)
  const layout = heroRingLayout(colors.length)
  const groups: HeroRingStaticGroup[] = colors.map((color) => ({ color, bars: [] }))

  smooth.forEach((value, index) => {
    const segment = layout[index]!
    const group = groups[segment]
    if (segment < 0 || !group) return
    const amp = 0.08 + ((value - min) / (max - min || 1)) * 0.92
    const angle = barAngle(index)
    const outer = inner + 10 + amp * reach
    group.bars.push({
      x1: round1(center + Math.cos(angle) * inner),
      y1: round1(center + Math.sin(angle) * inner),
      x2: round1(center + Math.cos(angle) * outer),
      y2: round1(center + Math.sin(angle) * outer),
      opacity: round1(0.38 + amp * 0.55),
    })
  })

  return groups
}

// ---------------------------------------------------------------------------
// 片段可视化数据
// ---------------------------------------------------------------------------

export interface HeroClip {
  fps: number
  frameCount: number
  /** frameCount × HERO_BANDS，0–255 */
  frames: Uint8Array
  /** HERO_BANDS 个频段的整段平均，0–255 */
  average: Float32Array
  durationMs: number
}

function resampleRow(source: ArrayLike<number>, target: Float32Array | Uint8Array) {
  const last = source.length - 1
  for (let band = 0; band < target.length; band += 1) {
    const position = target.length > 1 ? (band / (target.length - 1)) * last : 0
    const left = Math.floor(position)
    const right = Math.min(left + 1, last)
    const k = position - left
    target[band] = (source[left] ?? 0) * (1 - k) + (source[right] ?? 0) * k
  }
}

function createClip(fps: number, rows: ArrayLike<number>[], average: ArrayLike<number>): HeroClip {
  const frames = new Uint8Array(rows.length * HERO_BANDS)
  const row = new Uint8Array(HERO_BANDS)
  rows.forEach((source, index) => {
    resampleRow(source, row)
    frames.set(row, index * HERO_BANDS)
  })
  const averageRow = new Float32Array(HERO_BANDS)
  resampleRow(average, averageRow)
  return {
    fps,
    frameCount: rows.length,
    frames,
    average: averageRow,
    durationMs: (rows.length / fps) * 1000,
  }
}

/**
 * 占位数据：鼓点、军鼓、镲片与一条缓慢游走的旋律叠加，再做「起音快、回落慢」的离线平滑。
 * 与真实数据同一格式，换成真实数据时不需要改绘制逻辑。
 */
export function synthHeroClip(
  seedText: string,
  { bpm, seconds, energy, pad }: HeroPlaceholderClipOptions,
  fps = HERO_CLIP_FPS,
): HeroClip {
  const bands = HERO_BANDS
  const random = seededRandom(hashString(seedText))
  const beat = 60 / bpm
  const total = Math.max(1, Math.round(seconds * fps))
  const gauss = (x: number, mu: number, sd: number) => Math.exp(-((x - mu) ** 2) / (2 * sd * sd))
  const phase = random() * Math.PI * 2
  const smooth = Array.from({ length: total }, () => new Float32Array(bands))
  const previous = new Float32Array(bands)
  let max = 0

  for (let frame = 0; frame < total; frame += 1) {
    const time = frame / fps
    const inBeat = (time % beat) / beat
    const beatIndex = Math.floor(time / beat) % 4
    const kick = Math.exp(-inBeat * 7)
    const snare = beatIndex % 2 === 1 ? Math.exp(-inBeat * 9) : 0
    const hat = Math.exp(-(((time + beat / 2) % beat) / beat) * 13)
    const melody =
      16 +
      9 * Math.sin((2 * Math.PI * time) / (beat * 8) + phase) +
      5 * Math.sin((2 * Math.PI * time) / (beat * 3))

    for (let band = 0; band < bands; band += 1) {
      const x = band / (bands - 1)
      let value = (0.62 - 0.32 * x) * pad
      value += energy * kick * Math.max(0, 1 - band / 7) * 0.7
      value += energy * snare * gauss(band, 20, 7) * 0.42
      value += energy * hat * Math.max(0, (band - 33) / 15) * 0.42
      value += 0.42 * gauss(band, melody, 4.5) + 0.18 * gauss(band, melody + 9, 3)
      value += (random() - 0.5) * 0.1
      value = Math.max(0, value)

      const last = previous[band]!
      const next = value > last ? last + (value - last) * 0.65 : last + (value - last) * 0.22
      previous[band] = next
      smooth[frame]![band] = next
      if (next > max) max = next
    }
  }

  const scale = max > 0 ? 255 / max : 0
  const rows = smooth.map((row) => Array.from(row, (value) => Math.round(value * scale)))
  const average = Array.from({ length: bands }, (_, band) =>
    Math.round(rows.reduce((sum, row) => sum + row[band]!, 0) / rows.length),
  )
  return createClip(fps, rows, average)
}

export type HeroClipKind = 'site' | 'music'

export function placeholderHeroClip(key: string, kind: HeroClipKind) {
  if (kind === 'site') {
    return synthHeroClip(key, HERO_SITE_PLACEHOLDER)
  }

  const { bpmMin, bpmMax, beats, energy, pad } = HERO_MUSIC_PLACEHOLDER
  const bpm = bpmMin + (hashString(key) % (bpmMax - bpmMin + 1))
  return synthHeroClip(key, { bpm, seconds: (beats * 60) / bpm, energy, pad })
}

function decodeBase64(value: string) {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

/** 解析离线脚本输出的 JSON；格式不符时返回 null */
export function parseHeroClip(payload: unknown): HeroClip | null {
  if (!payload || typeof payload !== 'object') return null
  const data = payload as Record<string, unknown>
  const fps = Number(data.fps)
  const bands = Number(data.bands)
  const average = data.average

  if (!Number.isFinite(fps) || fps < 1 || fps > 60) return null
  if (!Number.isInteger(bands) || bands < 8 || bands > 256) return null
  if (typeof data.frames !== 'string' || !Array.isArray(average) || average.length !== bands) {
    return null
  }
  if (!average.every((value) => typeof value === 'number' && Number.isFinite(value))) return null

  let bytes: Uint8Array
  try {
    bytes = decodeBase64(data.frames)
  } catch {
    return null
  }
  if (bytes.length === 0 || bytes.length % bands !== 0) return null

  const rows = Array.from({ length: bytes.length / bands }, (_, index) =>
    bytes.subarray(index * bands, (index + 1) * bands),
  )
  return createClip(fps, rows, average as number[])
}

const clipCache = new Map<string, Promise<HeroClip>>()

/** 读取登记过的片段数据；没有登记或读取失败时用占位数据。仅在客户端调用 */
export function loadHeroClip(key: string, kind: HeroClipKind): Promise<HeroClip> {
  const cached = clipCache.get(key)
  if (cached) return cached

  const source = heroClipSources[key]
  const task = !source
    ? Promise.resolve(placeholderHeroClip(key, kind))
    : fetch(source, { credentials: 'omit' })
        .then((response) => (response.ok ? response.json() : null))
        .then((payload) => parseHeroClip(payload) ?? placeholderHeroClip(key, kind))
        .catch(() => placeholderHeroClip(key, kind))

  clipCache.set(key, task)
  return task
}

/** 取出某一时刻的帧（循环播放） */
export function readHeroClipFrame(clip: HeroClip, ms: number, out: Float32Array) {
  const index = Math.floor((Math.max(0, ms) / 1000) * clip.fps) % clip.frameCount
  const offset = index * HERO_BANDS
  for (let band = 0; band < HERO_BANDS; band += 1) {
    out[band] = clip.frames[offset + band]!
  }
  return out
}

/** out = a × (1 − k) + b × k */
export function mixHeroBands(
  out: Float32Array,
  a: ArrayLike<number>,
  b: ArrayLike<number>,
  k: number,
) {
  for (let band = 0; band < HERO_BANDS; band += 1) {
    out[band] = a[band]! * (1 - k) + b[band]! * k
  }
  return out
}

/** 频段 → 圆周：左右镜像，低频在正上方 */
function bandAt(values: ArrayLike<number>, p: number) {
  const distance = p <= 0.5 ? p * 2 : (1 - p) * 2
  const position = distance * (values.length - 1)
  const left = Math.floor(position)
  const right = Math.min(left + 1, values.length - 1)
  const k = position - left
  return ((values[left] ?? 0) * (1 - k) + (values[right] ?? 0) * k) / 255
}

/**
 * 柱长 = 片段的平均形状（停下来时也看得出是哪首歌）+ 围绕它的起伏。
 * ctx 需已缩放到 HERO_RING.size 的逻辑坐标。
 */
export function drawHeroRing(
  ctx: CanvasRenderingContext2D,
  values: Float32Array,
  average: Float32Array,
  layout: number[],
  colors: string[],
) {
  const { size, center, inner, reach, lineWidth } = HERO_RING
  let lo = 255
  let hi = 0
  for (let band = 0; band < HERO_BANDS; band += 1) {
    lo = Math.min(lo, average[band]!)
    hi = Math.max(hi, average[band]!)
  }

  ctx.clearRect(0, 0, size, size)
  ctx.lineCap = 'round'
  ctx.lineWidth = lineWidth

  layout.forEach((segment, index) => {
    if (segment < 0) return
    const p = (index + 0.5) / layout.length
    const value = bandAt(values, p)
    const mean = bandAt(average, p)
    const shape = (mean * 255 - lo) / (hi - lo || 1)
    const length = 10 + reach * Math.min(1, Math.max(0.1, 0.2 + 0.6 * shape + 0.6 * (value - mean)))
    const angle = barAngle(index)

    ctx.strokeStyle = colors[segment] || colors[0] || '#1a2c50'
    ctx.globalAlpha = 0.36 + 0.58 * value
    ctx.beginPath()
    ctx.moveTo(center + Math.cos(angle) * inner, center + Math.sin(angle) * inner)
    ctx.lineTo(
      center + Math.cos(angle) * (inner + length),
      center + Math.sin(angle) * (inner + length),
    )
    ctx.stroke()
  })

  ctx.globalAlpha = 1
}
