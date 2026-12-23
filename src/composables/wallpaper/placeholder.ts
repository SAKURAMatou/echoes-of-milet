import { markRaw } from 'vue'

import { fitSubject, type DesignLayer } from './design'
import type { PhotoEffectRenderer } from './photoEffects'
import { context2d, createCanvas } from './photoSource'
import { createSticker, createSubjectSticker, cropPhoto, cropRegion } from './stickers'
import { renderStickerText } from './stickerText'
import type { WallpaperMode, WallpaperPhoto, WallpaperSticker } from './types'

const EDGE = 480
/** 相邻位置颜色略有不同，叠在一起也分得清 */
const TINTS = ['#b7c9d5', '#c6d2c4', '#d5c8bf', '#c3c3d8']

/** 还没填图的图层先画成色块，移动、缩放、排序和普通图层一样 */
function drawPlaceholder(kind: WallpaperSticker['kind'], aspect: number, order: number) {
  const canvas = aspect > 1 ? createCanvas(EDGE, EDGE / aspect) : createCanvas(EDGE * aspect, EDGE)
  const { width, height } = canvas
  const context = context2d(canvas)
  context.fillStyle = TINTS[order % TINTS.length]
  if (kind === 'subject') {
    const head = Math.min(width * 0.26, height * 0.17)
    context.beginPath()
    context.ellipse(width / 2, head * 1.08, head * 0.86, head, 0, 0, Math.PI * 2)
    context.fill()
    context.beginPath()
    context.moveTo(0, height)
    context.bezierCurveTo(width * 0.02, head * 2.4, width * 0.2, head * 2.2, width / 2, head * 2.15)
    context.bezierCurveTo(width * 0.8, head * 2.2, width * 0.98, head * 2.4, width, height)
    context.fill()
  } else context.fillRect(0, 0, width, height)
  return markRaw(canvas)
}

/** slotId 把设计里的编号换成这次套用的编号 */
export async function createDesignSticker(
  layer: DesignLayer,
  order: number,
  name: string,
  slotId: string | null,
): Promise<WallpaperSticker> {
  const { kind, slot: _slot, aspect, region, ...look } = layer
  const source =
    kind === 'text' ? await renderStickerText(layer) : drawPlaceholder(kind, aspect, order)
  return createSticker(kind, kind === 'text' ? layer.text : name, source, {
    ...look,
    region,
    slot: slotId,
  })
}

export function fillPhotoLayer(sticker: WallpaperSticker, photo: WallpaperPhoto, same: boolean) {
  const { width, height } = sticker.source
  const region =
    same && sticker.region
      ? sticker.region
      : cropRegion(photo, width / height, sticker.region?.height)
  Object.assign(sticker, {
    source: markRaw(cropPhoto(photo, region)),
    region,
    name: photo.name,
    photoId: photo.id,
    slot: null,
  })
}

/** 照片必须已经识别出人物 */
export function fillSubjectLayer(
  sticker: WallpaperSticker,
  renderer: PhotoEffectRenderer,
  photo: WallpaperPhoto,
  mode: WallpaperMode,
  area: { width: number; height: number },
) {
  const next = createSubjectSticker(renderer, photo, mode)
  const from = sticker.source.width / sticker.source.height
  const to = next.source.width / next.source.height
  // 同一张照片重新识别的结果几乎一样，保持原来的大小和位置
  const box =
    Math.abs(from / to - 1) < 0.02 ? {} : fitSubject(sticker, from, to, area.width, area.height)
  Object.assign(sticker, box, {
    source: next.source,
    region: next.region,
    name: photo.name,
    photoId: photo.id,
    slot: null,
  })
}
