import { fusionRows, groupSpots, overlapBands, splitRows, type PersonSpot } from './arrange'
import { isPhotoTile, tileIdOf } from './design'
import { GHOST, GLOW, PALE } from './layerEffects'
import { photoCornerColors } from './photoSource'
import type { PhotoEffectRenderer } from './photoEffects'
import { createPhotoSticker, createSubjectSticker } from './stickers'
import { createTileFromPhoto } from './tiles'
import type { WallpaperPhoto, WallpaperSettings, WallpaperSticker, WallpaperTile } from './types'

/**
 * 四种构图都会用上全部照片，按张数安排位置。
 * fusion：照片首尾相融，多了就分行；ghost：第一张做大的虚影，其余抠出人物围在周围；
 * moodboard：小图铺满背景，人物带柔和光边；
 * lineup：大理石底，人物像合影一样站成一排或几排，旁边淡入一张大头像
 */
export type CompositionId = 'fusion' | 'ghost' | 'moodboard' | 'lineup'

export interface Composition {
  layers: WallpaperSticker[]
  settings: Partial<WallpaperSettings>
  /** 需要换掉铺底小图时才有 */
  tiles?: WallpaperTile[]
}

/** 第一张照片单独做大图，其余抠出人物；只有一张照片时两处都用它 */
export function cutoutPhotos(photos: WallpaperPhoto[]) {
  return photos.length > 1 ? photos.slice(1) : photos.slice(0, 1)
}

export function fusionLayers(photos: WallpaperPhoto[], width: number, height: number): Composition {
  const rows = fusionRows(photos.length, width, height)
  const down = overlapBands(rows.length)
  const layers: WallpaperSticker[] = []
  rows.forEach((size, row) => {
    const across = overlapBands(size)
    const bandWidth = width * across.size
    const bandHeight = height * down.size
    for (let column = 0; column < size; column += 1) {
      const photo = photos[layers.length]
      layers.push(
        Object.assign(createPhotoSticker(photo, bandWidth / bandHeight), {
          x: across.centers[column],
          y: down.centers[row],
          size: (Math.max(bandWidth, bandHeight) / Math.min(width, height)) * 100,
          // 下层保持完整，上层渐隐，相融处才不会透出底色
          fadeLeft: column ? across.fade : 0,
          fadeTop: row ? down.fade : 0,
        }),
      )
    }
  })
  return { layers, settings: {} }
}

/** 按算好的位置放一个人物；底边压在位置的底边上，两侧按 bleed 允许稍微出画 */
function standAt(
  layer: WallpaperSticker,
  spot: PersonSpot,
  width: number,
  height: number,
  bleed = 0,
) {
  const { source } = layer
  const scale = Math.min(
    (height * spot.height) / source.height,
    (width * spot.width) / source.width,
  )
  const half = (source.width * scale) / 2 / width
  const edge = Math.min(0.5, half * (1 - bleed))
  // 照片边缘截断身体的一侧会留下竖直硬边，朝画面内的那一侧渐隐掉
  const { x: left, width: extent } = layer.region!
  const x = Math.min(1 - edge, Math.max(edge, spot.x))
  return Object.assign(layer, {
    x,
    y: spot.bottom - (source.height * scale) / 2 / height,
    size: (Math.max(source.width, source.height) * scale * 100) / Math.min(width, height),
    fadeLeft: left < 0.01 && x - half > 0.01 ? 14 : 0,
    fadeRight: left + extent > 0.99 && x + half < 0.99 ? 14 : 0,
    // 后排的底边悬在画面中间，前排没挡住的地方要淡掉
    fadeBottom: spot.row ? 22 : 0,
  })
}

/** 一排站几个人：太多会挤得很小，太少又要站很多排 */
const perRow = (count: number, wide: boolean) => (wide ? (count > 8 ? 6 : 4) : count > 6 ? 4 : 3)

/** 后排先画；同一排里越靠中间越在前面 */
function stackOrder(items: { layer: WallpaperSticker; spot: PersonSpot }[]) {
  return [...items]
    .sort((a, b) => b.spot.row - a.spot.row || b.spot.depth - a.spot.depth)
    .map(({ layer }) => layer)
}

