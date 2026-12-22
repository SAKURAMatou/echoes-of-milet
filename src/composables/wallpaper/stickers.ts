import { markRaw } from 'vue'

import { context2d, createCanvas, loadImage, scaledCopy } from './photoSource'
import type { PhotoEffectRenderer } from './photoEffects'
import type { WallpaperPhoto, WallpaperSticker, WallpaperStickerFont } from './types'

export const MAX_STICKERS = 8
const MAX_STICKER_EDGE = 1400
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
    x: 0.5,
    y: 0.5,
    size: 60,
    rotation: 0,
    flip: false,
    opacity: 100,
    outline: 0,
    shadow: false,
    text: '',
    color: '#ffffff',
    font: 'display',
    ...options,
  }
}

/** 把照片里的人物裁成贴图；照片必须已经完成抠图 */
export function createSubjectSticker(renderer: PhotoEffectRenderer, photo: WallpaperPhoto) {
  if (!photo.subject) throw new Error('SUBJECT_MISSING')
  const { subject: layer } = renderer.render(
    // 用纯色背景模式渲染，边缘会去掉原背景的颜色
    { ...photo, effect: { ...photo.effect, background: 'color', popOut: true } },
    photo.source,
    photo.stats,
    0,
    2400,
  )
  if (!layer) throw new Error('SUBJECT_MISSING')
  const pad = 0.03
  const left = Math.max(0, photo.subject.x - pad) * layer.width
  const top = Math.max(0, photo.subject.y - pad) * layer.height
  const right = Math.min(1, photo.subject.x + photo.subject.width + pad) * layer.width
  const bottom = Math.min(1, photo.subject.y + photo.subject.height + pad) * layer.height
  const scale = Math.min(1, MAX_STICKER_EDGE / Math.max(right - left, bottom - top))
  const canvas = createCanvas((right - left) * scale, (bottom - top) * scale)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  context.drawImage(layer, left, top, right - left, bottom - top, 0, 0, canvas.width, canvas.height)
  layer.width = layer.height = 0
  return createSticker('subject', photo.name, canvas, { outline: 30, shadow: true, size: 70 })
}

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

const outlined = new WeakMap<HTMLCanvasElement, { outline: number; canvas: HTMLCanvasElement }>()

function outlineWidth(sticker: WallpaperSticker) {
  const edge = Math.max(sticker.source.width, sticker.source.height)
  return Math.round((sticker.outline / 100) * edge * 0.05)
}

/** 白色描边：把剪影沿一圈方向各画一次，再叠上原图 */
function withOutline(sticker: WallpaperSticker) {
  const width = outlineWidth(sticker)
  if (!width) return sticker.source
  const cached = outlined.get(sticker.source)
  if (cached?.outline === sticker.outline) return cached.canvas
  const { source } = sticker
  const silhouette = createCanvas(source.width, source.height)
  const tint = context2d(silhouette)
  tint.drawImage(source, 0, 0)
  tint.globalCompositeOperation = 'source-in'
  tint.fillStyle = '#ffffff'
  tint.fillRect(0, 0, source.width, source.height)
  const canvas = createCanvas(source.width + width * 2, source.height + width * 2)
  const context = context2d(canvas)
  for (let i = 0; i < 40; i += 1) {
    const angle = (i / 40) * Math.PI * 2
    context.drawImage(silhouette, width + Math.cos(angle) * width, width + Math.sin(angle) * width)
  }
  context.drawImage(source, width, width)
  silhouette.width = silhouette.height = 0
  outlined.set(source, { outline: sticker.outline, canvas })
  return canvas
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

export function drawSticker(
  context: CanvasRenderingContext2D,
  sticker: WallpaperSticker,
  width: number,
  height: number,
) {
  const box = stickerBox(sticker, width, height)
  const image = withOutline(sticker)
  const drawnWidth = image.width * box.scale
  const drawnHeight = image.height * box.scale
  context.save()
  context.globalAlpha = sticker.opacity / 100
  if (sticker.shadow) {
    const unit = Math.min(width, height)
    context.shadowColor = 'rgba(11, 18, 40, 0.42)'
    context.shadowBlur = unit * 0.022
    context.shadowOffsetY = unit * 0.008
  }
  context.translate(box.x, box.y)
  context.rotate((sticker.rotation * Math.PI) / 180)
  if (sticker.flip) context.scale(-1, 1)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, -drawnWidth / 2, -drawnHeight / 2, drawnWidth, drawnHeight)
  context.restore()
}

/** 接近水平或垂直时吸附，手指旋转时容易摆正 */
export function normalizeRotation(degrees: number) {
  const value = ((((degrees + 180) % 360) + 360) % 360) - 180
  const nearest = Math.round(value / 90) * 90
  const snapped = Math.abs(value - nearest) < 2.5 ? nearest : value
  return snapped === -180 ? 180 : snapped
}
