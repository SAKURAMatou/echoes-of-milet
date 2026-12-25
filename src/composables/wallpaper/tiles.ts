import { markRaw } from 'vue'

import { tileIdOf } from './design'
import type { PhotoEffectRenderer } from './photoEffects'
import { context2d, createCanvas, loadImage, scaledCopy } from './photoSource'
import { createId, type WallpaperPhoto, type WallpaperSettings, type WallpaperTile } from './types'

export const MAX_TILES = 60
/** 4K 画面分成二十几格时，每格约六七百像素 */
const TILE_EDGE = 800

export async function createTile(
  url: string,
  name: string,
  maxEdge = TILE_EDGE,
): Promise<WallpaperTile> {
  const image = await loadImage(url)
  const source = scaledCopy(image, image.naturalWidth, image.naturalHeight, maxEdge)
  image.src = ''
  return { id: createId('tile'), name, source: markRaw(source) }
}

export async function createTileFromFile(file: File) {
  const url = URL.createObjectURL(file)
  try {
    return await createTile(url, file.name)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 预览图已经足够清晰；复制一份，照片移除后铺底不受影响 */
export function createTileFromPhoto(photo: WallpaperPhoto): WallpaperTile {
  const { width, height } = photo.preview
  const source = scaledCopy(photo.preview, width, height, TILE_EDGE)
  return { id: tileIdOf(photo), name: photo.name, source: markRaw(source) }
}

export interface PlacedTile {
  /** 用第几张图 */
  index: number
  /** 相对整个画面的比例 */
  x: number
  y: number
  width: number
  height: number
}

/** 可重复的随机数：同一个编号，预览和导出排出来完全一样 */
export function createRandom(seed: number) {
  let state = (seed * 2654435761) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

const touches = (a: PlacedTile, b: PlacedTile) =>
  a.x < b.x + b.width + 0.01 &&
  b.x < a.x + a.width + 0.01 &&
  a.y < b.y + b.height + 0.01 &&
  b.y < a.y + a.height + 0.01

/**
 * 把画面不断切成大小不一的格子，再给每格挑宽高比最接近的图。
 * 切分保证铺满不露底；图不够时重复使用，但不让同一张相邻。
 */
export function arrangeTiles(
  aspects: number[],
  ratio: number,
  options: { count: number; seed: number; overlap: number },
): PlacedTile[] {
  if (!aspects.length) return []
  const random = createRandom(options.seed)
  const cells: PlacedTile[] = [{ index: 0, x: 0, y: 0, width: 1, height: 1 }]
  while (cells.length < options.count) {
    // 总是切较大的格子，带一点随机，避免大小过于平均
    let target = 0
    let best = 0
    cells.forEach((cell, index) => {
      const score = cell.width * cell.height * (0.55 + random() * 0.9)
      if (score > best) {
        best = score
        target = index
      }
    })
    const [cell] = cells.splice(target, 1)
    const share = 0.36 + random() * 0.28
    if (cell.width * ratio > cell.height * (0.85 + random() * 0.3)) {
      const width = cell.width * share
      cells.push({ ...cell, width }, { ...cell, x: cell.x + width, width: cell.width - width })
    } else {
      const height = cell.height * share
      cells.push({ ...cell, height }, { ...cell, y: cell.y + height, height: cell.height - height })
    }
  }

  const order = cells.map((cell) => ({ cell, key: random() })).sort((a, b) => a.key - b.key)
  const uses = aspects.map(() => 0)
  const placed: PlacedTile[] = []
  for (const { cell } of order) {
    const aspect = (cell.width * ratio) / cell.height
    let best = Infinity
    aspects.forEach((own, index) => {
      const beside = placed.some((other) => other.index === index && touches(other, cell))
      const score =
        uses[index] * 3 + (beside ? 5 : 0) + Math.abs(Math.log(own / aspect)) + random() * 0.2
      if (score < best) {
        best = score
        cell.index = index
      }
    })
    uses[cell.index] += 1
    placed.push(cell)
  }

  // 各边随机向外伸出一点，后画的压住先画的，形成错落叠放的样子
  const reach = (options.overlap / 100) * 0.32
  return placed.map((cell) => {
    const left = random() * reach * cell.width
    const top = random() * reach * cell.height
    return {
      index: cell.index,
      x: cell.x - left,
      y: cell.y - top,
      width: cell.width + left + random() * reach * cell.width,
      height: cell.height + top + random() * reach * cell.height,
    }
  })
}

/** 影响铺底外观的设置，缓存时用来判断要不要重画 */
export function tilesKey(tiles: WallpaperTile[], settings: WallpaperSettings) {
  const { tileCount: count, tileGap, tileOverlap, tileSeed } = settings
  const { tileSaturation, tileTint, tileTintAmount, backdrop } = settings
  return JSON.stringify([
    tiles.map(({ id }) => id),
    [count, tileGap, tileOverlap, tileSeed, tileSaturation, tileTint, tileTintAmount, backdrop],
  ])
}

export function renderTiles(
  effects: PhotoEffectRenderer,
  tiles: WallpaperTile[],
  settings: WallpaperSettings,
  width: number,
  height: number,
  /** 成品的宽高比；预览尺寸取整后略有出入，统一用它才能排得一样 */
  ratio: number,
) {
  const canvas = createCanvas(width, height)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  context.fillStyle = settings.backdrop
  context.fillRect(0, 0, width, height)
  const aspects = tiles.map(({ source }) => source.width / source.height)
  const placed = arrangeTiles(aspects, ratio, {
    count: settings.tileCount,
    seed: settings.tileSeed,
    overlap: settings.tileOverlap,
  })
  const inset = ((settings.tileGap / 100) * Math.min(width, height)) / 2
  for (const tile of placed) {
    const { source } = tiles[tile.index]
    // 对齐到整数像素，相邻的图之间不会出现细缝
    const x = Math.round(tile.x * width + inset)
    const y = Math.round(tile.y * height + inset)
    const w = Math.round((tile.x + tile.width) * width - inset) - x
    const h = Math.round((tile.y + tile.height) * height - inset) - y
    if (w < 1 || h < 1) continue
    const scale = Math.max(w / source.width, h / source.height)
    const sourceWidth = w / scale
    const sourceHeight = h / scale
    context.drawImage(
      source,
      (source.width - sourceWidth) / 2,
      (source.height - sourceHeight) * 0.42,
      sourceWidth,
      sourceHeight,
      x,
      y,
      w,
      h,
    )
  }
  if (!settings.tileSaturation && !settings.tileTintAmount) return canvas
  const graded = effects.gradeLayer(canvas, {
    brightness: 0,
    contrast: 0,
    saturation: settings.tileSaturation,
    warmth: 0,
    tint: settings.tileTint,
    tintAmount: settings.tileTintAmount,
  })
  canvas.width = canvas.height = 0
  return graded
}
