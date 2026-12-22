import { markRaw } from 'vue'

import { context2d, createCanvas, loadImage, scaledCopy } from './photoSource'
import type { PhotoEffectRenderer } from './photoEffects'
import type {
  WallpaperMode,
  WallpaperPhoto,
  WallpaperRect,
  WallpaperSticker,
  WallpaperStickerFont,
} from './types'

export const MAX_STICKERS = 8
/** 自由图层只在电脑上开放，可以更多、更清晰 */
export const MAX_LAYERS = 24
export const MAX_LAYER_PHOTOS = 12
const MAX_STICKER_EDGE = 1400
const MAX_LAYER_EDGE = 2600
export const MIN_SIZE = 6
export const MAX_SIZE = 600
const TEXT_SIZE = 200

let stickerCount = 0

function createSticker(
  kind: WallpaperSticker['kind'],
  name: string,
  source: HTMLCanvasElement,
  options: Partial<WallpaperSticker> = {},
): WallpaperSticker {
  return {
    id: `sticker-${(stickerCount += 1)}`,
    kind,
    name,
    source: markRaw(source),
    photoId: null,
    region: null,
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
    shadow: false,
    text: '',
    color: '#ffffff',
    font: 'display',
    ...options,
  }
}

/** 把照片里的人物裁成贴图；照片必须已经完成抠图 */
export function createSubjectSticker(
  renderer: PhotoEffectRenderer,
  photo: WallpaperPhoto,
  mode: WallpaperMode = 'grid',
) {
  if (!photo.subject) throw new Error('SUBJECT_MISSING')
  const { subject: layer } = renderer.render(
    // 用纯色背景模式渲染，边缘会去掉原背景的颜色
    { ...photo, effect: { ...photo.effect, background: 'color', popOut: true } },
    photo.source,
    photo.stats,
    0,
    mode === 'layers' ? 3072 : 2400,
  )
  if (!layer) throw new Error('SUBJECT_MISSING')
  const pad = 0.03
  const left = Math.max(0, photo.subject.x - pad) * layer.width
  const top = Math.max(0, photo.subject.y - pad) * layer.height
  const right = Math.min(1, photo.subject.x + photo.subject.width + pad) * layer.width
  const bottom = Math.min(1, photo.subject.y + photo.subject.height + pad) * layer.height
  const maxEdge = mode === 'layers' ? MAX_LAYER_EDGE : MAX_STICKER_EDGE
  const scale = Math.min(1, maxEdge / Math.max(right - left, bottom - top))
  const canvas = createCanvas((right - left) * scale, (bottom - top) * scale)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  context.drawImage(layer, left, top, right - left, bottom - top, 0, 0, canvas.width, canvas.height)
  const region = {
    x: left / layer.width,
    y: top / layer.height,
    width: (right - left) / layer.width,
    height: (bottom - top) / layer.height,
  }
  layer.width = layer.height = 0
  const origin = { photoId: photo.id, region }
  return createSticker('subject', photo.name, canvas, {
    ...origin,
    ...(mode === 'layers' ? { size: 90 } : { outline: 30, shadow: true, size: 70 }),
  })
}

/** 从照片里取出指定宽高比的一块，人物的头肩留在中间；limit 限制取多大，越小人物越大 */
export function cropRegion(photo: WallpaperPhoto, aspect: number, limit = 1): WallpaperRect {
  const own = photo.source.width / photo.source.height
  const scale = Math.min(1, limit / Math.min(1, own / aspect))
  const width = Math.min(1, aspect / own) * scale
  const height = Math.min(1, own / aspect) * scale
  const focusX = photo.subject ? photo.subject.x + photo.subject.width / 2 : 0.5
  const focusY = photo.subject ? photo.subject.y + photo.subject.height * 0.36 : 0.44
  const place = (focus: number, share: number, extent: number) =>
    Math.min(1 - extent, Math.max(0, focus - extent * share))
  return { x: place(focusX, 0.5, width), y: place(focusY, 0.46, height), width, height }
}

/** 整张照片作为一层；给出宽高比时先裁好，边缘渐隐才会落在想要的位置 */
export function createPhotoSticker(photo: WallpaperPhoto, aspect?: number, limit?: number) {
  const region = aspect ? cropRegion(photo, aspect, limit) : { x: 0, y: 0, width: 1, height: 1 }
  let { source } = photo
  if (aspect) {
    source = createCanvas(region.width * source.width, region.height * source.height)
    context2d(source).drawImage(
      photo.source,
      -region.x * photo.source.width,
      -region.y * photo.source.height,
    )
  }
  return createSticker('photo', photo.name, source, { photoId: photo.id, region, size: 80 })
}

