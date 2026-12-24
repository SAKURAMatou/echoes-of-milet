import { createStickerLook, type WallpaperSticker, type WallpaperStickerLook } from './types'

/** 一键构图里用到的图层效果，也可以单独套到任意图层上 */
export type LayerEffectId = 'none' | 'ghost' | 'pale' | 'glow' | 'melt'
export const LAYER_EFFECTS: LayerEffectId[] = ['none', 'ghost', 'pale', 'glow', 'melt']

/** 虚影：只留明暗，颜色跟随背景 */
export const GHOST = { blend: 'luminosity', opacity: 62 } as const
/** 淡化：褪色提亮，放在人物后面当背景 */
export const PALE = { opacity: 76, saturation: -60, brightness: 14 } as const
/** 光边：沿轮廓一圈柔和的浅灰光 */
export const GLOW = { outline: 34, outlineColor: '#cfd2d8', outlineSoft: 45 } as const

type Look = Partial<WallpaperStickerLook>
const CORES: Record<LayerEffectId, Look> = {
  none: {},
  ghost: GHOST,
  pale: PALE,
  glow: GLOW,
  melt: {},
}
/** 整张照片四边都要淡掉；抠出的人物没有边框，只淡化底部被截断的地方 */
const FADES: Record<LayerEffectId, { whole: Look; cutout: Look }> = {
  none: { whole: {}, cutout: {} },
  ghost: {
    whole: { fadeLeft: 30, fadeRight: 30, fadeTop: 12, fadeBottom: 45 },
    cutout: { fadeBottom: 40 },
  },
  pale: {
    whole: { fadeLeft: 35, fadeRight: 35, fadeTop: 12, fadeBottom: 34 },
    cutout: { fadeBottom: 34 },
  },
  glow: { whole: {}, cutout: {} },
  melt: {
    whole: { fadeLeft: 28, fadeRight: 28, fadeTop: 28, fadeBottom: 28 },
    cutout: { fadeBottom: 45 },
  },
}

/** 效果会改到的属性；换效果时先全部还原，不会叠在一起。位置、大小和翻转不动 */
const KEYS = [
  'blend',
  'opacity',
  'fadeLeft',
  'fadeTop',
  'fadeRight',
  'fadeBottom',
  'fadeRound',
  'tintAmount',
  'brightness',
  'contrast',
  'saturation',
  'warmth',
  'outline',
  'outlineColor',
  'outlineSoft',
  'shadow',
] as const

export function effectLook(id: LayerEffectId, kind: WallpaperSticker['kind']): Look {
  const base = createStickerLook()
  return {
    ...Object.fromEntries(KEYS.map((key) => [key, base[key]])),
    ...CORES[id],
    ...FADES[id][kind === 'subject' ? 'cutout' : 'whole'],
  }
}

/** 图层现在是哪种效果；手动调过、对不上任何一种时返回 null */
export function effectOf(layer: WallpaperSticker): LayerEffectId | null {
  const has = (look: Look) =>
    Object.entries(look).every(([key, value]) => layer[key as keyof Look] === value)
  // 一键构图会按位置改渐隐的方向，这几种只看颜色和描边
  for (const id of ['ghost', 'pale', 'glow'] as const) if (has(CORES[id])) return id
  return (['none', 'melt'] as const).find((id) => has(effectLook(id, layer.kind))) ?? null
}
