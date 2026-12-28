/**
 * Adapted clock-driven clip player from designs/jean-motion/player.js.
 *
 * Unlike the preview script, each Vue mount creates its own instance; no globals
 * are read or written, and per-frame manifest durations are authoritative.
 */

import {
  isPetRestAction,
  resolvePetRestSteps,
  resolvePetRiseSteps,
  type PetClipStep,
} from './petRestCore'
import type { PetAction, PetAssetStatus, PetPlayback } from './petTypes'

export interface PetClipRuntime {
  frameCount: number
  durations?: number[]
  fps?: number
  loop: boolean
  cells?: number[] | null
}

export interface PetFrameResult {
  frame: number
  ended: boolean
  /** Time left before the picture changes or the clip ends; nothing to do until then. */
  remainingMs: number
}

export interface PetDisplayedAnimation {
  action: PetAction
  generation: number
  playback: PetPlayback
}

/**
 * Picks what the avatar draws. While the requested sheet is still downloading
 * the picture keeps moving instead of freezing on a still frame: an action that
 * is on screen plays to its end (`finishedGeneration`), then idle loops. Drag is
 * the exception because its pose has to follow the pointer immediately. An idle
 * loop that is already on screen is kept as is, so it never restarts.
 */
export function resolvePetDisplayedAnimation(
  requested: PetDisplayedAnimation,
  previous: PetDisplayedAnimation | undefined,
  requestedSheet: PetAssetStatus['sheet'],
  motionEnabled: boolean,
  finishedGeneration = -1,
): PetDisplayedAnimation {
  const awaitingSheet =
    motionEnabled && (requestedSheet === 'none' || requestedSheet === 'loading')
  const showIdle =
    requested.action === 'idle' || (awaitingSheet && requested.action !== 'drag')
  if (!showIdle) return requested
  if (
    requested.action !== 'idle' &&
    previous?.playback === 'once' &&
    previous.generation !== finishedGeneration
  ) {
    return previous
  }
  if (previous?.action === 'idle') return previous
  return { action: 'idle', generation: requested.generation, playback: 'loop' }
}

export function shouldPetAnimationLoop(
  action: PetAction,
  assetLoops: boolean,
  dragging: boolean,
): boolean {
  return assetLoops && (action !== 'drag' || dragging)
}

/** Sheet cell of a played frame. Clips may reuse cells, e.g. to get up in reverse. */
export function resolvePetCell(clip: { cells?: number[] | null }, frame: number): number {
  return clip.cells?.[frame] ?? frame
}

export function resolvePetFrame(
  clip: PetClipRuntime,
  elapsedMs: number,
  loop: boolean,
): PetFrameResult {
  const frameCount = Math.max(1, clip.frameCount)
  const durations =
    clip.durations && clip.durations.length >= frameCount
      ? clip.durations
      : Array.from({ length: frameCount }, () => 1000 / Math.max(1, clip.fps || 1))
  const total = durations.reduce((sum, value) => sum + value, 0)
  const cursor = loop
    ? Math.max(0, elapsedMs) % total
    : Math.min(Math.max(0, elapsedMs), Math.max(0, total - 0.001))
  let remaining = cursor

  for (let index = 0; index < durations.length; index += 1) {
    if (remaining < durations[index]) {
      const ended = !loop && elapsedMs >= total
      return { frame: index, ended, remainingMs: ended ? 0 : durations[index] - remaining }
    }
    remaining -= durations[index]
  }

  return { frame: frameCount - 1, ended: !loop && elapsedMs >= total, remainingMs: 0 }
}

export function resolvePetReverseFrame(
  clip: PetClipRuntime,
  elapsedMs: number,
  startFrame = clip.frameCount - 1,
): PetFrameResult {
  const frameCount = Math.max(1, clip.frameCount)
  const durations =
    clip.durations && clip.durations.length >= frameCount
      ? clip.durations
      : Array.from({ length: frameCount }, () => 1000 / Math.max(1, clip.fps || 1))
  const start = Math.min(frameCount - 1, Math.max(0, Math.floor(startFrame)))
  let remaining = Math.max(0, elapsedMs)

  for (let frame = start; frame > 0; frame -= 1) {
    const duration = durations[frame] ?? durations[durations.length - 1] ?? 100
    if (remaining < duration) return { frame, ended: false, remainingMs: duration - remaining }
    remaining -= duration
  }
  return { frame: 0, ended: true, remainingMs: 0 }
}

