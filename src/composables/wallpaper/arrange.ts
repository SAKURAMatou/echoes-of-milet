/** 一键构图用的排布计算：照片有几张，就算出几个位置。只有数字，不涉及画布 */

/** 把数量尽量平均地分到几行，多出来的放在后面的行 */
export function splitRows(count: number, rows: number) {
  const base = Math.floor(count / rows)
  const extra = count % rows
  return Array.from({ length: rows }, (_, index) => base + (index >= rows - extra ? 1 : 0))
}

/** 相融的照片接近头肩照的比例最好看；3 张以内排成一条，再多就分行，避免切得太窄 */
const CELL_ASPECT = 0.75

export function fusionRows(count: number, width: number, height: number) {
  if (count <= 3) return width > height ? [count] : Array.from({ length: count }, () => 1)
  let best = 1
  let bestGap = Infinity
  for (let rows = 1; rows <= count; rows += 1) {
    const aspect = width / (count / rows) / (height / rows)
    const gap = Math.abs(Math.log(aspect / CELL_ASPECT))
    if (gap < bestGap) [best, bestGap] = [rows, gap]
  }
  return splitRows(count, best)
}

/** 一条线上的几段：比平分的长一些，多出来的就是相融的部分。fade 是渐隐占自身长度的百分比 */
export function overlapBands(count: number) {
  const size = count > 1 ? 1 / count + (count > 3 ? 0.24 / count : count > 2 ? 0.08 : 0.12) : 1
  const step = count > 1 ? (1 - size) / (count - 1) : 0
  return {
    size,
    fade: count > 1 ? ((size - step) / size) * 100 : 0,
    centers: Array.from({ length: count }, (_, index) => index * step + size / 2),
  }
}

export interface PersonSpot {
  /** 中心的横向位置，占画面宽度的比例 */
  x: number
  /** 底边的位置，1 为画面底边 */
  bottom: number
  /** 人物最多占多高、多宽 */
  height: number
  width: number
  /** 0 是最前面一排 */
  row: number
  /** 0 在这一排的正中，1 在最边上 */
  depth: number
}

interface GroupOptions {
  /** 一排最多几个人 */
  perRow: number
  /** 从画面左边算起，可以站人的宽度 */
  area: number
  /** 从画面底边算起，整组人的高度 */
  total: number
  /** 每人的宽度是平分宽度的几倍，越大叠得越多 */
  overlap: number
}

/** 人物站成几排，像合影一样：前排在下面，后排往上错开，从前排开始填 */
export function groupSpots(count: number, options: GroupOptions): PersonSpot[] {
  const { perRow, area, total, overlap } = options
  const rows = splitRows(count, Math.max(1, Math.ceil(count / perRow))).reverse()
  const step = rows.length > 1 ? total * (rows.length > 2 ? 0.24 : 0.35) : 0
  const height = total - step * (rows.length - 1)
  // 相邻两排错开半个身位，后排才不会被完全挡住；人数相同时要多留出这半个位置
  const widest = Math.max(...rows)
  const even = rows.some((size, row) => row > 0 && size === widest && rows[row - 1] === widest)
  const columns = widest + (even ? 0.5 : 0)
  const slot = area / columns
  return rows.flatMap((size, row) => {
    const shift = (row % 2) / 2
    const start = (Math.round((columns - size) / 2 - shift) + shift) * slot
    const middle = (size - 1) / 2
    return Array.from({ length: size }, (_, index) => ({
      x: start + slot * (index + 0.5),
      bottom: 1 - row * step,
      height,
      width: slot * (size > 1 ? overlap : 1),
      row,
      depth: middle ? Math.abs(index - middle) / middle : 0,
    }))
  })
}
