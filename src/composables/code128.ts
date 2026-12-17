/**
 * Code 128（B 字符集）条码编码。
 *
 * 首页曲目单背封上的条码用它生成，内容是网站地址，扫码可以读出真实信息。
 * 纯函数：服务端（SSG）和客户端得到的结果完全一致，不需要额外依赖。
 */

/** 值 0–106 对应的条 / 空宽度（单位：模块），偶数位是条，奇数位是空；106 为终止符 */
const PATTERNS = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 ' +
  '112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 ' +
  '311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 ' +
  '112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 ' +
  '122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 ' +
  '124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'
).split(' ')

const START_B = 104
const STOP = 106

export interface Code128Bar {
  /** 起点（模块），已包含左侧静区 */
  x: number
  width: number
}

export interface Code128Result {
  bars: Code128Bar[]
  /** 总宽度（模块），包含两侧静区 */
  width: number
}

/**
 * @param text 只能包含 ASCII 32–126 的字符
 * @param quietZone 两侧静区宽度（模块）。扫码需要留白，标准要求至少 10
 */
export function encodeCode128B(text: string, quietZone = 10): Code128Result {
  if (!text) throw new Error('Code 128: text is empty')

  const values = [START_B]
  for (const char of text) {
    const code = char.charCodeAt(0)
    if (code < 32 || code > 126) {
      throw new Error(`Code 128 B cannot encode "${char}"`)
    }
    values.push(code - 32)
  }

  // 校验值：起始符权重 1，第 n 个数据字符权重 n
  const checksum = values.reduce((sum, value, index) => sum + value * Math.max(index, 1), 0) % 103
  values.push(checksum, STOP)

  const bars: Code128Bar[] = []
  let x = quietZone
  for (const value of values) {
    const pattern = PATTERNS[value]!
    for (let index = 0; index < pattern.length; index += 1) {
      const width = Number(pattern[index])
      if (index % 2 === 0) bars.push({ x, width })
      x += width
    }
  }

  return { bars, width: x + quietZone }
}