/** 铺满画面高度的大幅虚影；只取头肩，远景照片里的人物也能放大 */
export function createGhost(photo: WallpaperPhoto, width: number, height: number, x = 0.5) {
  const wide = width > height
  const ghostWidth = wide ? height * 1.05 : width
  const ghostHeight = wide ? height : height * 0.68
  const { subject } = photo
  const limit = subject ? Math.min(1, Math.max(0.35, subject.height * 0.66)) : 1
  return Object.assign(createPhotoSticker(photo, ghostWidth / ghostHeight, limit), {
    ...GHOST,
    x,
    y: wide ? 0.5 : 0.34,
    size: (Math.max(ghostWidth, ghostHeight) / Math.min(width, height)) * 100,
    fadeLeft: wide ? 40 : 0,
    fadeRight: wide ? 40 : 0,
    fadeBottom: 45,
  } satisfies Partial<WallpaperSticker>)
}

export function ghostLayers(
  renderer: PhotoEffectRenderer,
  photos: WallpaperPhoto[],
  width: number,
  height: number,
): Composition {
  const wide = width > height
  const short = Math.min(width, height)
  const people = cutoutPhotos(photos).filter((photo) => photo.subject)
  const pair = people.length > 1

  const ghost = createGhost(photos[0], width, height, wide && !pair ? 0.36 : 0.5)

  const beside = () =>
    people.map((photo, index) => {
      const layer = createSubjectSticker(renderer, photo, 'layers')
      const { source } = layer
      const scale = Math.min(
        (height * (wide ? 0.94 : 0.52)) / source.height,
        (width * (wide ? 0.46 : pair ? 0.66 : 0.9)) / source.width,
      )
      const x = pair ? [wide ? 0.21 : 0.3, wide ? 0.79 : 0.7][index] : wide ? 0.74 : 0.5
      // 照片边缘截断身体的一侧会留下竖直硬边，朝画面内的那一侧渐隐掉
      const { x: left, width: extent } = layer.region!
      const cutLeft = left < 0.01
      const cutRight = left + extent > 0.99
      return Object.assign(layer, {
        fadeLeft: cutLeft && x > 0.3 ? 16 : 0,
        fadeRight: cutRight && x < 0.7 ? 16 : 0,
        x,
        y: 1 - (source.height * scale) / 2 / height,
        size: (Math.max(source.width, source.height) * scale * 100) / short,
      })
    })

  // 三个人以上围成一圈，中间的矮一些，露出虚影的脸
  const around = () => {
    const spots = groupSpots(people.length, {
      perRow: perRow(people.length, wide),
      area: 1,
      total: wide ? 0.92 : 0.56,
      overlap: wide ? 1.5 : 1.9,
    })
    return stackOrder(
      people.map((photo, index) => {
        const spot = spots[index]
        const tall = spot.height * (wide ? 0.62 + spot.depth * 0.38 : 0.86 + spot.depth * 0.14)
        const layer = createSubjectSticker(renderer, photo, 'layers')
        return { spot, layer: standAt(layer, { ...spot, height: tall }, width, height, 0.24) }
      }),
    )
  }
  const cutouts = people.length > 2 ? around() : beside()

  const [from, to] = photoCornerColors(people[0] ?? photos[0])
  return {
    layers: [ghost, ...cutouts],
    settings: { backdropMode: 'gradient', backdrop: from, backdrop2: to, backdropAngle: 135 },
  }
}

