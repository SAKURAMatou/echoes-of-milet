import type { WallpaperRect } from '@/composables/wallpaper/types'

export type StickerMode = 'jean' | 'image' | 'video'

/** 动图尺寸和体积按微信表情的规格：240×240，不超过 500 KB */
export const GIF_SIZE = 240
export const GIF_MAX_BYTES = 500 * 1024
/** 静态图用大一些的尺寸，当普通图片发也清楚 */
export const PNG_SIZE = 512

/** 视频截取的长度和每秒帧数 */
export const VIDEO_MIN_SECONDS = 0.5
export const VIDEO_MAX_SECONDS = 3
export const VIDEO_DEFAULT_SECONDS = 2
export const VIDEO_FPS = 10

export const MAX_IMAGES = 8
export const MAX_CAPTION_LENGTH = 24

/** 一帧的画面来源；Jean 的动作图是一张大图里的一格 */
export interface StickerPicture {
  source: CanvasImageSource
  x: number
  y: number
  width: number
  height: number
  /** 抠图遮罩，覆盖整个画面；没抠图时为 null */
  mask: HTMLCanvasElement | null
  /** 框选过的视频才有：框外多留一圈的小图，抠图时用来认出人物 */
  surroundings?: { view: HTMLCanvasElement; inner: WallpaperRect }
}

/** 位置以画面边长为单位，0 是原位；zoom 1 是自动取景的大小 */
export interface StickerPlacement {
  x: number
  y: number
  zoom: number
}

/** 某一刻的动效姿态，位移以画面边长为单位，旋转为弧度 */
export interface StickerPose {
  x: number
  y: number
  rotate: number
  scaleX: number
  scaleY: number
  /** 缩放和旋转以方格的哪个高度为轴，0 在顶部，1 在底部 */
  pivot: number
}

export type StickerFit = 'cover' | 'contain' | 'subject'

export interface StickerFrame {
  picture: StickerPicture
  /** 毫秒 */
  delay: number
  pose: StickerPose
  fit: StickerFit
  /** fit 为 subject 时人物所在的范围 */
  subject: WallpaperRect | null
  placement: StickerPlacement
}

export type StickerFont = 'sans' | 'hand' | 'display'

export interface StickerCaption {
  text: string
  font: StickerFont
  color: string
  stroke: string
  /** 文字高度占画面边长的百分比 */
  size: number
  /** 文字中心的位置，0 到 1 */
  x: number
  y: number
}

export interface StickerLook {
  /** null 为透明底 */
  background: string | null
  /** 白边粗细，画面边长的千分比；0 为不加 */
  outline: number
  outlineColor: string
  caption: StickerCaption
}

export const createPlacement = (): StickerPlacement => ({ x: 0, y: 0, zoom: 1 })
