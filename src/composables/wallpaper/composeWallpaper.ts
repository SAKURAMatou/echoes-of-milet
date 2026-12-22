import { photoToCanvas, placePhoto, resolveCells, type PlacedPhoto } from './layouts'
import { averageTone, type PhotoEffectRenderer, type PhotoLayers } from './photoEffects'
import { context2d, createCanvas } from './photoSource'
import { drawSticker } from './stickers'
import type {
  WallpaperCell,
  WallpaperPhoto,
  WallpaperRect,
  WallpaperSettings,
  WallpaperSticker,
} from './types'

const GRAIN_TILE = 256
let grainTile: HTMLCanvasElement | null = null

function getGrainTile() {
  if (grainTile) return grainTile
  grainTile = createCanvas(GRAIN_TILE, GRAIN_TILE)
  const context = context2d(grainTile)
  const image = context.createImageData(GRAIN_TILE, GRAIN_TILE)
  // 固定种子：导出和预览的颗粒完全相同
  let seed = 20190306
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const value = seed >>> 24
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value
    image.data[i + 3] = 255
  }
  context.putImageData(image, 0, 0)
  return grainTile
}

/** 手写圆角路径：旧版 Safari 没有 roundRect */
function addRoundRect(context: CanvasRenderingContext2D, rect: WallpaperRect, radius: number) {
  const { x, y, width, height } = rect
  const r = Math.min(radius, width / 2, height / 2)
  context.moveTo(x + r, y)
  context.arcTo(x + width, y, x + width, y + height, r)
  context.arcTo(x + width, y + height, x, y + height, r)
  context.arcTo(x, y + height, x, y, r)
  context.arcTo(x, y, x + width, y, r)
  context.closePath()
}

function drawPlaced(
  context: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  placed: PlacedPhoto,
) {
  context.translate(placed.centerX, placed.centerY)
  context.rotate(placed.angle)
  if (placed.flip) context.scale(-1, 1)
  context.drawImage(image, -placed.width / 2, -placed.height / 2, placed.width, placed.height)
}

/** 当前应该用哪张照片做模糊底；指定的照片被移除后回到第一张 */
export function backdropPhotoOf(photos: WallpaperPhoto[], settings: WallpaperSettings) {
  if (settings.backdropMode !== 'photo') return null
  return photos.find((photo) => photo.id === settings.backdropPhoto) || photos[0] || null
}

export interface ComposeInput {
  width: number
  height: number
  cells: WallpaperCell[]
  photos: WallpaperPhoto[]
  stickers: WallpaperSticker[]
  settings: WallpaperSettings
  /** 底色选择照片模糊时传入，铺满整个画面 */
  backdrop: HTMLCanvasElement | null
  layersOf: (photo: WallpaperPhoto, drawnEdge: number) => PhotoLayers
}