/** 修补抠图后换上新的剪影，人物在画面上的位置和大小保持不变 */
export function replaceSubject(
  sticker: WallpaperSticker,
  next: WallpaperSticker,
  width: number,
  height: number,
) {
  if (!sticker.region || !next.region) return
  const box = stickerBox(sticker, width, height)
  // 照片坐标的一整个宽高，对应画面上多少像素
  const unitX = box.width / sticker.region.width
  const unitY = box.height / sticker.region.height
  const center = (region: WallpaperRect) => [
    region.x + region.width / 2,
    region.y + region.height / 2,
  ]
  const [fromX, fromY] = center(sticker.region)
  const [toX, toY] = center(next.region)
  const dx = (toX - fromX) * unitX * (sticker.flip ? -1 : 1)
  const dy = (toY - fromY) * unitY
  const angle = (sticker.rotation * Math.PI) / 180
  sticker.x += (dx * Math.cos(angle) - dy * Math.sin(angle)) / width
  sticker.y += (dx * Math.sin(angle) + dy * Math.cos(angle)) / height
  const longEdge = Math.max(next.region.width * unitX, next.region.height * unitY)
  sticker.size = (longEdge / Math.min(width, height)) * 100
  sticker.region = next.region
  sticker.source = next.source
}

/** 刚好铺满画面的大小 */
export function coverSize(sticker: WallpaperSticker, width: number, height: number) {
  const { source } = sticker
  const scale = Math.max(width / source.width, height / source.height)
  return (Math.max(source.width, source.height) * scale * 100) / Math.min(width, height)
}

export const clampSize = (size: number) => Math.min(MAX_SIZE, Math.max(MIN_SIZE, size))

export async function createImageSticker(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const canvas = scaledCopy(image, image.naturalWidth, image.naturalHeight, MAX_STICKER_EDGE)
    return createSticker('image', file.name, canvas, { size: 45 })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function fontFamily(font: WallpaperStickerFont) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--font-${font}`).trim()
  return value || 'sans-serif'
}

/** 文字先画成图片，之后和其他贴图用同一套移动、旋转、描边逻辑 */
export async function renderStickerText(text: string, color: string, font: WallpaperStickerFont) {
  const content = text.trim() || ' '
  const style = `${font === 'sans' ? 700 : 500} ${TEXT_SIZE}px ${fontFamily(font)}`
  try {
    // 中日文字体按字符分片，先加载这段文字用到的分片
    await document.fonts.load(style, content)
  } catch {
    // 字体加载失败时用系统字体，不影响使用
  }
  const lines = content.split('\n')
  const measure = context2d(createCanvas(1, 1))
  measure.font = style
  const lineHeight = TEXT_SIZE * 1.25
  const width = Math.max(...lines.map((line) => measure.measureText(line).width))
  const scale = Math.min(1, 2400 / width)
  const pad = TEXT_SIZE * 0.2
  const canvas = createCanvas((width + pad * 2) * scale, (lines.length * lineHeight + pad) * scale)
  const context = context2d(canvas)
  context.scale(scale, scale)
  context.font = style
  context.fillStyle = color
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  lines.forEach((line, index) => {
    context.fillText(line, width / 2 + pad, pad / 2 + (index + 0.5) * lineHeight)
  })
  return markRaw(canvas)
}

export async function createTextSticker(text: string) {
  const source = await renderStickerText(text, '#ffffff', 'display')
  return createSticker('text', text, source, { text, shadow: true, size: 60, y: 0.3 })
}

/** 贴图在画布上的中心和尺寸（不含描边） */
export function stickerBox(sticker: WallpaperSticker, width: number, height: number) {
  const scale =
    ((sticker.size / 100) * Math.min(width, height)) /
    Math.max(sticker.source.width, sticker.source.height)
  return {
    x: sticker.x * width,
    y: sticker.y * height,
    width: sticker.source.width * scale,
    height: sticker.source.height * scale,
    scale,
  }
}

export function hitSticker(
  sticker: WallpaperSticker,
  point: { x: number; y: number },
  width: number,
  height: number,
) {
  const box = stickerBox(sticker, width, height)
  const angle = (sticker.rotation * Math.PI) / 180
  const dx = point.x - box.x
  const dy = point.y - box.y
  // 小贴图也保证有足够大的触摸范围
  const slop = Math.min(width, height) * 0.02
  return (
    Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) <= box.width / 2 + slop &&
    Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) <= box.height / 2 + slop
  )
}

/** 接近水平或垂直时吸附，手指旋转时容易摆正 */
export function normalizeRotation(degrees: number) {
  const value = ((((degrees + 180) % 360) + 360) % 360) - 180
  const nearest = Math.round(value / 90) * 90
  const snapped = Math.abs(value - nearest) < 2.5 ? nearest : value
  return snapped === -180 ? 180 : snapped
}
