import { popOutPath, resolveCells, type ResolvedCell } from './dividers'
import { isExposed, photoToCanvas, placePhoto, type PlacedPhoto } from './layouts'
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

type Canvas = HTMLCanvasElement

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

/** 一个方向上依次是：前面空出的一段、照片本身、后面空出的一段；from 和 share 是取照片的哪一部分 */
function spans(start: number, size: number, cellStart: number, cellSize: number) {
  const before = start - cellStart
  const after = cellStart + cellSize - start - size
  const band = (gap: number) => Math.min(gap / size, 0.12)
  return [
    { middle: start - before / 2, length: before, from: 0, share: band(before), mirror: true },
    { middle: start + size / 2, length: size, from: 0, share: 1, mirror: false },
    {
      middle: start + size + after / 2,
      length: after,
      from: 1 - band(after),
      share: band(after),
      mirror: true,
    },
  ].filter(({ length }) => length > 0)
}

/** 照片露出的边缘不透明、往里渐渐透明的一张遮罩，铺满照片使用 */
function fadeMask(drawn: PlacedPhoto) {
  const { width, height, needX, needY, offsetY } = drawn
  const offsetX = drawn.flip ? -drawn.offsetX : drawn.offsetX
  const canvas = createCanvas(256, 256)
  const mask = context2d(canvas)
  const most = Math.min(needX, needY) * 0.1
  const fade = (gap: number, size: number, from: [number, number], to: [number, number]) => {
    // 刚露出一点时只淡出一点，拖动过程中不会突然变样
    const reach = Math.min(most, gap, size * 0.3) / size
    if (gap <= 0.5) return
    const gradient = mask.createLinearGradient(
      from[0] * 256,
      from[1] * 256,
      (from[0] + (to[0] - from[0]) * reach) * 256,
      (from[1] + (to[1] - from[1]) * reach) * 256,
    )
    gradient.addColorStop(0, 'rgba(0, 0, 0, 1)')
    gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)')
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    mask.fillStyle = gradient
    mask.fillRect(0, 0, 256, 256)
  }
  const gapX = (needX - width) / 2
  const gapY = (needY - height) / 2
  fade(gapX + offsetX, width, [0, 0], [1, 0])
  fade(gapX - offsetX, width, [1, 0], [0, 0])
  fade(gapY + offsetY, height, [0, 0], [0, 1])
  fade(gapY - offsetY, height, [0, 1], [0, 0])
  return canvas
}

/** 出框的人物在照片边缘处本来是切断的，露出来时让它淡出 */
function fadeOut(layer: Canvas, drawn: PlacedPhoto) {
  const canvas = createCanvas(layer.width, layer.height)
  const context = context2d(canvas)
  context.drawImage(layer, 0, 0)
  const mask = fadeMask(drawn)
  context.globalCompositeOperation = 'destination-out'
  context.drawImage(mask, 0, 0, canvas.width, canvas.height)
  mask.width = mask.height = 0
  return canvas
}

/**
 * 照片没盖住格子时垫在下面的一层，范围正好是格子（照片坐标系，已旋转）。
 * 照片背景换成了纯色或渐变就直接延伸颜色，其余从照片边缘往外延伸再模糊。
 */
