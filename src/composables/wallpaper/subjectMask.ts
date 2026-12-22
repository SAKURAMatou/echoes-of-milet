import type { ImageSegmenter } from '@mediapipe/tasks-vision'
// 固定在 0.10.21：更新的版本会向 Google 上报使用统计，升级前需要先处理用户同意。
// 该版本的 exports 没有开放 wasm 子路径，所以用相对路径引用。
import wasmBinaryPath from '../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import wasmLoaderPath from '../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'

import { context2d, createCanvas } from './photoSource'
import type { WallpaperRect } from './types'

const MODEL_URL = '/wallpaper/selfie_segmenter.tflite'
const MASK_EDGE = 640

export interface SubjectMask {
  mask: HTMLCanvasElement
  subject: WallpaperRect | null
}

let segmenterTask: Promise<ImageSegmenter> | null = null

/** 首次提取人物时才下载模型和运行库，之后复用；失败后允许重试 */
function loadSegmenter() {
  segmenterTask ??= import('@mediapipe/tasks-vision')
    .then(({ ImageSegmenter }) =>
      ImageSegmenter.createFromOptions(
        { wasmLoaderPath, wasmBinaryPath },
        {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
          runningMode: 'IMAGE',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        },
      ),
    )
    .catch((error) => {
      segmenterTask = null
      throw error
    })
  return segmenterTask
}

function boxBlur(input: Float32Array, width: number, height: number, radius: number) {
  const pass = new Float32Array(input.length)
  const output = new Float32Array(input.length)
  for (let y = 0; y < height; y += 1) {
    const row = y * width
    let sum = 0
    for (let x = 0; x < Math.min(radius, width); x += 1) sum += input[row + x]
    for (let x = 0; x < width; x += 1) {
      if (x + radius < width) sum += input[row + x + radius]
      if (x - radius - 1 >= 0) sum -= input[row + x - radius - 1]
      pass[row + x] = sum / (Math.min(width - 1, x + radius) - Math.max(0, x - radius) + 1)
    }
  }
  for (let x = 0; x < width; x += 1) {
    let sum = 0
    for (let y = 0; y < Math.min(radius, height); y += 1) sum += pass[y * width + x]
    for (let y = 0; y < height; y += 1) {
      if (y + radius < height) sum += pass[(y + radius) * width + x]
      if (y - radius - 1 >= 0) sum -= pass[(y - radius - 1) * width + x]
      output[y * width + x] = sum / (Math.min(height - 1, y + radius) - Math.max(0, y - radius) + 1)
    }
  }
  return output
}

/** 引导滤波：让 256px 模型输出的粗糙边缘贴合照片里的头发和衣服轮廓 */
function refineEdges(mask: Float32Array, pixels: Uint8ClampedArray, width: number, height: number) {
  const count = width * height
  const radius = Math.max(3, Math.round(Math.max(width, height) / 90))
  const epsilon = 0.002
  const guide = new Float32Array(count)
  const guideSquared = new Float32Array(count)
  const product = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    const p = i * 4
    guide[i] = (0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2]) / 255
    guideSquared[i] = guide[i] * guide[i]
    product[i] = guide[i] * mask[i]
  }
  const meanGuide = boxBlur(guide, width, height, radius)
  const meanMask = boxBlur(mask, width, height, radius)
  const meanSquared = boxBlur(guideSquared, width, height, radius)
  const meanProduct = boxBlur(product, width, height, radius)
  const slope = new Float32Array(count)
  const offset = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    const variance = meanSquared[i] - meanGuide[i] * meanGuide[i]
    slope[i] = (meanProduct[i] - meanGuide[i] * meanMask[i]) / (variance + epsilon)
    offset[i] = meanMask[i] - slope[i] * meanGuide[i]
  }
  const meanSlope = boxBlur(slope, width, height, radius)
  const meanOffset = boxBlur(offset, width, height, radius)
  const output = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    // 只修正轮廓附近的一圈，离轮廓远的地方以模型结果为准，否则墙面花纹会被带进来
    const inside = Math.min(1, Math.max(0, (meanMask[i] - 0.82) / 0.15))
    const outside = Math.min(1, Math.max(0, (0.3 - meanMask[i]) / 0.22))
    const refined = Math.min(1, Math.max(0, meanSlope[i] * guide[i] + meanOffset[i]))
    output[i] = (refined + (1 - refined) * inside) * (1 - outside)
  }
  return output
}

