/** 台词拼图：第一张留完整画面，后面每张只留台词那一条，上下拼成一张长图 */

/** 三条线在画面里的高度，0 到 1：第一张从 top 开始，台词从 line 到 bottom */
export interface LineBand {
  top: number
  line: number
  bottom: number
}
export type LineEdge = keyof LineBand

export const DEFAULT_BAND: LineBand = { top: 0, line: 0.8, bottom: 1 }
/** 台词那一条至少这么高 */
export const MIN_BAND = 0.04

interface Size {
  width: number
  height: number
}

export interface LineSlice {
  /** 取素材的哪一段，像素 */
  from: number
  length: number
  /** 放在长图的哪里，像素 */
  y: number
  height: number
  /** 台词那一条在长图里的位置 */
  bandY: number
  bandHeight: number
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** 移动其中一条线，不会越过旁边的线 */
export function moveEdge(band: LineBand, edge: LineEdge, value: number): LineBand {
  if (edge === 'top') return { ...band, top: clamp(value, 0, band.line) }
  if (edge === 'line') return { ...band, line: clamp(value, band.top, band.bottom - MIN_BAND) }
  return { ...band, bottom: clamp(value, band.line + MIN_BAND, 1) }
}

/** 每张缩放到同样的宽度后，各自放在哪里 */
export function layoutLines(shots: Size[], band: LineBand, width: number) {
  let y = 0
  const slices = shots.map((shot, index): LineSlice => {
    const start = index ? band.line : band.top
    const scale = width / shot.width
    const height = Math.max(1, Math.round((band.bottom - start) * shot.height * scale))
    const bandHeight = Math.min(height, Math.round((band.bottom - band.line) * shot.height * scale))
    const slice = {
      from: start * shot.height,
      length: (band.bottom - start) * shot.height,
      y,
      height,
      bandY: y + height - bandHeight,
      bandHeight,
    }
    y += height
    return slice
  })
  return { slices, height: y }
}

/** 手机浏览器对画布大小有限制，太长时整体缩小 */
const MAX_WIDTH = 1080
const MAX_HEIGHT = 8000
const MAX_AREA = 16_000_000

export function linesWidth(shots: Size[], band: LineBand) {
  const wanted = clamp(Math.max(...shots.map(({ width }) => width)), 480, MAX_WIDTH)
  const { height } = layoutLines(shots, band, wanted)
  const shrink = Math.min(1, MAX_HEIGHT / height, Math.sqrt(MAX_AREA / (height * wanted)))
  return Math.floor(wanted * shrink)
}