export function moodboardLayers(
  renderer: PhotoEffectRenderer,
  photos: WallpaperPhoto[],
  tiles: WallpaperTile[],
  width: number,
  height: number,
): Composition {
  const wide = width > height
  const short = Math.min(width, height)
  const people = photos.filter((photo) => photo.subject)
  const count = people.length
  // 横版中间一个最大，两侧一高一低；竖版左右交错往下排
  const main = wide && count > 2 && count <= 6 ? Math.floor(count / 2) : -1
  // 人多时分成几行，相邻的上下错开
  const crowd = count > 6 ? splitRows(count, wide ? 2 : Math.ceil(count / 3)) : []
  const crowdSpot = (index: number) => {
    let row = 0
    while (index >= crowd[row]) index -= crowd[row++]
    const size = crowd[row]
    const shift = (index % 2 ? 0.06 : -0.06) / crowd.length
    return {
      share: Math.min(0.6, 1.24 / crowd.length),
      span: 1.35 / Math.max(...crowd),
      x: (index + 0.5) / size,
      y: (row + 0.5) / crowd.length + shift,
    }
  }
  const layers = people.map((photo, index) => {
    const layer = createSubjectSticker(renderer, photo, 'layers')
    const { source } = layer
    const spot = crowd.length ? crowdSpot(index) : null
    const share = spot
      ? spot.share
      : wide
        ? index === main
          ? 0.9
          : count > 2
            ? 0.6
            : 0.82
        : Math.min(0.56, 1.45 / count)
    const span = spot ? spot.span : wide ? Math.min(0.6, 1.3 / count) : count > 1 ? 0.64 : 0.9
    const scale = Math.min((height * share) / source.height, (width * span) / source.width)
    const halfWidth = (source.width * scale) / 2 / width
    const halfHeight = (source.height * scale) / 2 / height
    const low = index % 2 === 1
    const x = wide ? (index + 0.5) / count : count > 1 ? (low ? 0.68 : 0.32) : 0.5
    const y = wide ? (index === main ? 0.5 : low ? 0.66 : 0.38) : (index + 0.5) / count
    // 留出光边的位置，不让人物超出画面
    const keep = (value: number, half: number) =>
      half > 0.47 ? 0.5 : Math.min(0.97 - half, Math.max(0.03 + half, value))
    return Object.assign(layer, {
      x: keep(spot?.x ?? x, halfWidth),
      y: keep(spot?.y ?? y, halfHeight),
      size: (Math.max(source.width, source.height) * scale * 100) / short,
      ...GLOW,
    })
  })
  if (main >= 0) layers.push(...layers.splice(main, 1))

  // 铺底图全是由照片生成的，就跟着照片增减；用户另外上传过的保持不变
  const used = tiles.every(isPhotoTile)
    ? photos.map(
        (photo) => tiles.find(({ id }) => id === tileIdOf(photo)) ?? createTileFromPhoto(photo),
      )
    : tiles
  return {
    layers,
    tiles: used,
    settings: {
      backdropMode: 'tiles',
      tileCount: Math.min(60, Math.max(wide ? 28 : 24, used.length)),
    },
  }
}

export function lineupLayers(
  renderer: PhotoEffectRenderer,
  photos: WallpaperPhoto[],
  width: number,
  height: number,
): Composition {
  const wide = width > height
  const short = Math.min(width, height)
  const people = cutoutPhotos(photos).filter((photo) => photo.subject)
  const count = people.length

  const faceWidth = wide ? height * 0.98 : width
  const faceHeight = wide ? height : height * 0.6
  const { subject } = photos[0]
  const limit = subject ? Math.min(1, Math.max(0.32, subject.height * 0.6)) : 1
  const face = Object.assign(createPhotoSticker(photos[0], faceWidth / faceHeight, limit), {
    x: wide ? 1 - faceWidth / 2 / width : 0.5,
    y: wide ? 0.5 : 0.3,
    size: (Math.max(faceWidth, faceHeight) / short) * 100,
    // 太淡的话大理石纹会明显压在脸上
    ...PALE,
    opacity: wide ? PALE.opacity : 82,
    fadeLeft: wide ? 55 : 0,
    fadeRight: wide ? 12 : 0,
    fadeBottom: wide ? 0 : 34,
  } satisfies Partial<WallpaperSticker>)

  // 前排底边对齐画面底边，照片里被截断的腿或腰正好藏在画面外；
  // 竖屏每人分到的宽度很窄，多叠一些、两侧稍微出画，人物才不会太小
  const spots = groupSpots(count, {
    perRow: perRow(count, wide),
    area: wide ? (count > 2 ? 0.86 : 0.7) : 1,
    total: wide ? 0.94 : count > 3 ? 0.62 : 0.56,
    overlap: wide || count === 2 ? 1.45 : 1.95,
  })
  const order = stackOrder(
    people.map((photo, index) => {
      const spot = spots[index]
      // 中间的高一些，两边的低一些，避免排成一条直线
      const tall = { ...spot, height: spot.height - spot.depth * 0.1 }
      const layer = createSubjectSticker(renderer, photo, 'layers')
      return {
        spot,
        layer: Object.assign(standAt(layer, tall, width, height, wide ? 0 : 0.28), {
          saturation: -18,
        }),
      }
    }),
  )

  return {
    layers: [face, ...order],
    settings: {
      backdropMode: 'gradient',
      backdrop: '#b4b9bf',
      backdrop2: '#dfe2e5',
      backdropAngle: 60,
      texture: 'marble',
      textureScope: 'backdrop',
      textureBlend: 'hard-light',
      textureStrength: 62,
      textureScale: 100,
    },
  }
}