/** Plays the steps once, or repeats them from `loopFrom` when it is given. */
export function resolvePetSteps(
  steps: readonly PetClipStep[],
  elapsedMs: number,
  loopFrom: number | null,
): PetFrameResult {
  const total = (list: readonly PetClipStep[]) =>
    list.reduce((sum, step) => sum + step.durationMs, 0)
  let remaining = Math.max(0, elapsedMs)
  let queue = steps
  if (loopFrom !== null) {
    const intro = total(steps.slice(0, loopFrom))
    if (remaining >= intro) {
      queue = steps.slice(loopFrom)
      remaining = (remaining - intro) % total(queue)
    }
  }
  for (const step of queue) {
    if (remaining < step.durationMs) {
      return { frame: step.frame, ended: false, remainingMs: step.durationMs - remaining }
    }
    remaining -= step.durationMs
  }
  return { frame: queue[queue.length - 1].frame, ended: true, remainingMs: 0 }
}

export class PetFramePlayer {
  elapsedMs = 0
  action: string | null = null
  playing = true
  private currentClip: PetClipRuntime | null = null
  private currentPlayback: PetPlayback = 'loop'
  private reverseStartFrame = 0
  private currentFrame = 0
  private steps: PetClipStep[] = []
  private loopFrom: number | null = null

  select(
    action: string,
    clip: PetClipRuntime,
    playback: PetPlayback | boolean = 'loop',
    startFrame?: number,
  ) {
    const previousAction = this.action
    const previousFrame = this.currentFrame
    this.action = action
    this.currentClip = clip
    this.currentPlayback =
      typeof playback === 'boolean' ? (playback ? 'loop' : 'once') : playback
    this.reverseStartFrame = Math.min(
      Math.max(0, clip.frameCount - 1),
      Math.max(
        0,
        Math.floor(
          startFrame ??
            (this.currentPlayback === 'reverseOnce' && previousAction === action
              ? previousFrame
              : clip.frameCount - 1),
        ),
      ),
    )
    this.currentFrame = this.currentPlayback === 'reverseOnce' ? this.reverseStartFrame : 0
    this.steps = []
    this.loopFrom = null
    if (this.currentPlayback === 'rest' && isPetRestAction(action)) {
      const rest = resolvePetRestSteps(action, clip, startFrame)
      this.steps = rest.steps
      this.loopFrom = rest.loopFrom
      this.currentFrame = rest.steps[0].frame
    } else if (this.currentPlayback === 'rise' && isPetRestAction(action)) {
      // 起身的第一格留着当前画面，已经站着时也有东西可播
      this.currentFrame = startFrame ?? 0
      this.steps = [
        { frame: this.currentFrame, durationMs: 0 },
        ...resolvePetRiseSteps(action, clip, this.currentFrame),
      ]
    }
    this.elapsedMs = 0
    this.playing = true
  }

  tick(deltaMs: number): PetFrameResult {
    if (this.playing) {
      this.elapsedMs += Math.max(0, deltaMs)
    }
    if (!this.currentClip || !this.action) {
      return { frame: 0, ended: false, remainingMs: Number.POSITIVE_INFINITY }
    }
    const result = this.resolveFrame(this.currentClip)
    this.currentFrame = result.frame
    return result
  }

  private resolveFrame(clip: PetClipRuntime): PetFrameResult {
    if (this.steps.length > 0) return resolvePetSteps(this.steps, this.elapsedMs, this.loopFrom)
    if (this.currentPlayback === 'reverseOnce') {
      return resolvePetReverseFrame(clip, this.elapsedMs, this.reverseStartFrame)
    }
    return resolvePetFrame(clip, this.elapsedMs, this.currentPlayback === 'loop')
  }

  /** The frame to draw right now, before the next tick. */
  get frame(): number {
    return this.currentFrame
  }

  get loop(): boolean {
    return this.currentPlayback === 'loop'
  }
}
