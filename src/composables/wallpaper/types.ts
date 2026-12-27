export type WallpaperDevice = 'phone' | 'pc'

export interface WallpaperSize {
  id: string
  label: string
  width: number
  height: number
}

export type WallpaperCurve = 'line' | 'arc' | 'wave'

/** 一条分割线，把所在区域切成 before（左或上）和 after（右或下） */
export interface WallpaperSplit {
  /** x 表示竖线（左右移动），y 表示横线（上下移动） */
  readonly axis: 'x' | 'y'
  /** 线段中点的位置，0–1 */
  readonly position: number
  /** 末端相对中点的偏移；另一端反向偏移同样的量 */
  readonly slant: number
  readonly curve: WallpaperCurve
  /** 弧线中点的隆起，或波浪的起伏高度；正负表示方向 */
  readonly bend: number
  /** 波浪的个数 */
  readonly waves: number
  readonly before: WallpaperLayout
  readonly after: WallpaperLayout
}

/** 数字是照片序号，null 是留白 */
export type WallpaperLayout = number | null | WallpaperSplit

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

export type WallpaperTextureKind =
  | 'marble'
  | 'paper'
  | 'crumple'
  | 'linen'
  | 'plaster'
  | 'film'
  | 'leak'
export type WallpaperTextureBlend = 'hard-light' | 'soft-light' | 'multiply' | 'screen'

export interface WallpaperSettings {
  /** 间距、外边距、圆角都是画面短边的百分比 */
  gap: number
  margin: number
  radius: number
  /** 间距和空白处填纯色、渐变，或某张照片的模糊版 */
  backdropMode: 'color' | 'gradient' | 'photo' | 'tiles'
  backdrop: string
  /** 渐变的终点颜色 */
  backdrop2: string
  /** 渐变方向，0 为从下到上，顺时针 */
  backdropAngle: number
  /** 空值表示跟随第一张照片 */
  backdropPhoto: string | null
  /** 0–100 */
  backdropBlur: number
  backdropDim: number
  /** 多图铺底：格子数量、间距（短边百分比）、错落程度、排列编号 */
  tileCount: number
  tileGap: number
  tileOverlap: number
  tileSeed: number
  tileDim: number
  /** -100–100 */
  tileSaturation: number
  tileTint: string
  tileTintAmount: number
  /** 叠在背景或整张画面上的纹理 */
  texture: 'none' | 'image' | WallpaperTextureKind
  textureScope: 'backdrop' | 'all'
  textureBlend: WallpaperTextureBlend
  /** 0–100 */
  textureStrength: number
  /** 纹路大小，百分比 */
  textureScale: number
  textureSeed: number
  vignette: number
  grain: number
  /** 0–100，把所有照片往共同色调拉近的程度 */
  unify: number
}

export interface WallpaperPlacement {
  /** 1 表示刚好铺满格子，小于 1 时四周会空出来 */
  zoom: number
  /** -1–1 是仍然铺满格子的范围；超出的部分以半个格子为单位，照片会移出格子边缘 */
  x: number
  y: number
  /** 0、90、180、270 */
  quarter: number
  /** -45–45，在 quarter 基础上微调 */
  tilt: number
  flip: boolean
  /** 照片没盖住的地方：用这张照片的模糊版补上，或露出背景。旧草稿没有这一项，按 blur 处理 */
  spare: 'blur' | 'backdrop'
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
  /** 手动修补次数；自动识别不计入，用来判断是否产生一步撤销 */
  maskEdits: number
  maskStatus: MaskStatus
  /** 当前遮罩来自精细抠图 */
  fineMask: boolean
  /** 人物范围，相对整张照片的比例 */
  subject: WallpaperRect | null
  stats: ToneStats
  placement: WallpaperPlacement
  effect: WallpaperEffect
}

const SESSION = Date.now().toString(36)
let idCount = 0

/** 带上打开页面的时间，恢复草稿后新加的内容不会和旧的重名 */
export const createId = (kind: string) => `${kind}-${SESSION}-${(idCount += 1)}`

/** 格子拼接，或不受格子限制的自由图层 */
export type WallpaperMode = 'grid' | 'layers'

export type WallpaperStickerKind = 'photo' | 'subject' | 'image' | 'text'
export type WallpaperBlend =
  | 'source-over'
  | 'screen'
  | 'multiply'
  | 'soft-light'
  | 'overlay'
  | 'lighten'
  | 'darken'
  | 'luminosity'
  | 'color'
