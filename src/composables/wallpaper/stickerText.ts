import pinyonScriptUrl from '@fontsource/pinyon-script/files/pinyon-script-latin-400-normal.woff2?url'
import windSongUrl from '@fontsource/windsong/files/windsong-latin-400-normal.woff2?url'
import { markRaw } from 'vue'

import { context2d, createCanvas } from './photoSource'
import { createSticker } from './stickers'
import type { WallpaperSticker, WallpaperStickerFont } from './types'

/** resolveFont 返回的字号 */
export const TEXT_SIZE = 200

/** 花体字只有拉丁字母，选用时才下载；其他文字自动用衬线字体补上 */
const SCRIPT_FONTS: Partial<Record<WallpaperStickerFont, { family: string; url: string }>> = {
  script: { family: 'WindSong', url: windSongUrl },
  formal: { family: 'Pinyon Script', url: pinyonScriptUrl },
}
const loadedFonts = new Map<string, Promise<unknown>>()

function loadScriptFont({ family, url }: { family: string; url: string }) {
  let loading = loadedFonts.get(family)
  if (!loading) {
    loading = new FontFace(family, `url(${url})`).load().then((face) => document.fonts.add(face))
    loadedFonts.set(family, loading)
    // 下载失败时下次重试
    loading.catch(() => loadedFonts.delete(family))
  }
  return loading
}

/** 加载这段文字用到的字体，返回画布用的字体写法。黑体默认加粗，light 为真时按 bold 决定 */
export async function resolveFont(
  font: WallpaperStickerFont,
  content: string,
  bold = false,
  light = false,
) {
  const script = SCRIPT_FONTS[font]
  const token = script ? 'display' : font
  const styles = getComputedStyle(document.documentElement)
  const base = styles.getPropertyValue(`--font-${token}`).trim() || 'sans-serif'
  const regular = font === 'sans' ? (light ? 400 : 700) : 500
  const weight = script ? 400 : bold ? 700 : regular
  const style = `${weight} ${TEXT_SIZE}px ${script ? `'${script.family}', ` : ''}${base}`
  try {
    if (script) await loadScriptFont(script)
    // 中日文字体按字符分片，先加载这段文字用到的分片
    await document.fonts.load(style, content)
  } catch {
    // 字体加载失败时用系统字体，不影响使用
  }
  return style
}

export type StickerTextStyle = Pick<
  WallpaperSticker,
  'text' | 'color' | 'color2' | 'gradient' | 'spacing' | 'font'
>

/** 逐行排好字，算出实际墨迹范围 */
async function layoutText(options: StickerTextStyle) {
  const content = options.text.trim() || ' '
  const style = await resolveFont(options.font, content)
  const spacing = (options.spacing / 100) * TEXT_SIZE
  const measure = context2d(createCanvas(1, 1))
  measure.font = style
  measure.textBaseline = 'alphabetic'
  const lineHeight = TEXT_SIZE * 1.25

  // 有字间距时逐字排，没有时整行画，保留字体自带的连笔
  const lines = content.split('\n').map((line, row) => {
    const parts = spacing ? Array.from(line) : [line]
    let x = 0
    const glyphs = parts.map((part) => {
      const glyph = { part, x, metrics: measure.measureText(part) }
      x += glyph.metrics.width + spacing
      return glyph
    })
    return { glyphs, width: Math.max(0, x - spacing), y: row * lineHeight }
  })
  const widest = Math.max(...lines.map((line) => line.width))

  // 花体的笔画会伸出字宽很多，按实际墨迹范围决定画布大小
  let [left, top, right, bottom] = [0, 0, widest, 0]
  for (const { glyphs, width, y } of lines) {
    const start = (widest - width) / 2
    for (const { x, metrics } of glyphs) {
      left = Math.min(left, start + x - metrics.actualBoundingBoxLeft)
      right = Math.max(right, start + x + metrics.actualBoundingBoxRight)
      top = Math.min(top, y - metrics.actualBoundingBoxAscent)
      bottom = Math.max(bottom, y + metrics.actualBoundingBoxDescent)
    }
  }
  const pad = TEXT_SIZE * 0.08
  const width = right - left + pad * 2
  const height = bottom - top + pad * 2
  return { style, lines, widest, left, top, right, bottom, pad, width, height }
}

/** 字号固定时这段文字占多大 */
export async function measureStickerText(options: StickerTextStyle) {
  const { width, height } = await layoutText(options)
  return { width, height }
}

/** 文字先画成图片，之后和其他图层用同一套移动、旋转、描边逻辑 */
export async function renderStickerText(options: StickerTextStyle) {
  const { style, lines, widest, left, top, right, bottom, pad, width, height } =
    await layoutText(options)
  const scale = Math.min(1, 2400 / Math.max(width, height))
  const canvas = createCanvas(width * scale, height * scale)
  const context = context2d(canvas)
  context.scale(scale, scale)
  context.translate(pad - left, pad - top)
  context.font = style
  context.textBaseline = 'alphabetic'
  if (options.gradient) {
    const fill = context.createLinearGradient(left, top, right, bottom)
    fill.addColorStop(0, options.color)
    fill.addColorStop(1, options.color2)
    context.fillStyle = fill
  } else context.fillStyle = options.color
  for (const { glyphs, width: own, y } of lines) {
    const start = (widest - own) / 2
    for (const { part, x } of glyphs) context.fillText(part, start + x, y)
  }
  return markRaw(canvas)
}

export async function createTextSticker(text: string) {
  const sticker = createSticker('text', text, createCanvas(1, 1), {
    text,
    shadow: true,
    size: 60,
    y: 0.3,
  })
  sticker.source = await renderStickerText(sticker)
  return sticker
}
