import { applyPalette, GIFEncoder, quantize, type GifPalette } from 'gifenc'

import { roundDelays, thinSteps } from './timeline'

export interface GifFrame {
  /** RGBA */
  pixels: Uint8ClampedArray
  delay: number
}

export interface GifSize {
  width: number
  height: number
}

export interface GifResult {
  bytes: Uint8Array<ArrayBuffer>
  frames: number
  colors: number
  /** 降到最低画质仍然超出体积 */
  oversize: boolean
}

/** 取色时最多看这么多像素，够准，也不会太慢 */
const PALETTE_SAMPLES = 180_000

/** 先减颜色，再抽帧；依次尝试，直到体积合适 */
const QUALITY_STEPS: [colors: number, keep: number][] = [
  [255, 1],
  [128, 1],
  [64, 1],
  [64, 0.67],
  [64, 0.5],
  [32, 0.5],
  [32, 0.34],
]

/** 所有帧共用一张色表，颜色不会一帧一变；只取不透明的像素 */
function buildPalette(frames: GifFrame[], colors: number): GifPalette {
  const total = frames.reduce((sum, { pixels }) => sum + pixels.length / 4, 0)
  // 步长取奇数，避免总是落在同几列上
  const step = Math.max(1, Math.floor(total / PALETTE_SAMPLES)) | 1
  const samples = new Uint8ClampedArray(Math.ceil(total / step) * 4)
  let size = 0
  let cursor = 0
  for (const { pixels } of frames) {
    const count = pixels.length / 4
    for (; cursor < count; cursor += step) {
      const p = cursor * 4
      if (pixels[p + 3] < 128) continue
      samples[size] = pixels[p]
      samples[size + 1] = pixels[p + 1]
      samples[size + 2] = pixels[p + 2]
      samples[size + 3] = 255
      size += 4
    }
    cursor -= count
  }
  if (!size) return [[255, 255, 255]]
  return quantize(samples.slice(0, size), colors, { format: 'rgb565' })
}

/** 有没有透明的地方，以及透明的地方会不会变 */
function inspectHoles(frames: GifFrame[]) {
  const first = frames[0].pixels
  let [hasHoles, moving] = [false, false]
  for (const { pixels } of frames) {
    for (let i = 3; i < pixels.length && !moving; i += 4) {
      const hole = pixels[i] < 128
      if (hole) hasHoles = true
      if (hole !== first[i] < 128) moving = true
    }
  }
  return { hasHoles, moving }
}

export function encodeGif(frames: GifFrame[], { width, height }: GifSize, colors: number) {
  const { hasHoles, moving } = inspectHoles(frames)
  const palette = buildPalette(frames, colors)
  const hole = palette.length
  const table = [...palette, [0, 0, 0]]
  const delays = roundDelays(frames.map(({ delay }) => delay))
  const encoder = GIFEncoder()
  let previous: Uint8Array | null = null
  frames.forEach(({ pixels }, position) => {
    const index = applyPalette(pixels, palette, 'rgb565')
    let output = index
    if (hasHoles) {
      for (let i = 0; i < index.length; i += 1) if (pixels[i * 4 + 3] < 128) index[i] = hole
    }
    if (previous && !moving) {
      // 透明的地方不变时，只记录和上一帧不同的像素，静止的背景几乎不占体积
      output = new Uint8Array(index.length)
      for (let i = 0; i < index.length; i += 1)
        output[i] = index[i] === previous[i] ? hole : index[i]
    }
    encoder.writeFrame(output, width, height, {
      palette: position ? undefined : table,
      delay: delays[position],
      transparent: hasHoles || position > 0,
      transparentIndex: hole,
      dispose: moving ? 2 : 1,
      repeat: 0,
    })
    previous = index
  })
  encoder.finish()
  return encoder.bytes()
}

/** 从最好的画质开始，找到第一个不超过 maxBytes 的 */
export function encodeWithin(frames: GifFrame[], size: GifSize, maxBytes: number): GifResult {
  let result: GifResult | null = null
  for (const [colors, keep] of QUALITY_STEPS) {
    const kept = thinSteps(frames, keep)
    const bytes = encodeGif(kept, size, colors)
    result = { bytes, frames: kept.length, colors, oversize: bytes.length > maxBytes }
    if (!result.oversize) break
  }
  return result!
}