export type WallpaperStickerFont = 'display' | 'hand' | 'sans' | 'script' | 'formal'

/** 贴图，也是自由图层里的一层；数组顺序就是从下到上的顺序 */
export interface WallpaperSticker {
  id: string
  kind: WallpaperStickerKind
  name: string
  source: HTMLCanvasElement
  /** 来自哪张照片，以及取了照片的哪一部分；修补抠图后按它更新 */
  photoId: string | null
  region: WallpaperRect | null
  /** 套用设计后还没填图时，对应设计里的哪个位置；填好后为空 */
  slot: string | null
  visible: boolean
  /** 锁定后不会被点选或拖动 */
  locked: boolean
  /** 中心点，相对画面宽高的比例 */
  x: number
  y: number
  /** 长边占画面短边的百分比 */
  size: number
  /** 角度，-180–180 */
  rotation: number
  flip: boolean
  opacity: number
  blend: WallpaperBlend
  /** 0–100，从各边往里逐渐变透明的范围；round 是从中心向四周的椭圆渐隐 */
  fadeLeft: number
  fadeTop: number
  fadeRight: number
  fadeBottom: number
  fadeRound: number
  /** 单色化用的颜色和程度 */
  tint: string
  tintAmount: number
  /** 以下四项 -100–100 */
  brightness: number
  contrast: number
  saturation: number
  warmth: number
  /** 0–100，描边粗细 */
  outline: number
  outlineColor: string
  /** 0–100，描边向外发光的柔和程度，0 为清晰的硬边 */
  outlineSoft: number
  shadow: boolean
  text: string
  color: string
  /** 开启后文字从 color 渐变到 color2 */
  gradient: boolean
  color2: string
  /** 字间距，字号的百分比 */
  spacing: number
  font: WallpaperStickerFont
}

/** 图层的外观和位置，不涉及用的是哪张图 */
export type WallpaperStickerLook = Omit<
  WallpaperSticker,
  'id' | 'kind' | 'name' | 'source' | 'photoId' | 'region' | 'slot'
>

/** 铺底用的小图，与可编辑的照片分开存放，不占抠图和导出的内存 */
export interface WallpaperTile {
  id: string
  name: string
  source: HTMLCanvasElement
}

const FAST_FEATHER = 40
const FINE_FEATHER = 90

export function createPlacement(): WallpaperPlacement {
  return { zoom: 1, x: 0, y: 0, quarter: 0, tilt: 0, flip: false, spare: 'blur', touched: false }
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
    feather: FAST_FEATHER,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
  }
}

export function createSettings(): WallpaperSettings {
  return {
    gap: 1.5,
    margin: 0,
    radius: 0,
    backdropMode: 'color',
    backdrop: '#ffffff',
    backdrop2: '#c9d6e2',
    backdropAngle: 135,
    backdropPhoto: null,
    backdropBlur: 70,
    backdropDim: 10,
    tileCount: 28,
    tileGap: 0,
    tileOverlap: 40,
    tileSeed: 1,
    tileDim: 40,
    tileSaturation: -55,
    tileTint: '#5b6b94',
    tileTintAmount: 0,
    vignette: 0,
    grain: 0,
    texture: 'none',
    textureScope: 'backdrop',
    textureBlend: 'hard-light',
    textureStrength: 60,
    textureScale: 100,
    textureSeed: 1,
    unify: 0,
  }
}

export function createStickerLook(): WallpaperStickerLook {
  return {
    visible: true,
    locked: false,
    x: 0.5,
    y: 0.5,
    size: 60,
    rotation: 0,
    flip: false,
    opacity: 100,
    blend: 'source-over',
    fadeLeft: 0,
    fadeTop: 0,
    fadeRight: 0,
    fadeBottom: 0,
    fadeRound: 0,
    tint: '#c79a6b',
    tintAmount: 0,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
    outline: 0,
    outlineColor: '#ffffff',
    outlineSoft: 0,
    shadow: false,
    text: '',
    color: '#ffffff',
    gradient: false,
    color2: '#8fb8ff',
    spacing: 0,
    font: 'display',
  }
}

export function needsMask(effect: WallpaperEffect) {
  return effect.background !== 'original' || effect.popOut
}

/** 精细抠图自带准确的半透明边缘，不需要再收紧；用户手动调过的值不动 */
export function featherFor(current: number, fine: boolean) {
  if (current !== FAST_FEATHER && current !== FINE_FEATHER) return current
  return fine ? FINE_FEATHER : FAST_FEATHER
}
