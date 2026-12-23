import { popOutPath, resolveCells, type ResolvedCell } from './dividers'
import { photoToCanvas, placePhoto, type PlacedPhoto } from './layouts'
import { averageTone, type PhotoEffectRenderer, type PhotoLayers } from './photoEffects'
import { context2d, createCanvas } from './photoSource'
import { drawLayer, renderLayerImage, type LayerImage } from './layerImage'
import { stickerBox } from './stickers'
import { renderTexture } from './textures'
import { renderTiles } from './tiles'
import { drawWatermark, loadWatermarkFonts } from './watermark'
import type {
  WallpaperLayout,
  WallpaperPhoto,
  WallpaperSettings,
  WallpaperSticker,
  WallpaperTile,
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

function backdropGradient(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: WallpaperSettings,
) {
  const angle = (settings.backdropAngle * Math.PI) / 180
  const reach = (Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height) / 2
  const dx = Math.sin(angle) * reach
  const dy = -Math.cos(angle) * reach
  const gradient = context.createLinearGradient(
    width / 2 - dx,
    height / 2 - dy,
    width / 2 + dx,
    height / 2 + dy,
  )
  gradient.addColorStop(0, settings.backdrop)
  gradient.addColorStop(1, settings.backdrop2)
  return gradient
}

/** 当前应该用哪张照片做模糊底；指定的照片被移除后回到第一张 */
export function backdropPhotoOf(photos: WallpaperPhoto[], settings: WallpaperSettings) {
  if (settings.backdropMode !== 'photo') return null
  return photos.find((photo) => photo.id === settings.backdropPhoto) || photos[0] || null
}

function drawTexture(
  context: CanvasRenderingContext2D,
  texture: HTMLCanvasElement,
  settings: WallpaperSettings,
  width: number,
  height: number,
) {
  context.save()
  context.globalCompositeOperation = settings.textureBlend
  context.globalAlpha = settings.textureStrength / 100
  context.drawImage(texture, 0, 0, width, height)
  context.restore()
}

export interface ComposeInput {
  width: number
  height: number
  /** null 表示自由图层模式，不画格子 */
  layout: WallpaperLayout
  photos: WallpaperPhoto[]
  stickers: WallpaperSticker[]
  settings: WallpaperSettings
  /** 底色选择照片模糊时传入，铺满整个画面 */
  backdrop: HTMLCanvasElement | null
  /** 已按画面比例生成好的纹理 */
  texture: HTMLCanvasElement | null
  /** 一张照片都没有时画出浅色底，只用于预览 */
  placeholder?: boolean
  /** 画上角落里的站点标记；编辑时不画，锁屏 / 桌面预览和成品里才有 */
  watermark?: boolean
  layersOf: (photo: WallpaperPhoto, drawnEdge: number) => PhotoLayers
  imageOf: (sticker: WallpaperSticker, drawnEdge: number) => LayerImage
}

/** 预览和导出共用同一套绘制逻辑，只是画布尺寸不同 */
export function composeWallpaper(canvas: HTMLCanvasElement, input: ComposeInput) {
  const { width, height, layout, photos, stickers, settings, layersOf, imageOf } = input
  const { backdrop, texture } = input
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const context = context2d(canvas)
  const shortSide = Math.min(width, height)
  const radius = (settings.radius * shortSide) / 100
  const cells = resolveCells(layout, width, height, settings)
  const floating: { layer: HTMLCanvasElement; photo: WallpaperPhoto; cell: ResolvedCell }[] = []

  context.imageSmoothingQuality = 'high'
  context.fillStyle =
    settings.backdropMode === 'gradient'
      ? backdropGradient(context, width, height, settings)
      : settings.backdrop
  context.fillRect(0, 0, width, height)
  if (backdrop) {
    const dim = settings.backdropMode === 'tiles' ? settings.tileDim : settings.backdropDim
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
    context.fillStyle = `rgba(0, 0, 0, ${(dim / 100) * 0.9})`
    context.fillRect(0, 0, width, height)
  }

  if (texture && settings.textureScope === 'backdrop') {
    drawTexture(context, texture, settings, width, height)
  }

  cells.forEach((cell, index) => {
    const photo = photos[index]
    context.save()
    context.clip(new Path2D(cell.path))
    if (photo) {
      const drawn = placePhoto(photo, cell)
      const layers = layersOf(photo, Math.max(drawn.width, drawn.height))
      drawPlaced(context, layers.base, drawn)
      if (layers.subject) floating.push({ layer: layers.subject, photo, cell })
    } else if (input.placeholder) {
      context.fillStyle = 'rgba(96, 113, 122, 0.16)'
      context.fillRect(cell.x, cell.y, cell.width, cell.height)
    }
    context.restore()
  })

  // 所有格子画完后再画出框人物，才能压在相邻照片上面；下沿仍然收在自己的格子里
  for (const { layer, photo, cell } of floating) {
    const drawn = placePhoto(photo, cell)
    const scale = photo.effect.subjectScale / 100
    const anchorX = photo.subject
      ? photoToCanvas(
          drawn,
          photo.subject.x + photo.subject.width / 2,
          photo.subject.y + photo.subject.height / 2,
        ).x
      : cell.x + cell.width / 2
    const anchorY = cell.y + cell.height
    context.save()
    context.clip(new Path2D(popOutPath(cell, width, radius)))
    context.translate(anchorX, anchorY)
    context.scale(scale, scale)
    context.translate(-anchorX, -anchorY)
    drawPlaced(context, layer, drawn)
    context.restore()
  }

  for (const sticker of stickers) {
    if (!sticker.visible) continue
    const box = stickerBox(sticker, width, height)
    drawLayer(context, sticker, imageOf(sticker, Math.max(box.width, box.height)), width, height)
  }

  if (texture && settings.textureScope === 'all') {
    drawTexture(context, texture, settings, width, height)
  }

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

  if (input.watermark) drawWatermark(context, width, height)
}

export type WallpaperFormat = 'image/png' | 'image/jpeg'

export async function exportWallpaper(
  renderer: PhotoEffectRenderer,
  input: Omit<ComposeInput, 'layersOf' | 'imageOf' | 'backdrop' | 'texture' | 'watermark'> & {
    tiles: WallpaperTile[]
    textureImage: WallpaperTile | null
  },
  type: WallpaperFormat,
): Promise<Blob> {
  await loadWatermarkFonts()
  const canvas = createCanvas(input.width, input.height)
  const temporary: PhotoLayers[] = []
  let current: { source: HTMLCanvasElement; image: LayerImage } | null = null
  const release = () => {
    if (current && current.image.canvas !== current.source) {
      current.image.canvas.width = current.image.canvas.height = 0
    }
    current = null
  }
  const target = averageTone(input.photos)
  const backdropPhoto = backdropPhotoOf(input.photos, input.settings)
  const { tiles, settings, width, height } = input
  const backdrop =
    settings.backdropMode === 'tiles' && tiles.length
      ? renderTiles(renderer, tiles, settings, width, height, width / height)
      : backdropPhoto
        ? renderer.blurredBackdrop(backdropPhoto, settings.backdropBlur)
        : null
  const texture = renderTexture(renderer, settings, input.textureImage, width, height)
  try {
    composeWallpaper(canvas, {
      ...input,
      watermark: true,
      backdrop,
      texture,
      layersOf: (photo, drawnEdge) => {
        const edge = Math.ceil(
          drawnEdge * (photo.effect.popOut ? photo.effect.subjectScale / 100 : 1),
        )
        const layers = renderer.render(photo, photo.source, target, input.settings.unify, edge)
        temporary.push(layers)
        return layers
      },
      imageOf: (sticker, drawnEdge) => {
        // 逐层生成并在画完后立即释放，十几层大图不会同时占用内存
        release()
        current = { source: sticker.source, image: renderLayerImage(renderer, sticker, drawnEdge) }
        return current.image
      },
    })
    if (renderer.lost) throw new Error('WEBGL_LOST')
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.94))
    if (!blob) throw new Error('EXPORT_FAILED')
    return blob
  } finally {
    canvas.width = canvas.height = 0
    release()
    if (backdrop) backdrop.width = backdrop.height = 0
    if (texture) texture.width = texture.height = 0
    for (const { base, subject } of temporary) {
      base.width = base.height = 0
      if (subject) subject.width = subject.height = 0
    }
  }
}
