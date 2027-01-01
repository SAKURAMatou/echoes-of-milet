import { wrapCaption } from '@/composables/sticker/wrapCaption'
import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { resolveFont, TEXT_SIZE } from '@/composables/wallpaper/stickerText'
import { FRAME, OPENING } from './layout'
import { type CardColors, cleared } from './palette'
import { paintPattern } from './patterns'
import type { PopSeeds } from './random'
import { drawSignature, SIGNATURE_HEIGHT, SIGNATURE_WIDTH } from './signature'
import type { PopWords, SignaturePlace } from './types'

/** 每个场景单位对应的像素 */
const PX = 400
const WIDTH = FRAME.width * PX
const HEIGHT = FRAME.height * PX
const MARGIN = (OPENING.left + FRAME.width / 2) * PX
const CAPTION_TOP = (FRAME.height / 2 - OPENING.bottom) * PX

export interface PopFonts {
  title: string
  body: string
}

export interface FaceSpec {
  seeds: PopSeeds
  colors: CardColors
  words: PopWords
  signature: SignaturePlace
  fonts: PopFonts
}

/** 先下载这几行字用到的字体 */
export async function loadPopFonts({ title, line }: PopWords): Promise<PopFonts> {
  const [titleFont, bodyFont] = await Promise.all([
    resolveFont('display', title || 'milet'),
    resolveFont('sans', line || 'milet'),
  ])
  return { title: titleFont, body: bodyFont }
}

const sized = (font: string, size: number) => font.replace(`${TEXT_SIZE}px`, `${size}px`)
const CODE_FONT = (size: number) => `500 ${size}px ui-monospace, Menlo, Consolas, monospace`

export const formatDate = (date: string) => date.split('-').join('.')

/** 一行字最多缩到这个比例 */
const MIN_SCALE = 0.32

/** 一行字；放不下时先缩小，再放不下就截断 */
function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  font: string,
  size: number,
  x: number,
  y: number,
  room: number,
) {
  context.font = sized(font, size)
  const width = context.measureText(text).width
  if (width > room) context.font = sized(font, Math.max(size * MIN_SCALE, (size * room) / width))
  let shown = text
  while (shown.length > 1 && context.measureText(shown).width > room) {
    shown = `${Array.from(shown.replace(/…$/, '')).slice(0, -1).join('')}…`
  }
  context.fillText(shown, x, y)
}

