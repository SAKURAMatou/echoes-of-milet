/** 选中的一段，秒 */
export interface Clip {
  start: number
  length: number
}
export interface ClipLimits {
  /** 视频总长 */
  duration: number
  min: number
  max: number
}

/** 胶片条一次显示多少秒：两秒的选框在手机上也有手指那么宽 */
export const STRIP_SECONDS = 12
/** 选框离胶片条边缘不到这个比例时，松手后重新居中 */
const STRIP_MARGIN = 0.12

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** 长度和位置都收回到允许的范围 */
export function fitClip({ start, length }: Clip, { duration, min, max }: ClipLimits): Clip {
  const fitted = clamp(length, Math.min(min, duration), Math.min(max, duration))
  return { start: clamp(start, 0, duration - fitted), length: fitted }
}

/** 整段移动，长度不变 */
export function moveClip(clip: Clip, delta: number, limits: ClipLimits): Clip {
  return fitClip({ ...clip, start: clip.start + delta }, limits)
}

/** 拖开头：结尾不动 */
export function trimStart({ start, length }: Clip, delta: number, limits: ClipLimits): Clip {
  const end = start + length
  const next = clamp(
    start + delta,
    Math.max(0, end - limits.max),
    end - Math.min(limits.min, length),
  )
  return { start: next, length: end - next }
}

/** 拖结尾：开头不动 */
export function trimEnd({ start, length }: Clip, delta: number, limits: ClipLimits): Clip {
  const longest = Math.min(limits.max, limits.duration - start)
  return { start, length: clamp(length + delta, Math.min(limits.min, longest), longest) }
}

/** 胶片条从第几秒开始显示；current 里已经放得下、离边不太近时保持不动 */
export function stripFrom(
  { start, length }: Clip,
  duration: number,
  span: number,
  current: number | null = null,
): number {
  const last = Math.max(0, duration - span)
  if (current !== null) {
    const margin = span * STRIP_MARGIN
    const roomBefore = start - current >= margin || (current <= 0 && start >= 0)
    const roomAfter = current + span - start - length >= margin || current >= last
    if (roomBefore && roomAfter && start >= current && start + length <= current + span + 1e-6)
      return current
  }
  return clamp(start + length / 2 - span / 2, 0, last)
}

/** 前后移动若干帧，停在那一帧的正中间，避免压在两帧交界上时显示不准 */
export function stepFrames(time: number, count: number, frameTime: number): number {
  const index = Math.floor(time / frameTime + 1e-6)
  return Math.max(0, index + count + 0.5) * frameTime
}

/** 按下的位置对应什么操作；left、right 是选框两边，单位都是像素 */
export function stripActionAt(x: number, left: number, right: number, reach: number) {
  const inner = Math.min(reach / 2, (right - left) / 4)
  if (x >= left - reach && x < left + inner) return 'start'
  if (x > right - inner && x <= right + reach) return 'end'
  return x >= left && x <= right ? 'move' : 'jump'
}

/** 12:34.56，超过一小时为 1:02:03.45；precise 为 false 时只到秒 */
export function formatTime(seconds: number, precise = true): string {
  // 先取整到百分之一秒再拆开，不会出现 0:60.00
  const total = Math.round(Math.max(0, seconds) * 100)
  const whole = Math.floor(total / 100)
  const pad = (value: number) => String(value).padStart(2, '0')
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor(whole / 60) % 60
  const clock = hours ? `${hours}:${pad(minutes)}` : `${minutes}`
  return `${clock}:${pad(whole % 60)}${precise ? `.${pad(total % 100)}` : ''}`
}

/** 读懂“83.5”“1:23.5”“1:02:03”，也接受全角符号；看不懂时返回 null */
export function parseTime(text: string): number | null {
  const plain = text.normalize('NFKC').replace(/[。,]/g, '.').trim()
  if (!/^\d+(:\d{1,2}){0,2}(\.\d*)?$/.test(plain)) return null
  return plain.split(':').reduce((sum, part) => sum * 60 + Number(part), 0)
}
