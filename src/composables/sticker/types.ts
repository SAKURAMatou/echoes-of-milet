import type { WallpaperRect } from '@/composables/wallpaper/types'

export type StickerMode = 'jean' | 'image' | 'video' | 'lines'

/** 动图尺寸和体积按微信表情的规格：240×240，不超过 500 KB */
export const GIF_SIZE = 240
export const GIF_MAX_BYTES = 500 * 1024
/** 静态图用大一些的尺寸，当普通图片发也清楚 */
export const PNG_SIZE = 512
/** 保留原图比例时按长边算。动图放宽一点，截图里的字才看得清 */
export const WIDE_GIF_EDGE = 320
export const WIDE_PNG_EDGES: [min: number, max: number] = [640, 1600]

/** square 裁成正方形，original 保留素材原来的比例 */
export type StickerRatio = 'square' | 'original'

/** 画面的形状，短边为 1；位置和长度都用这个单位 */
export interface StageShape {
  width: number
  height: number
}
export const SQUARE: StageShape = { width: 1, height: 1 }

/** 视频截取的长度和每秒帧数 */
export const VIDEO_MIN_SECONDS = 0.5
export const VIDEO_MAX_SECONDS = 3
export const VIDEO_DEFAULT_SECONDS = 2
export const VIDEO_FPS = 10

export const MAX_IMAGES = 8
export const MAX_CAPTION_LENGTH = 60
export const MAX_CAPTION_LINES = 6
export const MAX_CAPTIONS = 6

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

/** 位置以画面短边为单位，0 是原位；zoom 1 是自动取景的大小 */
export interface StickerPlacement {
  x: number
  y: number
  zoom: number
}

/** 某一刻的动效姿态，位移以画面短边为单位，旋转为弧度 */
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
  /** 图片素材的编号；换上去的字只画在对应的图上 */
  imageId?: string
  /** 在一轮播放里的时刻，文字动效用；没有时文字不动 */
  clock?: StickerClock
}

/** 毫秒 */
export interface StickerClock {
  time: number
  total: number
}

export type StickerFont = 'sans' | 'hand' | 'display'

export type CaptionAlign = 'left' | 'center' | 'right'
/** 文字下面的底框：字幕条、尾巴在左或在右的对话气泡 */
export type CaptionPlate = 'none' | 'bar' | 'bubble-left' | 'bubble-right'
export type TextMotion = 'none' | 'type' | 'wave' | 'shake' | 'bounce' | 'pulse' | 'blink'

export interface StickerCaption {
  id: string
  text: string
  font: StickerFont
  bold: boolean
  color: string
  stroke: string
  /** 描边粗细，占字号的百分比；0 为不描边 */
  strokeWidth: number
  /** 字号占画面短边的百分比 */
  size: number
  /** 横排时：对齐的那一边在画面里的位置，0 到 1；居中时就是文字中心 */
  x: number
  /** 文字中心的高度，0 到 1 */
  y: number
  align: CaptionAlign
  /** 角度，顺时针 */
  rotate: number
  vertical: boolean
  plate: CaptionPlate
  plateColor: string
  motion: TextMotion
  /** 换上去的字属于哪张图。有值时位置和字号都按那张图算，图片移动、缩放时跟着走 */
  imageId: string | null
  /** 最长占那张图的多少（横排按宽、竖排按高），放不下时缩小；0 为不限 */
  fit: number
}

export interface StickerLook {
  /** null 为透明底 */
  background: string | null
  /** 白边粗细，画面短边的千分比；0 为不加 */
  outline: number
  outlineColor: string
  captions: StickerCaption[]
  /** 角落里的“自制表情”小字；空字符串为不加 */
  mark: string
}

export const createPlacement = (): StickerPlacement => ({ x: 0, y: 0, zoom: 1 })