function fillGradient(
  context: CanvasRenderingContext2D,
  colors: [string, string],
  { width, height }: { width: number; height: number } = context.canvas,
) {
  const gradient = context.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(1, colors[1])
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

/** 反光贴图：红=虹彩，绿=粗糙，蓝=金属；有花纹的地方像烫箔，其余是哑光纸 */
function paintFinish(foil: HTMLCanvasElement) {
  const canvas = createCanvas(foil.width, foil.height)
  const context = context2d(canvas)
  context.drawImage(foil, 0, 0)
  context.globalCompositeOperation = 'source-in'
  context.fillStyle = 'rgb(255, 60, 255)'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.globalCompositeOperation = 'destination-over'
  context.fillStyle = 'rgb(0, 150, 25)'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

/** 画框正面：花纹向下淡出，留出干净的说明区 */
export function paintFront({ seeds, colors, words, signature, fonts }: FaceSpec) {
  const foil = paintPattern(seeds.pattern, seeds.patternSeed, WIDTH, HEIGHT, 1.25, {
    main: colors.ink,
    accent: colors.accent,
  })
  const ink = context2d(foil)
  const fade = ink.createLinearGradient(0, CAPTION_TOP - 90, 0, CAPTION_TOP + 26)
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)')
  ink.globalAlpha = 1
  ink.globalCompositeOperation = 'destination-out'
  ink.fillStyle = fade
  ink.fillRect(0, CAPTION_TOP - 90, WIDTH, HEIGHT)
  ink.globalCompositeOperation = 'source-over'

  // 开口外的一圈细线
  const openTop = (FRAME.height / 2 - OPENING.top) * PX
  ink.strokeStyle = colors.accent
  ink.lineWidth = 3
  ink.strokeRect(MARGIN - 13, openTop - 13, WIDTH - MARGIN * 2 + 26, CAPTION_TOP - openTop + 26)

  const hasSignature = signature !== 'back'
  const signWidth = 372
  if (hasSignature) {
    drawSignature(ink, WIDTH - MARGIN - signWidth, CAPTION_TOP + 52, signWidth, colors.accent)
  }

  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = context2d(canvas)
  fillGradient(context, colors.base)
  context.drawImage(foil, 0, 0)
  context.fillStyle = colors.text
  const line = words.line.trim()
  const date = formatDate(words.date)
  const title = words.title.trim()
  const room = WIDTH - MARGIN * 2 - (hasSignature ? signWidth + 24 : 0)
  context.font = sized(fonts.title, 84)
  const widthOf = (text: string) => context.measureText(text).width
  if (widthOf(title) * 0.62 <= room) {
    fitText(context, title, fonts.title, 84, MARGIN, CAPTION_TOP + 122, room)
  } else {
    // 名字太长时折成两行，比缩得很小更好认
    const rows = wrapCaption(title, widthOf, 0)
    const size = Math.min(50, (84 * room) / Math.max(...rows.map(widthOf)))
    rows.forEach((row, index) =>
      fitText(context, row, fonts.title, size, MARGIN, CAPTION_TOP + 82 + index * 54, room),
    )
  }
  context.globalAlpha = 0.86
  if (line) {
    fitText(context, line, fonts.body, 30, MARGIN, CAPTION_TOP + 184, WIDTH - MARGIN * 2)
  }
  context.globalAlpha = 0.78
  context.font = CODE_FONT(26)
  if (date) context.fillText(date, MARGIN, CAPTION_TOP + (line ? 236 : 210))
  context.textAlign = 'right'
  context.fillText(seeds.code, WIDTH - MARGIN, CAPTION_TOP + (line ? 236 : 210))
  return { color: canvas, finish: paintFinish(foil) }
}

/** 画框背面：花纹压淡，中间放签名和说明 */
export function paintBack({ seeds, colors, words, signature, fonts }: FaceSpec) {
  const foil = createCanvas(WIDTH, HEIGHT)
  const ink = context2d(foil)
  const pattern = paintPattern(seeds.pattern, seeds.patternSeed ^ 0x77, WIDTH, HEIGHT, 1.9, {
    main: colors.ink,
    accent: colors.accent,
  })
  ink.globalAlpha = 0.34
  ink.drawImage(pattern, 0, 0)
  ink.globalAlpha = 1
  ink.globalCompositeOperation = 'destination-out'
  const clear = ink.createRadialGradient(WIDTH / 2, HEIGHT / 2, 160, WIDTH / 2, HEIGHT / 2, 640)
  clear.addColorStop(0, 'rgba(0, 0, 0, 1)')
  clear.addColorStop(0.45, 'rgba(0, 0, 0, 0.94)')
  clear.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ink.fillStyle = clear
  ink.fillRect(0, 0, WIDTH, HEIGHT)
  ink.globalCompositeOperation = 'source-over'
  ink.strokeStyle = colors.accent
  ink.lineWidth = 3
  ink.strokeRect(62, 62, WIDTH - 124, HEIGHT - 124)
  const hasSignature = signature !== 'front'
  const signWidth = 660
  if (hasSignature) {
    const signHeight = (signWidth * SIGNATURE_HEIGHT) / SIGNATURE_WIDTH
    drawSignature(ink, (WIDTH - signWidth) / 2, HEIGHT / 2 - signHeight, signWidth, colors.accent)
  }

  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = context2d(canvas)
  fillGradient(context, colors.base)
  context.drawImage(foil, 0, 0)
  context.fillStyle = colors.text
  context.textAlign = 'center'
  const top = HEIGHT / 2 + (hasSignature ? 84 : -30)
  fitText(
    context,
    words.title.trim() || 'Echoes of milet',
    fonts.title,
    hasSignature ? 66 : 92,
    WIDTH / 2,
    top,
    680,
  )
  context.globalAlpha = 0.8
  context.font = CODE_FONT(30)
  const details = [formatDate(words.date), seeds.code].filter(Boolean)
  details.forEach((detail, index) => context.fillText(detail, WIDTH / 2, top + 66 + index * 48))
  context.font = CODE_FONT(24)
  context.fillText('ECHOES OF MILET  ·  FAN-MADE', WIDTH / 2, HEIGHT - 110)
  return { color: canvas, finish: paintFinish(foil) }
}

/** 开口里、人物身后的画面：同一套花纹放大，中间亮四周暗 */
export function paintScenery({ seeds, colors }: FaceSpec) {
  const [width, height] = [1000, 1220]
  const canvas = createCanvas(width, height)
  const context = context2d(canvas)
  fillGradient(context, colors.base)
  context.globalAlpha = 0.62
  context.drawImage(
    paintPattern(seeds.pattern, seeds.patternSeed ^ 0x51ab, width, height, 2.2, {
      main: colors.ink,
      accent: colors.accent,
    }),
    0,
    0,
  )
  context.globalAlpha = 1
  const glow = context.createRadialGradient(
    width / 2,
    height * 0.44,
    60,
    width / 2,
    height * 0.48,
    height * 0.6,
  )
  glow.addColorStop(0, colors.glow)
  glow.addColorStop(1, colors.shade)
  context.fillStyle = glow
  context.fillRect(0, 0, width, height)
  return canvas
}

/**
 * 立牌底座的顶面。预览里镜头是斜着看的，所以文字拉高一些；印刷时不拉高。
 * sharp 是成品像素相对设计尺寸的倍数
 */
export function paintBase(
  { seeds, colors, words, signature, fonts }: FaceSpec,
  width: number,
  depth: number,
  { stretch = 1.55, sharp = 1 } = {},
) {
  const area = { width: 1000, height: Math.round((1000 * depth) / width) }
  const canvas = createCanvas(area.width * sharp, area.height * sharp)
  const context = context2d(canvas)
  context.scale(sharp, sharp)
  fillGradient(context, colors.base, area)
  const ink = { main: colors.ink, accent: colors.accent }
  const { pattern: id, patternSeed } = seeds
  const pattern = paintPattern(id, patternSeed, area.width, area.height, 1.3, ink, sharp)
  context.globalAlpha = 0.8
  context.drawImage(pattern, 0, 0, area.width, area.height)
  context.globalAlpha = 1
  // 前半边留给文字
  const front = area.height * 0.56
  const cover = context.createLinearGradient(0, front - 60, 0, front + 30)
  cover.addColorStop(0, cleared(colors.base[0]))
  cover.addColorStop(1, colors.base[0])
  context.fillStyle = cover
  context.fillRect(0, front - 60, area.width, area.height)
  context.save()
  context.translate(0, front)
  context.scale(1, stretch)
  context.fillStyle = colors.text
  const hasSignature = signature !== 'back'
  const title = words.title.trim()
  // 底座越宽，留给文字的前沿越窄，字号跟着变
  const band = (area.height - front) / stretch
  const size = Math.min(80, band * 0.5)
  if (title) fitText(context, title, fonts.title, size, 116, band * 0.5, hasSignature ? 450 : 760)
  context.globalAlpha = 0.85
  context.font = CODE_FONT(Math.min(28, band * 0.21))
  context.fillText(
    [formatDate(words.date), seeds.code].filter(Boolean).join('  '),
    118,
    band * (title ? 0.86 : 0.6),
  )
  context.globalAlpha = 1
  if (hasSignature) {
    const signWidth = Math.min(300, (band * 0.72 * SIGNATURE_WIDTH) / SIGNATURE_HEIGHT)
    drawSignature(context, 884 - signWidth, band * 0.18, signWidth, colors.accent)
  }
  context.restore()
  return canvas
}
