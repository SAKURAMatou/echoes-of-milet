import { filmPreset } from './filmLook'
import {
  createEffect,
  createSettings,
  type WallpaperEffect,
  type WallpaperPhoto,
  type WallpaperSettings,
} from './types'

export type WallpaperPresetId = 'plain' | 'cover' | 'stage' | 'mono' | 'film' | 'frame'

interface WallpaperPreset {
  id: WallpaperPresetId
  settings: Partial<WallpaperSettings>
  effect: (index: number) => Partial<WallpaperEffect>
}

/** 杂志封面用的纸色，按格子顺序循环 */
const COVER_COLORS = ['#cfe0ea', '#f0e2d0', '#dcd6ec', '#d5e4da']

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  { id: 'plain', settings: {}, effect: () => ({}) },
  {
    id: 'cover',
    settings: { gap: 2, margin: 4, backdrop: '#fffdf6', grain: 12, unify: 35 },
    effect: (index) => ({
      background: 'color',
      color: COVER_COLORS[index % COVER_COLORS.length],
      popOut: true,
      subjectScale: 114,
      contrast: 6,
    }),
  },
  {
    id: 'stage',
    settings: { gap: 0, backdrop: '#0b1228', vignette: 45, grain: 16, unify: 45 },
    effect: () => ({
      background: 'blur',
      blur: 50,
      dim: 40,
      contrast: 14,
      saturation: 8,
      warmth: -10,
    }),
  },
  {
    id: 'mono',
    settings: { gap: 1.2, backdrop: '#ffffff', grain: 14 },
    effect: () => ({ background: 'mono', dim: 12, contrast: 8, saturation: 12 }),
  },
  // 参数由编号随机决定，见 filmLook.ts
  { id: 'film', settings: {}, effect: () => ({}) },
  {
    id: 'frame',
    settings: {
      gap: 2.6,
      margin: 7,
      radius: 3.5,
      backdropMode: 'photo',
      backdropDim: 18,
      grain: 10,
    },
    effect: () => ({}),
  },
]

export function applyPreset(
  id: WallpaperPresetId,
  photos: WallpaperPhoto[],
  settings: WallpaperSettings,
  filmSeed: number,
) {
  const preset = WALLPAPER_PRESETS.find((item) => item.id === id)
  if (!preset) return
  const film = id === 'film' ? filmPreset(filmSeed) : null
  Object.assign(settings, createSettings(), preset.settings, film?.settings)
  photos.forEach((photo, index) => {
    Object.assign(photo.effect, createEffect(), preset.effect(index), film?.effect)
  })
}