function spareOf(photo: WallpaperPhoto, drawn: PlacedPhoto, input: ComposeInput, base: Canvas) {
  const { background, color, color2 } = photo.effect
  const { width, height, needX, needY, offsetY } = drawn
  // 翻转后的画面左右相反
  const offsetX = drawn.flip ? -drawn.offsetX : drawn.offsetX
  const left = -needX / 2 - offsetX
  const top = -needY / 2 - offsetY
  const replaced = photo.mask && (background === 'color' || background === 'gradient')
  const scale = 240 / Math.max(needX, needY)
  const plate = createCanvas(
    Math.max(2, Math.round(needX * scale)),
    Math.max(2, Math.round(needY * scale)),
  )
  const paint = context2d(plate)
  paint.scale(plate.width / needX, plate.height / needY)
  paint.translate(-left, -top)
  if (replaced) {
    const gradient = paint.createLinearGradient(0, -height / 2, 0, height / 2)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, background === 'gradient' ? color2 : color)
    paint.fillStyle = gradient
    paint.fillRect(left, top, needX, needY)
  } else {
    // 最靠边的一条镜像后拉伸出去：颜色和照片边缘接得上，又不会再出现一个人
    const image = input.softOf(base)
    for (const y of spans(-height / 2, height, top, needY)) {
      for (const x of spans(-width / 2, width, left, needX)) {
        paint.save()
        paint.translate(x.middle, y.middle)
        paint.scale(x.mirror ? -1 : 1, y.mirror ? -1 : 1)
        paint.drawImage(
          image,
          x.from * image.width,
          y.from * image.height,
          x.share * image.width,
          y.share * image.height,
          // 多画一点，避免相邻两块之间露出细缝
          -x.length / 2 - 1 / scale,
          -y.length / 2 - 1 / scale,
          x.length + 2 / scale,
          y.length + 2 / scale,
        )
        paint.restore()
      }
    }
  }
  const soft = replaced ? plate : input.blur(plate)
  if (soft !== plate) plate.width = plate.height = 0

  const edge = () => {
    const canvas = createCanvas(256, 256)
    const context = context2d(canvas)
    const [unitX, unitY] = [soft.width / needX, soft.height / needY]
    context.drawImage(
      soft,
      (-width / 2 - left) * unitX,
      (-height / 2 - top) * unitY,
      width * unitX,
      height * unitY,
      0,
      0,
      256,
      256,
    )
    const keep = fadeMask(drawn)
    context.globalCompositeOperation = 'destination-in'
    context.drawImage(keep, 0, 0)
    keep.width = keep.height = 0
    return canvas
  }
  return { soft, left, top, edge }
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
  /** 处理好的照片的模糊版，照片没盖住格子时用；由调用方缓存和释放 */
  softOf: (base: HTMLCanvasElement) => HTMLCanvasElement
  /** 强模糊一张小图，返回新的画布 */
  blur: (source: HTMLCanvasElement) => HTMLCanvasElement
  /** 正在拖动的照片：格子外的部分画成半透明，方便找要显示的内容 */
  dragging?: WallpaperPhoto | null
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
      const spare =
        photo.placement.spare !== 'backdrop' && isExposed(drawn)
          ? spareOf(photo, drawn, input, layers.base)
          : null
      if (spare) {
        context.save()
        context.translate(drawn.centerX, drawn.centerY)
        context.rotate(drawn.angle)
        if (drawn.flip) context.scale(-1, 1)
        // 多画一像素，盖住格子边缘的半透明过渡
        context.drawImage(
          spare.soft,
          spare.left - 1,
          spare.top - 1,
          drawn.needX + 2,
          drawn.needY + 2,
        )
        context.restore()
      }
      context.save()
      drawPlaced(context, layers.base, drawn)
      context.restore()
      if (spare) {
        const edge = spare.edge()
        drawPlaced(context, edge, drawn)
        edge.width = edge.height = 0
        spare.soft.width = spare.soft.height = 0
      }
      if (layers.subject) floating.push({ layer: layers.subject, photo, cell })
    } else if (input.placeholder) {
      context.fillStyle = 'rgba(96, 113, 122, 0.16)'
      context.fillRect(cell.x, cell.y, cell.width, cell.height)
    }
    context.restore()
  })

  const held = photos.findIndex((photo) => photo.id === input.dragging?.id)
  if (cells[held]) {
    const drawn = placePhoto(photos[held], cells[held])
    const outside = new Path2D()
    outside.rect(0, 0, width, height)
    outside.addPath(new Path2D(cells[held].path))
    context.save()
    context.clip(outside, 'evenodd')
    context.globalAlpha = 0.35
    drawPlaced(context, layersOf(photos[held], Math.max(drawn.width, drawn.height)).base, drawn)
    context.restore()
  }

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
    const faded = photo.placement.spare !== 'backdrop' && isExposed(drawn)
    const figure = faded ? fadeOut(layer, drawn) : layer
    drawPlaced(context, figure, drawn)
    context.restore()
    if (faded) figure.width = figure.height = 0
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
  input: Omit<
    ComposeInput,
    'layersOf' | 'imageOf' | 'softOf' | 'blur' | 'dragging' | 'backdrop' | 'texture' | 'watermark'
  > & {
    tiles: WallpaperTile[]
    textureImage: WallpaperTile | null
  },
  type: WallpaperFormat,
): Promise<Blob> {
  await loadWatermarkFonts()
  const canvas = createCanvas(input.width, input.height)
  const temporary: PhotoLayers[] = []
  const softened = new Map<HTMLCanvasElement, HTMLCanvasElement>()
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
      blur: (source) => renderer.blurImage(source, 100),
      softOf: (base) => {
        let soft = softened.get(base)
        if (!soft) softened.set(base, (soft = renderer.soften(base)))
        return soft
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
    for (const soft of softened.values()) soft.width = soft.height = 0
    for (const { base, subject } of temporary) {
      base.width = base.height = 0
      if (subject) subject.width = subject.height = 0
    }
  }
}
