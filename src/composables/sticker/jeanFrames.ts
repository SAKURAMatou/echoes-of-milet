import { PET_ANIMATION_ASSETS, type PetAction } from '@/assets/pet'
import { matteBounds } from '@/composables/wallpaper/maskShapes'
import { context2d, createCanvas, loadImage } from '@/composables/wallpaper/photoSource'
import type { WallpaperRect } from '@/composables/wallpaper/types'
import { mergeShortSteps } from './timeline'
import type { StickerPicture } from './types'

/** 适合做表情的动作，按显示顺序 */
export const JEAN_ACTIONS = [
  'happy',
  'excited',
  'play',
  'curious',
  'sit',
  'sniff',
  'look',
  'sleep',
  'drag',
  'idle',
] as const satisfies readonly PetAction[]
export type JeanAction = (typeof JEAN_ACTIONS)[number]

/** 每帧至少停留这么久：约 12 到 14 帧每秒，体积和流畅度都合适 */
const MIN_DELAY = 70

const sheets = new Map<JeanAction, Promise<HTMLImageElement>>()

function loadSheet(action: JeanAction) {
  let sheet = sheets.get(action)
  if (!sheet) {
    sheet = loadImage(PET_ANIMATION_ASSETS[action].src)
    sheets.set(action, sheet)
    // 失败后允许重试
    sheet.catch(() => sheets.delete(action))
  }
  return sheet
}

export async function loadJeanFrames(
  action: JeanAction,
): Promise<{ picture: StickerPicture; delay: number }[]> {
  const source = await loadSheet(action)
  const { cells, columns, durations, frameWidth, frameHeight } = PET_ANIMATION_ASSETS[action]
  const steps = durations.map((delay, index) => ({ index: cells ? cells[index] : index, delay }))
  return mergeShortSteps(steps, MIN_DELAY).map(({ index, delay }) => ({
    delay,
    picture: {
      source,
      x: (index % columns) * frameWidth,
      y: Math.floor(index / columns) * frameHeight,
      width: frameWidth,
      height: frameHeight,
      mask: null,
    },
  }))
}

/** 整段动作里 Jean 活动的范围，用来把它放大到占满方格 */
export function jeanBounds(pictures: StickerPicture[]): WallpaperRect | null {
  const edge = 64
  const sample = createCanvas(edge, edge)
  const context = context2d(sample, { willReadFrequently: true })
  const matte = new Float32Array(edge * edge)
  // 所有帧叠在一起，轮廓就是活动范围
  for (const { source, x, y, width, height } of pictures) {
    context.drawImage(source, x, y, width, height, 0, 0, edge, edge)
  }
  const { data } = context.getImageData(0, 0, edge, edge)
  for (let i = 0; i < matte.length; i += 1) matte[i] = data[i * 4 + 3] / 255
  return matteBounds(matte, edge, edge)
}
