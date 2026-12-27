/**
 * 久无操作时的休息：坐下等着，再趴下睡着，有人回来就起身。
 *
 * 用的是现成的 sit 和 sleep 图集，只改播放方式：播到停住的地方循环，起身时从当前
 * 姿势倒着站回去。sleep 会经过和 sit 完全相同的坐姿，所以坐着可以直接接着趴下。
 */

import type { PetAction } from './petTypes'

export type PetRestAction = Extract<PetAction, 'sit' | 'sleep'>

/** 播放中的一格：帧序号（manifest 的播放顺序）和停留时长 */
export interface PetClipStep {
  frame: number
  durationMs: number
}

interface PetRestClip {
  /** 停住以后反复播放的部分，第一格之前是坐下或趴下的过程 */
  hold: readonly (readonly [frame: number, durationMs: number])[]
  /** 停住以后要起身时，从这一帧播到结尾 */
  riseFrame: number
  /** 坐稳的那一帧，两组动作在这里画面相同 */
  seatedFrame: number
}

export const PET_REST_CLIPS: Record<PetRestAction, PetRestClip> = {
  // 坐着：隔几秒眨一次眼，间隔不等
  sit: {
    hold: [
      [13, 2600],
      [14, 42],
      [15, 110],
      [16, 42],
      [13, 3900],
      [14, 42],
      [15, 90],
      [16, 42],
      [13, 200],
      [14, 42],
      [15, 90],
      [16, 42],
      [13, 1700],
    ],
    riseFrame: 18,
    seatedFrame: 13,
  },
  // 睡着：慢慢呼吸，约 2.3 秒一次
  sleep: {
    hold: [
      [34, 560],
      [35, 190],
      [36, 190],
      [37, 190],
      [38, 480],
      [39, 220],
      [40, 220],
      [41, 220],
    ],
    riseFrame: 51,
    seatedFrame: 11,
  },
}

export function isPetRestAction(action: string | null): action is PetRestAction {
  return action === 'sit' || action === 'sleep'
}

interface RestClipRuntime {
  frameCount: number
  durations?: number[]
  cells?: number[] | null
}

function clipSteps(clip: RestClipRuntime, from: number, to: number): PetClipStep[] {
  return Array.from({ length: Math.max(0, to - from) }, (_, index) => ({
    frame: from + index,
    durationMs: clip.durations?.[from + index] ?? 42,
  }))
}

/** 从 fromFrame 开始坐下或趴下，然后从 loopFrom 起一直循环 */
export function resolvePetRestSteps(
  action: PetRestAction,
  clip: RestClipRuntime,
  fromFrame = 0,
): { steps: PetClipStep[]; loopFrom: number } {
  const { hold } = PET_REST_CLIPS[action]
  const enter = clipSteps(clip, fromFrame, hold[0][0])
  return {
    steps: [...enter, ...hold.map(([frame, durationMs]) => ({ frame, durationMs }))],
    loopFrom: enter.length,
  }
}

/** 从 currentFrame 的姿势站起来；还没坐下或趴下时，从对应的位置倒回去 */
export function resolvePetRiseSteps(
  action: PetRestAction,
  clip: RestClipRuntime,
  currentFrame: number,
): PetClipStep[] {
  const { hold, riseFrame } = PET_REST_CLIPS[action]
  if (currentFrame >= riseFrame) return clipSteps(clip, currentFrame + 1, clip.frameCount)
  if (currentFrame >= hold[0][0]) return clipSteps(clip, riseFrame, clip.frameCount)
  const cell = clip.cells?.[currentFrame] ?? currentFrame
  const mirrored = clip.cells?.lastIndexOf(cell) ?? clip.frameCount - 1
  return clipSteps(clip, mirrored + 1, clip.frameCount)
}