/** 预览和导出共用同一套绘制逻辑，只是画布尺寸不同 */
export function composeWallpaper(canvas: HTMLCanvasElement, input: ComposeInput) {
  const { width, height, cells, photos, stickers, settings, backdrop, layersOf } = input
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const context = context2d(canvas)
  const shortSide = Math.min(width, height)
  const radius = (settings.radius * shortSide) / 100
  const rects = resolveCells(cells, width, height, settings)
  const floating: { layer: HTMLCanvasElement; photo: WallpaperPhoto; rect: WallpaperRect }[] = []

  context.imageSmoothingQuality = 'high'
  context.fillStyle = settings.backdrop
  context.fillRect(0, 0, width, height)
  if (backdrop) {
    const scale = Math.max(width / backdrop.width, height / backdrop.height)
    const drawnWidth = backdrop.width * scale
    const drawnHeight = backdrop.height * scale
    context.drawImage(
      backdrop,
      (width - drawnWidth) / 2,
      (height - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
    )
    context.fillStyle = `rgba(0, 0, 0, ${(settings.backdropDim / 100) * 0.9})`
    context.fillRect(0, 0, width, height)
  }

  rects.forEach((rect, index) => {
    const photo = photos[index]
    context.save()
    context.beginPath()
    addRoundRect(context, rect, radius)
    context.clip()
    if (photo) {
      const drawn = placePhoto(photo, rect)
      const layers = layersOf(photo, Math.max(drawn.width, drawn.height))
      drawPlaced(context, layers.base, drawn)
      if (layers.subject) floating.push({ layer: layers.subject, photo, rect })
    } else {
      context.fillStyle = 'rgba(96, 113, 122, 0.16)'
      context.fillRect(rect.x, rect.y, rect.width, rect.height)
    }
    context.restore()
  })

  // 所有格子画完后再画出框人物，才能压在相邻照片上面；下沿仍然收在自己的格子里
  for (const { layer, photo, rect } of floating) {
    const drawn = placePhoto(photo, rect)
    const scale = photo.effect.subjectScale / 100
    const anchorX = photo.subject
      ? photoToCanvas(
          drawn,
          photo.subject.x + photo.subject.width / 2,
          photo.subject.y + photo.subject.height / 2,
        ).x
      : rect.x + rect.width / 2
    const anchorY = rect.y + rect.height
    context.save()
    context.beginPath()
    context.rect(0, 0, width, Math.max(0, rect.y + rect.height - radius))
    addRoundRect(context, rect, radius)
    context.clip()
    context.translate(anchorX, anchorY)
    context.scale(scale, scale)
    context.translate(-anchorX, -anchorY)
    drawPlaced(context, layer, drawn)
    context.restore()
  }

  for (const sticker of stickers) drawSticker(context, sticker, width, height)

  if (settings.vignette > 0) {
    const gradient = context.createRadialGradient(
      width / 2,
      height / 2,
      shortSide * 0.3,
      width / 2,
      height / 2,
      Math.hypot(width, height) / 2,
    )
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
    gradient.addColorStop(1, `rgba(0, 0, 0, ${(settings.vignette / 100) * 0.8})`)
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)
  }

  if (settings.grain > 0) {
    const pattern = context.createPattern(getGrainTile(), 'repeat')
    if (pattern) {
      const scale = shortSide / 720
      context.save()
      context.globalCompositeOperation = 'overlay'
      context.globalAlpha = (settings.grain / 100) * 0.42
      context.scale(scale, scale)
      context.fillStyle = pattern
      context.fillRect(0, 0, width / scale, height / scale)
      context.restore()
    }
  }
}

export type WallpaperFormat = 'image/png' | 'image/jpeg'

export async function exportWallpaper(
  renderer: PhotoEffectRenderer,
  input: Omit<ComposeInput, 'layersOf' | 'backdrop'>,
  type: WallpaperFormat,
): Promise<Blob> {
  const canvas = createCanvas(input.width, input.height)
  const temporary: PhotoLayers[] = []
  const target = averageTone(input.photos)
  const backdropPhoto = backdropPhotoOf(input.photos, input.settings)
  const backdrop = backdropPhoto
    ? renderer.blurredBackdrop(backdropPhoto, input.settings.backdropBlur)
    : null
  try {
    composeWallpaper(canvas, {
      ...input,
      backdrop,
      layersOf: (photo, drawnEdge) => {
        const edge = Math.ceil(
          drawnEdge * (photo.effect.popOut ? photo.effect.subjectScale / 100 : 1),
        )
        const layers = renderer.render(photo, photo.source, target, input.settings.unify, edge)
        temporary.push(layers)
        return layers
      },
    })
    if (renderer.lost) throw new Error('WEBGL_LOST')
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.94))
    if (!blob) throw new Error('EXPORT_FAILED')
    return blob
  } finally {
    canvas.width = canvas.height = 0
    if (backdrop) backdrop.width = backdrop.height = 0
    for (const { base, subject } of temporary) {
      base.width = base.height = 0
      if (subject) subject.width = subject.height = 0
    }
  }
}
