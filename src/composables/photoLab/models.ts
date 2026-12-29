import summary from '@/assets/photo-lab/models.json'
import parts from '@/assets/photo-lab/parts.json'

export type ModelName = keyof typeof summary
export type Denoise = 'strong' | 'normal' | 'soft'
export type Scale = 1 | 2 | 4
export type Method = 'general' | 'swin2sr' | 'nafnet'

export interface ModelSpec {
  /** 每次处理的方块边长 */
  tile: number
  overlap: number
  modelScale: 1 | 4
}

/** 方块大小按显存和速度折中；NAFNet 会参考整块画面的平均值，块太小时相邻两块的色调容易不一致 */
export const MODEL_SPECS: Record<ModelName, ModelSpec> = {
  general: { tile: 256, overlap: 32, modelScale: 4 },
  nafnet: { tile: 384, overlap: 64, modelScale: 1 },
  swin2sr: { tile: 128, overlap: 24, modelScale: 4 },
}

export interface Step {
  model: ModelName
  variant: string
  scale: Scale
}

export interface RunOptions {
  method: Method
  denoise: Denoise
  /** 去拖影之前先降噪 */
  denoiseFirst: boolean
  scale: Scale
}

export function planSteps({ method, denoise, denoiseFirst, scale }: RunOptions): Step[] {
  if (method === 'general') return [{ model: 'general', variant: denoise, scale }]
  if (method === 'swin2sr') return [{ model: 'swin2sr', variant: 'normal', scale }]
  const deblur: Step = { model: 'nafnet', variant: 'normal', scale: 1 }
  return denoiseFirst ? [{ model: 'general', variant: denoise, scale: 1 }, deblur] : [deblur]
}

const splitUrls = (prefix: string, extension: string, size: number) =>
  Array.from(
    { length: Math.ceil(size / parts.partSize) },
    (_, index) => `/photo-lab/${prefix}-${index}.${extension}`,
  )

/** 文件名和 scripts/fetch-photo-models.mjs 保持一致 */
export function weightFiles(model: ModelName, variant: string) {
  const { size, variants } = summary[model]
  const hash = (variants as Record<string, string>)[variant].slice(0, 12)
  return { size, urls: splitUrls(`${model}-${variant}-${hash}`, 'bin', size) }
}

export const runtimeFiles = () => ({
  size: parts.runtime.size,
  urls: splitUrls(`ort-${parts.runtime.version}`, 'wasm', parts.runtime.size),
})

/** 结果太大时浏览器画布和显卡都放不下 */
const MAX_EDGE = 8192
const MAX_PIXELS = 40_000_000

export const canScale = (width: number, height: number, scale: number) =>
  Math.max(width, height) * scale <= MAX_EDGE && width * height * scale * scale <= MAX_PIXELS

/** 长边超过 limit 时等比缩小；不放大 */
export function fitSize(width: number, height: number, limit: number) {
  const ratio = Math.min(1, limit / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  }
}
