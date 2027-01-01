import type { StickerClock, TextMotion } from './types'

export const TEXT_MOTIONS: TextMotion[] = [
  'none',
  'type',
  'wave',
  'shake',
  'bounce',
  'pulse',
  'blink',
]

/** 文字动起来时每帧多久，约 12 帧每秒 */
const STEP = 80
/** 一轮最长多久、最多多少帧，控制动图体积 */
const MAX_TOTAL = 4000
const MAX_FRAMES = 50

/** 各种动效一个来回多久；逐字出现按字数另算 */
const CYCLES: Record<Exclude<TextMotion, 'none' | 'type'>, number> = {
  wave: 960,
  shake: 480,
  bounce: 640,
  pulse: 800,
  blink: 800,
}

/** 逐字出现：每个字的时间，以及全部出现后停留多久 */
const LETTER = 120
const HOLD = 1000

/** 这种动效至少要多长的画面才演得完 */
export function motionLength(motion: TextMotion, letters: number) {
  if (motion === 'none') return 0
  if (motion === 'type') return Math.min(MAX_TOTAL, Math.max(1, letters) * LETTER + HOLD)
  return CYCLES[motion]
}

export interface WovenStep {
  /** 原来的第几帧 */
  index: number
  delay: number
  clock: StickerClock
}

/**
 * 把文字动效编进画面的播放顺序：画面不动时按动效的长度重复同一帧，
 * 画面太短时多播几遍，一帧停留太久时拆开，文字才动得起来
 */
export function weaveSteps(delays: number[], need: number): WovenStep[] {
  const once = delays.reduce((sum, delay) => sum + delay, 0)
  if (!delays.length || !need || !once) return []
  const still = delays.length === 1
  const rounds = still ? 1 : Math.max(1, Math.min(Math.ceil(need / once - 0.25), MAX_TOTAL / once))
  const sequence = still
    ? [{ index: 0, delay: need }]
    : Array.from({ length: Math.floor(rounds) }, () =>
        delays.map((delay, index) => ({ index, delay })),
      ).flat()
  const total = sequence.reduce((sum, { delay }) => sum + delay, 0)
  const step = Math.max(STEP, total / MAX_FRAMES)
  const woven: WovenStep[] = []
  let time = 0
  for (const { index, delay } of sequence) {
    // 略短于两步的不拆，少一帧动图就小一些
    const pieces = Math.max(1, Math.floor(delay / step + 1e-6))
    for (let piece = 0; piece < pieces; piece += 1) {
      woven.push({ index, delay: delay / pieces, clock: { time, total } })
      time += delay / pieces
    }
  }
  return woven
}

/** 整段文字的姿态；位移以字号为单位，旋转为弧度 */
export interface TextPose {
  x: number
  y: number
  rotate: number
  scale: number
  visible: boolean
}

const STILL: TextPose = { x: 0, y: 0, rotate: 0, scale: 1, visible: true }

const SHAKE: [number, number, number][] = [
  [-0.07, 0.04, -0.035],
  [0.06, -0.05, 0.03],
  [-0.04, -0.06, 0.02],
  [0.07, 0.05, -0.025],
  [-0.06, 0.05, 0.035],
  [0.05, -0.03, -0.02],
]

/** 在一个来回里的位置，0 到 1；凑成整数个来回，首尾接得上 */
function phaseOf(motion: keyof typeof CYCLES, { time, total }: StickerClock) {
  const rounds = Math.max(1, Math.round(total / CYCLES[motion]))
  return ((time / total) * rounds) % 1
}

export function textPose(motion: TextMotion, clock?: StickerClock): TextPose {
  if (!clock || motion === 'none' || motion === 'type' || motion === 'wave') return STILL
  const phase = phaseOf(motion, clock)
  switch (motion) {
    case 'shake': {
      const [x, y, rotate] = SHAKE[Math.min(SHAKE.length - 1, Math.floor(phase * SHAKE.length))]
      return { ...STILL, x, y, rotate }
    }
    case 'bounce':
      return { ...STILL, y: -0.4 * Math.sin(phase * Math.PI) }
    case 'pulse':
      return { ...STILL, scale: 1 + 0.1 * Math.sin(phase * Math.PI * 2) }
    default:
      return { ...STILL, visible: phase < 0.65 }
  }
}

/** 波浪：第 index 个字向上或向下多少，以字号为单位 */
export function waveOffset(index: number, clock?: StickerClock) {
  if (!clock) return 0
  return 0.16 * Math.sin(phaseOf('wave', clock) * Math.PI * 2 - index * 0.75)
}

/**
 * 逐字出现：此刻显示前几个字。
 * 一轮从“全部显示”开始：聊天列表里的缩略图只显示第一帧，这样能看到完整的话
 */
export function typedLetters(letters: number, clock?: StickerClock) {
  if (!clock) return letters
  const typing = Math.min(letters * LETTER, clock.total * 0.65)
  const since = clock.time - (clock.total - typing)
  return since < 0 ? letters : Math.min(letters, Math.floor((since / typing) * letters))
}
