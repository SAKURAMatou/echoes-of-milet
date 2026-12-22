import { clampSize, stickerBox } from './stickers'
import type { WallpaperSticker } from './types'

interface Area {
  width: number
  height: number
}

/** 图层在改尺寸之前的大小；来回切换尺寸时总从这里算，不会越变越大 */
interface Original {
  size: number
  area: Area
  /** 上次换算的结果，与图层当前大小不同就说明用户又手动调过 */
  result: number
}

const touchesEdge = (sticker: WallpaperSticker, { width, height }: Area) => {
  const box = stickerBox(sticker, width, height)
  const slack = Math.min(width, height) * 0.005
  return (
    box.x - box.width / 2 <= slack ||
    box.y - box.height / 2 <= slack ||
    box.x + box.width / 2 >= width - slack ||
    box.y + box.height / 2 >= height - slack
  )
}

/**
 * 图层大小以短边为准，画面比例一变，原本铺到边缘的照片就可能露底。
 * 换尺寸时把这些照片按画面变长的比例放大，人物、图片和文字保持不变。
 */
export function createRefit() {
  const originals = new Map<string, Original>()

  return (stickers: WallpaperSticker[], from: Area, to: Area) => {
    if (from.width * to.height === from.height * to.width) return
    for (const sticker of stickers) {
      if (sticker.kind !== 'photo') continue
      let original = originals.get(sticker.id)
      if (!original || original.result !== sticker.size) {
        if (!touchesEdge(sticker, from)) continue
        original = { size: sticker.size, area: from, result: sticker.size }
        originals.set(sticker.id, original)
      }
      const { area } = original
      const [before, after] = [Math.min(area.width, area.height), Math.min(to.width, to.height)]
      const grow = Math.max(
        to.width / after / (area.width / before),
        to.height / after / (area.height / before),
      )
      original.result = clampSize(original.size * grow)
      sticker.size = original.result
    }
  }
}
