import type { WallpaperRect } from '@/composables/wallpaper/types'

export type PopKind = 'card' | 'stand'

export const PATTERNS = ['echo', 'stars', 'contour', 'wave'] as const
export type PatternId = (typeof PATTERNS)[number]

/** 签名图案放在哪里 */
export type SignaturePlace = 'both' | 'front' | 'back'

/** 人物在哪几边被照片截断 */
export interface PopCut {
  left: boolean
  right: boolean
  bottom: boolean
}

/** 原图；预览用的是缩小过的，印刷时再打开一次 */
export interface PopOriginal {
  /** 原图的边长是预览的几倍 */
  scale: number
  open(): Promise<{ image: HTMLImageElement; close(): void }>
}

export interface PopPicture {
  image: HTMLCanvasElement
  /** 透明度就是人物范围；没有识别到人物时为空，整张照片放进画框 */
  mask: HTMLCanvasElement | null
  /** 遮罩就是图片自带的透明度，没有另外抠过 */
  ownAlpha: boolean
  subject: WallpaperRect | null
  cut: PopCut
  /** 同一张照片每次都相同，用来决定花纹 */
  fingerprint: string
  original: PopOriginal
}

export interface PopWords {
  title: string
  /** YYYY-MM-DD，可以不填 */
  date: string
  line: string
}

export interface PopStyle {
  pattern: PatternId | 'auto'
  /** 点“换花纹”“换颜色”的次数 */
  patternRoll: number
  colorRoll: number
  signature: SignaturePlace
}

/** 在自动构图的基础上微调 */
export interface PopAdjust {
  scale: number
  x: number
  y: number
}

export const createAdjust = (): PopAdjust => ({ scale: 1, x: 0, y: 0 })

export const TITLE_MAX = 20
export const LINE_MAX = 30
