import type { StickerPose } from './types'

/** 播放顺序里的一步：第几幅画面、停留多久 */
export interface TimelineStep {
  index: number
  delay: number
}

/** GIF 的时间单位是 10 毫秒；误差累计到下一帧，总时长不变 */
export function roundDelays(delays: number[]) {
  let elapsed = 0
  let written = 0
  return delays.map((delay) => {
    elapsed += delay
    const rounded = Math.max(20, Math.round((elapsed - written) / 10) * 10)
    written += rounded
    return rounded
  })
}

/** 把过短的帧并进前一帧，减少帧数但不改变总时长 */
export function mergeShortSteps(steps: TimelineStep[], minimum: number) {
  const merged: TimelineStep[] = []
  for (const step of steps) {
    const last = merged[merged.length - 1]
    if (last && (last.delay < minimum || last.index === step.index)) last.delay += step.delay
    else merged.push({ ...step })
  }
  const tail = merged[merged.length - 1]
  if (merged.length > 1 && tail.delay < minimum / 2) {
    merged[merged.length - 2].delay += tail.delay
    merged.pop()
  }
  return merged
}

/** 均匀抽帧，被抽掉的时间并进前一帧 */
export function thinSteps<T extends { delay: number }>(steps: T[], keep: number): T[] {
  const count = Math.max(1, Math.round(steps.length * keep))
  if (count >= steps.length) return steps
  const thinned: T[] = []
  let group = -1
  steps.forEach((step, position) => {
    const next = Math.floor((position * count) / steps.length)
    if (next !== group) {
      group = next
      thinned.push({ ...step })
    } else thinned[thinned.length - 1].delay += step.delay
  })
  return thinned
}

/** 来回播放：倒放部分去掉两端，接头处不会卡一下 */
export function pingPong<T>(steps: T[]) {
  return [...steps, ...steps.slice(1, -1).reverse()]
}

/** 视频要截取的时间点 */
export function sampleTimes(start: number, length: number, fps: number, duration: number) {
  const count = Math.max(1, Math.round(length * fps))
  // 最后一刻往往已经没有画面，留一点余量
  const last = Math.max(0, duration - 0.05)
  return Array.from({ length: count }, (_, index) => Math.min(last, start + (index + 0.5) / fps))
}

/** 播放到 time 毫秒时是第几步 */
export function stepAt(delays: number[], time: number) {
  const total = delays.reduce((sum, delay) => sum + delay, 0)
  if (!total) return 0
  let left = time % total
  for (let index = 0; index < delays.length; index += 1) {
    left -= delays[index]
    if (left < 0) return index
  }
  return delays.length - 1
}

export type StickerMotion = 'none' | 'shake' | 'bounce' | 'pulse' | 'sway' | 'pop'
export const STICKER_MOTIONS: StickerMotion[] = ['none', 'shake', 'bounce', 'pulse', 'sway', 'pop']

export const STILL: StickerPose = { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1, pivot: 1 }

const SHAKE: [number, number, number][] = [
  [-0.025, 0.012, -0.03],
  [0.022, -0.016, 0.025],
  [-0.014, -0.02, 0.018],
  [0.026, 0.014, -0.022],
  [-0.02, 0.018, 0.028],
  [0.016, -0.01, -0.016],
]

function motionPose(motion: StickerMotion, progress: number, index: number): StickerPose {
  const wave = Math.sin(progress * Math.PI * 2)
  switch (motion) {
    case 'shake': {
      const [x, y, rotate] = SHAKE[index % SHAKE.length]
      return { ...STILL, x, y, rotate, pivot: 0.5 }
    }
    case 'bounce': {
      // 落地时压扁，腾空时拉长
      const height = Math.abs(Math.sin(progress * Math.PI))
      const squash = 0.09 * Math.max(0, 1 - height * 3.2) - 0.04 * height
      return { ...STILL, y: -0.13 * height, scaleX: 1 + squash, scaleY: 1 - squash }
    }
    case 'pulse': {
      const scale = 1 + 0.07 * wave
      return { ...STILL, scaleX: scale, scaleY: scale }
    }
    case 'sway':
      return { ...STILL, rotate: 0.12 * wave }
    case 'pop': {
      // 从小冲到眼前，略微过头再弹回，然后停住
      const time = Math.min(1, progress / 0.55)
      const eased = 1 + 2.3 * (time - 1) ** 3 + 1.3 * (time - 1) ** 2
      const scale = 0.25 + 0.75 * eased
      return { ...STILL, scaleX: scale, scaleY: scale }
    }
    default:
      return STILL
  }
}

const MOTION_FRAMES: Record<StickerMotion, [count: number, delay: number]> = {
  none: [1, 1000],
  shake: [6, 60],
  bounce: [10, 60],
  pulse: [10, 80],
  sway: [12, 80],
  pop: [14, 70],
}

/**
 * 动起来需要的空间：抠出的人物缩小一点，头不会顶出画面；
 * 铺满的照片在抖动和缩放时反而放大一点，不会露出边缘，其余动效缩成一张卡片
 */
const ROOM: Record<StickerMotion, [cut: number, covered: number]> = {
  none: [1, 1],
  shake: [0.96, 1.1],
  bounce: [0.84, 0.84],
  pulse: [0.92, 1.08],
  sway: [0.88, 0.8],
  pop: [0.94, 1],
}

/** 一轮动效的全部姿态，首尾相接；covered 表示画面是铺满方格的照片 */
export function motionPoses(
  motion: StickerMotion,
  covered = false,
): { pose: StickerPose; delay: number }[] {
  const [count, delay] = MOTION_FRAMES[motion]
  const room = ROOM[motion][covered ? 1 : 0]
  const poses: { pose: StickerPose; delay: number }[] = []
  for (let index = 0; index < count; index += 1) {
    const base = motionPose(motion, index / count, index)
    const pose = { ...base, scaleX: base.scaleX * room, scaleY: base.scaleY * room }
    const last = poses[poses.length - 1]
    // 停住不动的部分只用一帧
    const still = last && last.pose.scaleX === pose.scaleX && motion === 'pop'
    if (still) last.delay += delay
    else poses.push({ pose, delay })
  }
  return poses
}
