export type WallpaperDevice = 'phone' | 'pc'

export interface WallpaperSize {
  id: string
  label: string
  width: number
  height: number
}

/** 版式中的一格，坐标和宽高都是 0–1 的比例 */
export type WallpaperCell = readonly [x: number, y: number, width: number, height: number]

export interface WallpaperRect {
  x: number
  y: number
  width: number
  height: number
}

export type WallpaperBackground = 'original' | 'blur' | 'mono' | 'dim' | 'color' | 'gradient'

export interface WallpaperEffect {
  background: WallpaperBackground
  /** 0–100 */
  blur: number
  /** 0–100，虚化、黑白、压暗三种背景的压暗程度 */
  dim: number
  color: string
  color2: string
  /** 人物超出格子上沿和两侧 */
  popOut: boolean
  /** 100–160，出框时人物的放大比例 */
  subjectScale: number
  /** 0–100，抠图边缘的柔和程度 */
  feather: number
  /** 以下四项 -100–100 */
  brightness: number
  contrast: number
  saturation: number
  warmth: number
}

export interface WallpaperSettings {
  /** 间距、外边距、圆角都是画面短边的百分比 */
  gap: number
  margin: number
  radius: number
  backdrop: string
  vignette: number
  grain: number
  /** 0–100，把所有照片往共同色调拉近的程度 */
  unify: number
}

export interface WallpaperPlacement {
  /** 1 表示刚好铺满格子 */
  zoom: number
  /** -1–1，在可移动范围内的位置 */
  x: number
  y: number
  /** 用户手动移动过之后，不再自动构图 */
  touched: boolean
}

export interface ToneStats {
  luma: number
  deviation: number
  cb: number
  cr: number
  /** 整张图的平均色，0–1 */
  mean: [number, number, number]
}

export type MaskStatus = 'none' | 'loading' | 'ready' | 'empty' | 'error'

export interface WallpaperPhoto {
  id: string
  name: string
  /** 导出用，长边不超过 MAX_SOURCE_EDGE */
  source: HTMLCanvasElement
  /** 屏幕预览、分割和取色用 */
  preview: HTMLCanvasElement
  /** 白色 + alpha，alpha 越高越属于人物 */
  mask: HTMLCanvasElement | null
  maskVersion: number
  maskStatus: MaskStatus
  /** 人物范围，相对整张照片的比例 */
  subject: WallpaperRect | null
  stats: ToneStats
  placement: WallpaperPlacement
  effect: WallpaperEffect
}

export function createEffect(): WallpaperEffect {
  return {
    background: 'original',
    blur: 45,
    dim: 0,
    color: '#d8e8f3',
    color2: '#f3eadf',
    popOut: false,
    subjectScale: 112,
    feather: 40,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
  }
}

export function createSettings(): WallpaperSettings {
  return { gap: 1.5, margin: 0, radius: 0, backdrop: '#ffffff', vignette: 0, grain: 0, unify: 0 }
}

export function needsMask(effect: WallpaperEffect) {
  return effect.background !== 'original' || effect.popOut
}
