import { PATTERNS, type PatternId, type PopStyle, type PopWords } from './types'

/** 文字转成 32 位整数（FNV-1a） */
export function hashText(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  // 再搅拌一遍，否则只差最后一个字的内容会得到很接近的结果
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return (hash ^ (hash >>> 13)) >>> 0
}

export function hashBytes(bytes: Uint8Array) {
  let hash = 2166136261
  for (let i = 0; i < bytes.length; i += 1) hash = Math.imul(hash ^ bytes[i], 16777619)
  return hash >>> 0
}

/** 种子相同，得到的一串随机数就相同 */
export function createRandom(seed: number) {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface PopSeeds {
  pattern: PatternId
  patternSeed: number
  colorSeed: number
  /** 由全部内容算出的编号，内容相同编号就相同；不代表全站第几张 */
  code: string
}

export function popSeeds(fingerprint: string, words: PopWords, style: PopStyle): PopSeeds {
  const base = [fingerprint, words.title.trim(), words.date].join('\n')
  const patternSeed = hashText(`${base}\npattern\n${style.patternRoll}`)
  const colorSeed = hashText(`${base}\ncolor\n${style.colorRoll}`)
  const pattern = style.pattern === 'auto' ? PATTERNS[patternSeed % PATTERNS.length] : style.pattern
  const digits = hashText([patternSeed, colorSeed, pattern, words.line.trim()].join('\n'))
    .toString(36)
    .toUpperCase()
    .padStart(7, '0')
  return {
    pattern,
    patternSeed,
    colorSeed,
    code: `EOM-${digits.slice(0, 3)}-${digits.slice(3)}`,
  }
}
