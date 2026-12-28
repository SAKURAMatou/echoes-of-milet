import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PetFramePlayer,
  resolvePetDisplayedAnimation,
  resolvePetCell,
  resolvePetFrame,
  resolvePetReverseFrame,
  shouldPetAnimationLoop,
} from '../../src/composables/pet/petFramePlayer.ts'

const twoFrameClip = {
  frameCount: 2,
  durations: [100, 300],
  fps: 10,
  loop: false,
}

test('frameAt honors per-frame durations instead of assuming a fixed fps', () => {
  assert.deepEqual(resolvePetFrame(twoFrameClip, 99, false), {
    frame: 0,
    ended: false,
    remainingMs: 1,
  })
  assert.deepEqual(resolvePetFrame(twoFrameClip, 100, false), {
    frame: 1,
    ended: false,
    remainingMs: 300,
  })
  assert.deepEqual(resolvePetFrame(twoFrameClip, 400, false), {
    frame: 1,
    ended: true,
    remainingMs: 0,
  })
})

test('loop playback wraps elapsed time without ending', () => {
  assert.deepEqual(resolvePetFrame(twoFrameClip, 400, true), {
    frame: 0,
    ended: false,
    remainingMs: 100,
  })
  assert.deepEqual(resolvePetFrame(twoFrameClip, 520, true), {
    frame: 1,
    ended: false,
    remainingMs: 280,
  })
})

test('player tick selects a new clip per instance and returns stale-agnostic frames', () => {
  const player = new PetFramePlayer()
  player.select('happy', twoFrameClip, false)
  assert.equal(player.tick(50).frame, 0)
  assert.equal(player.tick(50).frame, 1)
  const ended = player.tick(300)
  assert.equal(ended.ended, true)
})

test('sleeping until the reported time wakes exactly once per picture', () => {
  const player = new PetFramePlayer()
  player.select('idle', { ...twoFrameClip, loop: true }, 'loop')
  let result = player.tick(0)
  const frames = [result.frame]
  for (let wake = 0; wake < 4; wake += 1) {
    result = player.tick(result.remainingMs)
    frames.push(result.frame)
  }
  assert.deepEqual(frames, [0, 1, 0, 1, 0])
})

test('drag loops only during a real pointer drag', () => {
  assert.equal(shouldPetAnimationLoop('drag', true, true), true)
  assert.equal(shouldPetAnimationLoop('drag', true, false), false)
  assert.equal(shouldPetAnimationLoop('idle', true, false), true)
  assert.equal(shouldPetAnimationLoop('happy', false, false), false)
})

test('forward-hold finishes on the last frame and reverse-once returns to frame zero', () => {
  const player = new PetFramePlayer()
  player.select('lookLeft', twoFrameClip, 'forwardHold')
  assert.deepEqual(player.tick(400), { frame: 1, ended: true, remainingMs: 0 })

  player.select('lookLeft', twoFrameClip, 'reverseOnce', 1)
  assert.deepEqual(player.tick(299), { frame: 1, ended: false, remainingMs: 1 })
  assert.deepEqual(player.tick(1), { frame: 0, ended: true, remainingMs: 0 })
  assert.deepEqual(resolvePetReverseFrame(twoFrameClip, 0, 1), {
    frame: 1,
    ended: false,
    remainingMs: 300,
  })
})

test('something keeps moving until the requested sheet has loaded', () => {
  const idle = { action: 'idle', generation: 4, playback: 'loop' } as const
  const sit = { action: 'sit', generation: 5, playback: 'once' } as const

  assert.equal(resolvePetDisplayedAnimation(sit, idle, 'none', true), idle)
  assert.equal(resolvePetDisplayedAnimation(sit, idle, 'loading', true), idle)
  assert.equal(resolvePetDisplayedAnimation(sit, idle, 'ready', true), sit)

  // Failed sheets and reduced motion fall back to the still pose of the action.
  assert.equal(resolvePetDisplayedAnimation(sit, idle, 'error', true), sit)
  assert.equal(resolvePetDisplayedAnimation(sit, idle, 'none', false), sit)

  // An action that is still playing carries on; once it ends, a fresh idle loop starts.
  const happy = { action: 'happy', generation: 3, playback: 'once' } as const
  assert.equal(resolvePetDisplayedAnimation(sit, happy, 'loading', true), happy)
  assert.equal(resolvePetDisplayedAnimation(sit, happy, 'ready', true), sit)
  assert.deepEqual(resolvePetDisplayedAnimation(sit, happy, 'loading', true, 3), {
    action: 'idle',
    generation: 5,
    playback: 'loop',
  })

  // Drag must follow the pointer at once, even with only a still pose.
  const drag = { action: 'drag', generation: 6, playback: 'loop' } as const
  assert.equal(resolvePetDisplayedAnimation(drag, idle, 'loading', true), drag)

  // Giving up on the action returns to the idle loop that never stopped.
  const nextIdle = { action: 'idle', generation: 7, playback: 'loop' } as const
  assert.equal(resolvePetDisplayedAnimation(nextIdle, idle, 'ready', true), idle)
})

test('clips can reuse sheet cells; plain clips play them in order', () => {
  const clip = { cells: [0, 1, 2, 1, 0] }
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((frame) => resolvePetCell(clip, frame)),
    [0, 1, 2, 1, 0],
  )
  assert.equal(resolvePetCell({}, 3), 3)
  assert.equal(resolvePetCell({ cells: null }, 3), 3)
})