/** 去掉零散的误识别（灯光、麦克风架等）：只保留最大的一块，以及面积与它相当的其他人 */
function keepMainSubjects(mask: Float32Array, width: number, height: number) {
  const labels = new Int32Array(mask.length)
  const stack = new Int32Array(mask.length)
  const areas = [0]
  for (let start = 0; start < mask.length; start += 1) {
    if (labels[start] || mask[start] < 0.15) continue
    const label = areas.length
    let size = 1
    let area = 0
    stack[0] = start
    labels[start] = label
    while (size) {
      const index = stack[(size -= 1)]
      const x = index % width
      if (mask[index] > 0.5) area += 1
      const visit = (next: number) => {
        if (labels[next] || mask[next] < 0.15) return
        labels[next] = label
        stack[size] = next
        size += 1
      }
      if (x > 0) visit(index - 1)
      if (x < width - 1) visit(index + 1)
      if (index >= width) visit(index - width)
      if (index < width * (height - 1)) visit(index + width)
    }
    areas.push(area)
  }
  const threshold = areas.reduce((max, area) => Math.max(max, area), 0) * 0.12
  for (let i = 0; i < mask.length; i += 1) {
    if (areas[labels[i]] < threshold || !labels[i]) mask[i] = 0
  }
}

/** 人物范围；按行列累计而不是取极值，避免零星误识别把范围撑大 */
export function measureSubject(mask: HTMLCanvasElement): WallpaperRect | null {
  const sample = createCanvas(96, 96)
  const context = context2d(sample)
  context.drawImage(mask, 0, 0, 96, 96)
  const { data } = context.getImageData(0, 0, 96, 96)
  const columns = new Float32Array(96)
  const rows = new Float32Array(96)
  let total = 0
  for (let y = 0; y < 96; y += 1) {
    for (let x = 0; x < 96; x += 1) {
      const alpha = data[(y * 96 + x) * 4 + 3] / 255
      if (alpha < 0.5) continue
      columns[x] += 1
      rows[y] += 1
      total += 1
    }
  }
  if (total < 96 * 96 * 0.01) return null
  const range = (values: Float32Array) => {
    let sum = 0
    let start = -1
    let end = 95
    for (let i = 0; i < 96; i += 1) {
      sum += values[i]
      if (start < 0 && sum > total * 0.01) start = i
      if (sum <= total * 0.99) end = i + 1
    }
    return [Math.max(0, start) / 96, (Math.min(95, end) + 1) / 96] as const
  }
  const [left, right] = range(columns)
  const [top, bottom] = range(rows)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

export async function extractSubject(photo: HTMLCanvasElement): Promise<SubjectMask> {
  const segmenter = await loadSegmenter()
  const scale = Math.min(1, MASK_EDGE / Math.max(photo.width, photo.height))
  const mask = createCanvas(photo.width * scale, photo.height * scale)
  const { width, height } = mask
  const context = context2d(mask, { willReadFrequently: true })
  context.drawImage(photo, 0, 0, width, height)
  const pixels = context.getImageData(0, 0, width, height)

  const result = segmenter.segment(pixels)
  const output = result.confidenceMasks?.[result.confidenceMasks.length - 1]
  if (!output) {
    result.close()
    throw new Error('SEGMENTATION_FAILED')
  }
  const raw = output.getAsFloat32Array()
  const coarse = new Float32Array(width * height)
  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(output.height - 1, Math.floor((y * output.height) / height))
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(output.width - 1, Math.floor((x * output.width) / width))
      coarse[y * width + x] = raw[sourceY * output.width + sourceX]
    }
  }
  result.close()
  keepMainSubjects(coarse, width, height)

  const refined = refineEdges(coarse, pixels.data, width, height)
  for (let i = 0; i < refined.length; i += 1) {
    const p = i * 4
    pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = 255
    pixels.data[p + 3] = refined[i] * 255
  }
  context.putImageData(pixels, 0, 0)
  return { mask, subject: measureSubject(mask) }
}
