import type { ModelName, Step } from './models'

export type Device = 'gpu' | 'cpu'
export type Precision = 'half' | 'single'

export interface RepairRequest {
  id: number
  type: 'run'
  width: number
  height: number
  data: Uint8ClampedArray
  steps: Step[]
  device: 'auto' | 'cpu'
}

export interface CancelRequest {
  id: number
  type: 'cancel'
}

/** 打开页面时先问一次显卡情况，不下载任何模型 */
export interface GpuRequest {
  id: number
  type: 'gpu'
}

export interface GpuInfo {
  available: boolean
  name: string
  half: boolean
}

/** 一个模型跑一遍的计时，单位毫秒 */
export interface StepStats {
  model: ModelName
  device: Device
  precision: Precision
  /** 建立模型的时间，不含下载；已经加载过时是 0 */
  loadMs: number
  /** 第一块包含显卡编译程序的时间，单独记 */
  firstTileMs: number
  tileMs: number
  tiles: number
}

export type RepairReply = { id: number } & (
  | { type: 'gpu'; info: GpuInfo }
  | { type: 'download'; percent: number }
  | { type: 'loading'; model: ModelName }
  | { type: 'fallback'; model: ModelName; device: Device; precision: Precision; reason: string }
  | {
      type: 'tile'
      step: number
      done: number
      total: number
      /** 这一步预计还要多久；第一块还没有参考价值，不给 */
      remainingMs: number | null
    }
  | {
      type: 'done'
      width: number
      height: number
      data: Uint8ClampedArray
      stats: StepStats[]
      totalMs: number
    }
  | { type: 'cancelled' }
  | { type: 'error'; message: string }
)
