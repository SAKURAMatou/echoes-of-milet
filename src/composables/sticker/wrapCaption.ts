/// <reference lib="es2022.intl" />
// Intl.Segmenter 的类型不在项目默认的 lib 里
import { MAX_CAPTION_LINES } from './types'

/** 一行超过这么多个字宽就折成两行；再长的话，240 像素的表情里字会小到看不清 */
export const MAX_LINE_EMS = 10

/** 不能放在行首的标点和小假名 */
const NO_START = /^[\s，。、！？；：…～ー）」』】》,.!?;:)\]っゃゅょぁぃぅぇぉッャュョァィゥェォ]/

/** 可以断开的位置：优先按词断，浏览器不支持分词时按字断，英文单词始终完整 */
function breakPoints(text: string): number[] {
  const words =
    typeof Intl.Segmenter === 'function'
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text),
          (part) => part.segment,
        )
      : (text.match(/[\p{Script=Latin}\d'’-]+|./gsu) ?? [])
  const points: number[] = []
  let at = 0
  for (const word of words) {
    if (at && !NO_START.test(word)) points.push(at)
    at += word.length
  }
  return points
}

/** 太长的一行从中间附近折成两行，两行尽量一样长；用户自己换过行时保持原样 */
export function wrapCaption(text: string, widthOf: (line: string) => number, em: number): string[] {
  const lines = text.split('\n').map((line) => line.trim())
  if (lines.length > 1 || widthOf(lines[0]) <= MAX_LINE_EMS * em) return lines
  let best = lines
  let shortest = Infinity
  for (const point of breakPoints(lines[0])) {
    const pair = [lines[0].slice(0, point).trim(), lines[0].slice(point).trim()]
    const widest = Math.max(...pair.map(widthOf))
    if (widest < shortest) [best, shortest] = [pair, widest]
  }
  return best
}

/** 行数太多时把多余的换行去掉 */
export function limitLines(text: string): string {
  const lines = text.split('\n')
  if (lines.length <= MAX_CAPTION_LINES) return text
  const kept = lines.slice(0, MAX_CAPTION_LINES - 1)
  return [...kept, lines.slice(MAX_CAPTION_LINES - 1).join('')].join('\n')
}
