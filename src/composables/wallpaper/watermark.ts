import { context2d, createCanvas } from './photoSource'

/** 成品角落里的站点标记，字体和颜色与站点 logo 一致 */
const FONTS = {
  name: `600 100px 'Cormorant Garamond', Georgia, serif`,
  italic: `italic 600 100px 'Cormorant Garamond', Georgia, serif`,
  site: `500 100px 'Montserrat', sans-serif`,
}
const NAME = [
  { text: 'Echoes ', font: FONTS.name },
  { text: 'of', font: FONTS.italic },
  { text: ' milet', font: FONTS.name },
]
const SITE = 'made at miles-dml.org'

const sized = (font: string, size: number) => font.replace('100px', `${size}px`)

/** 导出前先等字体，否则会画成系统字体；加载失败时照常导出 */
export async function loadWatermarkFonts() {
  await Promise.allSettled(Object.values(FONTS).map((font) => document.fonts.load(font)))
}

/** 标记所在区域是否偏亮：亮处用深色字，暗处用浅色字 */
function isBright(
  context: CanvasRenderingContext2D,
  box: { x: number; y: number; width: number; height: number },
) {
  const sample = context2d(createCanvas(16, 4), { willReadFrequently: true })
  sample.imageSmoothingQuality = 'high'
  sample.drawImage(context.canvas, box.x, box.y, box.width, box.height, 0, 0, 16, 4)
  const { data } = sample.getImageData(0, 0, 16, 4)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
  }
  return sum / (data.length / 4) > 150
}

/**
 * 竖版放左下角：在锁屏手电筒按钮的下方；横版放右上角：左下角会被 Windows 任务栏挡住。
 */
export function drawWatermark(context: CanvasRenderingContext2D, width: number, height: number) {
  const portrait = height > width
  const unit = Math.min(width, height) / 100
  const nameSize = unit * (portrait ? 3.4 : 2.6)
  const siteSize = nameSize * 0.5
  const margin = unit * (portrait ? 5.5 : 4.5)

  context.save()
  context.textBaseline = 'alphabetic'
  const parts = NAME.map(({ text, font }) => {
    context.font = sized(font, nameSize)
    return { text, font: context.font, width: context.measureText(text).width }
  })
  const nameWidth = parts.reduce((sum, part) => sum + part.width, 0)
  const siteFont = sized(FONTS.site, siteSize)
  context.font = siteFont
  const siteWidth = context.measureText(SITE).width

  const box = { width: Math.max(nameWidth, siteWidth), height: nameSize * 1.35, x: margin, y: 0 }
  box.x = portrait ? margin : width - margin - box.width
  box.y = portrait ? height - margin - box.height : margin
  const alignEnd = (own: number) => box.x + (portrait ? 0 : box.width - own)

  const bright = isBright(context, box)
  context.globalAlpha = 0.8
  context.fillStyle = bright ? '#1b2d4f' : '#ffffff'
  // 照片明暗交错时，靠反色的柔和光晕保持可读
  context.shadowColor = bright ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)'
  context.shadowBlur = nameSize * 0.3
  let x = alignEnd(nameWidth)
  for (const part of parts) {
    context.font = part.font
    context.fillText(part.text, x, box.y + nameSize * 0.7)
    x += part.width
  }
  context.font = siteFont
  context.fillText(SITE, alignEnd(siteWidth), box.y + box.height)
  context.restore()
}
