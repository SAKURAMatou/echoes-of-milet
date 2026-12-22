import type { PhotoEffectRenderer } from './photoEffects'
import { context2d, createCanvas } from './photoSource'
import { createTile } from './tiles'
import type {
  WallpaperSettings,
  WallpaperTextureBlend,
  WallpaperTextureKind,
  WallpaperTile,
} from './types'

/** 顺序与着色器里的 kind 编号一致 */
export const TEXTURES: WallpaperTextureKind[] = [
  'marble',
  'paper',
  'crumple',
  'linen',
  'plaster',
  'film',
  'leak',
]

type TextureLook = Pick<
  WallpaperSettings,
  'textureBlend' | 'textureStrength' | 'textureScope' | 'textureScale'
>

/** 大理石和墙面盖在脸上不好看，默认只叠背景；其余像冲印质感，叠整张更自然 */
const LOOKS: Record<WallpaperTextureKind, [WallpaperTextureBlend, number, 'backdrop' | 'all']> = {
  marble: ['hard-light', 65, 'backdrop'],
  paper: ['hard-light', 55, 'all'],
  crumple: ['hard-light', 50, 'all'],
  linen: ['hard-light', 50, 'all'],
  plaster: ['hard-light', 80, 'backdrop'],
  film: ['hard-light', 60, 'all'],
  leak: ['screen', 70, 'all'],
}

export function textureLook(kind: WallpaperTextureKind, grid: boolean): TextureLook {
  const [textureBlend, textureStrength, scope] = LOOKS[kind]
  // 格子拼接的背景大多被照片盖住，只叠背景几乎看不出来
  const textureScope = grid ? 'all' : scope
  const softer = grid && scope === 'backdrop' ? 0.6 : 1
  return {
    textureBlend,
    textureStrength: Math.round(textureStrength * softer),
    textureScope,
    textureScale: 100,
  }
}

/** 自己上传的纹理按明暗选叠加方式：黑底图去掉黑色，白底图去掉白色 */
export function blendForLuma(luma: number): WallpaperTextureBlend {
  if (luma < 0.3) return 'screen'
  if (luma > 0.7) return 'multiply'
  return 'hard-light'
}

function averageLuma(source: HTMLCanvasElement) {
  const canvas = createCanvas(24, 24)
  const context = context2d(canvas)
  context.drawImage(source, 0, 0, 24, 24)
  const { data } = context.getImageData(0, 0, 24, 24)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
  }
  return sum / (data.length / 4) / 255
}

export async function createTextureImage(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const image = await createTile(url, file.name, 3000)
    return { image, blend: blendForLuma(averageLuma(image.source)) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function hasTexture(settings: WallpaperSettings, image: WallpaperTile | null) {
  return settings.texture === 'image' ? Boolean(image) : settings.texture !== 'none'
}

/** 只含影响纹路的设置；强度和叠加方式在合成时处理，调整它们不用重新生成 */
export function textureKey(settings: WallpaperSettings, image: WallpaperTile | null) {
  const { texture, textureScale, textureSeed } = settings
  return JSON.stringify([texture, textureScale, textureSeed, texture === 'image' && image?.id])
}

export function renderTexture(
  effects: PhotoEffectRenderer,
  settings: Pick<WallpaperSettings, 'texture' | 'textureScale' | 'textureSeed'>,
  image: WallpaperTile | null,
  width: number,
  height: number,
) {
  const { texture } = settings
  if (texture === 'none') return null
  if (texture !== 'image') {
    const kind = TEXTURES.indexOf(texture)
    return effects.texture(kind, width, height, settings.textureScale / 100, settings.textureSeed)
  }
  if (!image) return null
  const { source } = image
  const canvas = createCanvas(width, height)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  const zoom = Math.max(1, settings.textureScale / 100)
  const scale = Math.max(width / source.width, height / source.height) * zoom
  const drawnWidth = source.width * scale
  const drawnHeight = source.height * scale
  context.drawImage(
    source,
    (width - drawnWidth) / 2,
    (height - drawnHeight) / 2,
    drawnWidth,
    drawnHeight,
  )
  return canvas
}
