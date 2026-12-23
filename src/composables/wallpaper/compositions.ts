import { photoCornerColors } from './photoSource'
import type { PhotoEffectRenderer } from './photoEffects'
import { createPhotoSticker, createSubjectSticker } from './stickers'
import { createTileFromPhoto } from './tiles'
import type { WallpaperPhoto, WallpaperSettings, WallpaperSticker, WallpaperTile } from './types'

/**
 * fusion：几张照片首尾相融；ghost：中间一张大的虚影，两侧是抠出来的人物；
 * moodboard：小图铺满背景，人物带柔和光边；
 * lineup：大理石底，几个人物并排，旁边淡入一张大头像
 */
export type CompositionId = 'fusion' | 'ghost' | 'moodboard' | 'lineup'

export interface Composition {
  layers: WallpaperSticker[]
  settings: Partial<WallpaperSettings>
  /** 需要换掉铺底小图时才有 */
  tiles?: WallpaperTile[]
}

/** 拼贴里最多放几个人物 */
export const MAX_PEOPLE = 6

/** 群像里并排的人物；第一张留给大头像，只有一张照片时两处都用它 */
export function lineupPhotos(photos: WallpaperPhoto[], wide: boolean) {
  return photos.length > 1 ? photos.slice(1, wide ? 6 : 4) : photos.slice(0, 1)
}

/** 虚影构图里需要抠图的照片 */
export function cutoutPhotos(photos: WallpaperPhoto[]) {
  return photos.length > 1 ? photos.slice(1, 3) : photos.slice(0, 1)
}

export function fusionLayers(photos: WallpaperPhoto[], width: number, height: number): Composition {
  const wide = width > height
  const used = photos.slice(0, 3)
  const count = used.length
  // 每张照片占的长度比平分多一些，多出来的就是相融的部分
  const share = count > 1 ? 1 / count + (count > 2 ? 0.08 : 0.12) : 1
  const step = count > 1 ? (1 - share) / (count - 1) : 0
  const fade = count > 1 ? ((share - step) / share) * 100 : 0
  const bandWidth = wide ? width * share : width
  const bandHeight = wide ? height : height * share
  const layers = used.map((photo, index) => {
    const center = index * step + share / 2
    return Object.assign(createPhotoSticker(photo, bandWidth / bandHeight), {
      x: wide ? center : 0.5,
      y: wide ? 0.5 : center,
      size: (Math.max(bandWidth, bandHeight) / Math.min(width, height)) * 100,
      // 下层保持完整，上层渐隐，相融处才不会透出底色
      [wide ? 'fadeLeft' : 'fadeTop']: index ? fade : 0,
    })
  })
  return { layers, settings: {} }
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

  const ghostWidth = wide ? height * 1.05 : width
  const ghostHeight = wide ? height : height * 0.68
  // 虚影只取头肩，远景照片里的人物也能放大
  const { subject } = photos[0]
  const limit = subject ? Math.min(1, Math.max(0.35, subject.height * 0.66)) : 1
  const ghost = Object.assign(createPhotoSticker(photos[0], ghostWidth / ghostHeight, limit), {
    x: wide && !pair ? 0.36 : 0.5,
    y: wide ? 0.5 : 0.34,
    size: (Math.max(ghostWidth, ghostHeight) / short) * 100,
    blend: 'luminosity',
    opacity: 62,
    fadeLeft: wide ? 40 : 0,
    fadeRight: wide ? 40 : 0,
    fadeBottom: 45,
  } satisfies Partial<WallpaperSticker>)

  const cutouts = people.map((photo, index) => {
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
  const people = photos.filter((photo) => photo.subject).slice(0, MAX_PEOPLE)
  const count = people.length
  // 横版中间一个最大，两侧一高一低；竖版左右交错往下排
  const main = wide && count > 2 ? Math.floor(count / 2) : -1
  const layers = people.map((photo, index) => {
    const layer = createSubjectSticker(renderer, photo, 'layers')
    const { source } = layer
    const share = wide
      ? index === main
        ? 0.9
        : count > 2
          ? 0.6
          : 0.82
      : Math.min(0.56, 1.45 / count)
    const span = wide ? Math.min(0.6, 1.3 / count) : count > 1 ? 0.64 : 0.9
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
      x: keep(x, halfWidth),
      y: keep(y, halfHeight),
      size: (Math.max(source.width, source.height) * scale * 100) / short,
      outline: 34,
      outlineColor: '#cfd2d8',
      outlineSoft: 45,
    })
  })
  if (main >= 0) layers.push(...layers.splice(main, 1))

  const used = tiles.length ? tiles : photos.map(createTileFromPhoto)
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
  const people = lineupPhotos(photos, wide).filter((photo) => photo.subject)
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
    opacity: wide ? 76 : 82,
    saturation: -60,
    brightness: 14,
    fadeLeft: wide ? 55 : 0,
    fadeRight: wide ? 12 : 0,
    fadeBottom: wide ? 0 : 34,
  } satisfies Partial<WallpaperSticker>)

  // 人物底边对齐画面底边，照片里被截断的腿或腰正好藏在画面外
  const area = wide ? (count > 2 ? 0.86 : 0.7) : 1
  const slot = area / count
  // 竖屏每人分到的宽度很窄，多叠一些、两侧稍微出画，人物才不会太小
  const overlap = count > 1 ? (wide ? 1.45 : 1.95) : 1
  const cutouts = people.map((photo, index) => {
    const layer = createSubjectSticker(renderer, photo, 'layers')
    const { source } = layer
    // 相邻的人可以略微重叠；中间的高一些，两边的低一些，避免排成一条直线
    const middle = (count - 1) / 2
    const depth = count > 1 ? Math.abs(index - middle) / middle : 0
    const tall = (wide ? 0.94 : 0.56) - depth * 0.1
    const scale = Math.min((height * tall) / source.height, (width * slot * overlap) / source.width)
    const half = (source.width * scale) / 2 / width
    const edge = half * (wide ? 1 : 0.72)
    const x = slot * (index + 0.5)
    const { x: left, width: extent } = layer.region!
    return Object.assign(layer, {
      x: half * 2 > area ? area / 2 : Math.min(1 - edge, Math.max(edge, x)),
      y: 1 - (source.height * scale) / 2 / height,
      size: (Math.max(source.width, source.height) * scale * 100) / short,
      saturation: -18,
      fadeLeft: left < 0.01 && index > 0 ? 14 : 0,
      fadeRight: left + extent > 0.99 ? 14 : 0,
    })
  })
  // 中间的人站在最前面
  const order = cutouts
    .map((layer, index) => ({ layer, depth: Math.abs(index - (count - 1) / 2) }))
    .sort((a, b) => b.depth - a.depth)
    .map(({ layer }) => layer)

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
