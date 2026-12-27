import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { PetFramePlayer } from '../../src/composables/pet/petFramePlayer.ts'
import {
  PET_REST_CLIPS,
  resolvePetRestSteps,
  resolvePetRiseSteps,
} from '../../src/composables/pet/petRestCore.ts'
import { PET_ASSET_WAIT_MS, PET_REST_SIT_MS, PET_REST_SLEEP_MS } from '../../src/config/pet.ts'
import { petOnPage } from './petOnPage.ts'

const manifest = JSON.parse(
  readFileSync(new URL('../../src/assets/pet/manifest.json', import.meta.url), 'utf8'),
)
const { sit, sleep } = manifest.animations
const cells = (clip: typeof sit, frames: { frame: number }[]) =>
  frames.map(({ frame }) => clip.cells[frame])

test('rest clips point at the right frames of the sheets', () => {
  assert.equal(sit.cells[PET_REST_CLIPS.sit.seatedFrame], 13)
  assert.equal(sleep.cells[PET_REST_CLIPS.sleep.seatedFrame], 11)

  // 停住时只用坐稳和睡着的画面；起身的第一格紧挨着它们
  const held = (action: 'sit' | 'sleep', clip: typeof sit) =>
    new Set(PET_REST_CLIPS[action].hold.map(([frame]) => clip.cells[frame]))
  assert.deepEqual([...held('sit', sit)].sort(), [13, 14, 15])
  assert.deepEqual([...held('sleep', sleep)].sort(), [33, 34, 35, 36, 37])
  assert.equal(sit.cells[PET_REST_CLIPS.sit.riseFrame], 12)
  assert.equal(sleep.cells[PET_REST_CLIPS.sleep.riseFrame], 32)

  for (const [action, clip] of [
    ['sit', sit],
    ['sleep', sleep],
  ] as const) {
    const { steps, loopFrom } = resolvePetRestSteps(action, clip)
    assert.equal(steps[0].frame, 0)
    // 一路上相邻两格最多跳一格，循环接缝也一样
    const path = cells(clip, [...steps, steps[loopFrom]])
    for (let i = 1; i < path.length; i += 1) assert.ok(Math.abs(path[i] - path[i - 1]) <= 2)
  }
})

test('getting up starts from whatever pose is on screen and ends standing', () => {
  for (const [action, clip] of [
    ['sit', sit],
    ['sleep', sleep],
  ] as const) {
    const { steps } = resolvePetRestSteps(action, clip)
    for (const { frame } of steps) {
      const rise = resolvePetRiseSteps(action, clip, frame)
      if (frame === 0) {
        assert.deepEqual(rise, [])
        continue
      }
      const path = cells(clip, rise)
      const held = frame >= PET_REST_CLIPS[action].hold[0][0]
      assert.equal(path[0], held ? path[0] : clip.cells[frame] - 1)
      assert.equal(path.at(-1), 0)
      for (let i = 1; i < path.length; i += 1) assert.ok(path[i] <= path[i - 1])
    }
  }
})

test('the player sits, keeps sitting, lies down from there and gets up once', () => {
  const player = new PetFramePlayer()
  player.select('sit', sit, 'rest')
  assert.equal(player.frame, 0)
  for (let ms = 0; ms < 60_000; ms += 500) assert.equal(player.tick(500).ended, false)
  assert.ok(player.frame >= PET_REST_CLIPS.sit.seatedFrame)

  player.select('sleep', sleep, 'rest', PET_REST_CLIPS.sleep.seatedFrame)
  assert.equal(sleep.cells[player.frame], 11)
  for (let ms = 0; ms < 60_000; ms += 500) assert.equal(player.tick(500).ended, false)
  assert.ok(sleep.cells[player.frame] >= 33)

  player.select('sleep', sleep, 'rise', player.frame)
  assert.equal(player.tick(0).ended, false)
  let elapsed = 0
  while (!player.tick(20).ended) elapsed += 20
  assert.ok(elapsed > 1000 && elapsed < 2200, `${elapsed}`)
  assert.equal(sleep.cells[player.frame], 0)

  // 还没坐下去就被叫起来：已经站着，马上结束
  player.select('sit', sit, 'rise', 0)
  assert.equal(player.tick(0).ended, true)
})

test('left alone, Jean sits down, falls asleep and gets up when someone returns', () => {
  const { pet, advance } = petOnPage('home', '/zh')
  assert.equal(pet.state.animation.action, 'idle')
  // 随机动作照常，时间一到就坐下
  for (let i = 0; i < 6 && pet.state.animation.playback !== 'rest'; i += 1) {
    advance(10_000)
    if (pet.state.animation.playback !== 'rest') {
      pet.completeAnimation(pet.state.animation.generation)
    }
  }
  assert.equal(pet.state.animation.action, 'sit')
  assert.equal(pet.state.animation.playback, 'rest')
  assert.equal(pet.state.upcomingAction, 'sleep')

  advance(PET_REST_SLEEP_MS - PET_REST_SIT_MS)
  assert.equal(pet.state.animation.action, 'sleep')
  assert.equal(pet.state.animation.playback, 'rest')
  advance(600_000)
  assert.equal(pet.state.animation.playback, 'rest')

  pet.noteActivity()
  assert.equal(pet.state.animation.action, 'sleep')
  assert.equal(pet.state.animation.playback, 'rise')
  const { generation } = pet.state.animation
  pet.noteActivity()
  assert.equal(pet.state.animation.generation, generation)
  pet.completeAnimation(generation)
  assert.equal(pet.state.animation.action, 'idle')
})

function restingPet(name = 'home', path = '/zh') {
  const jean = petOnPage(name, path)
  jean.pet.openMenu()
  jean.advance(PET_REST_SIT_MS)
  jean.pet.closeMenu()
  assert.equal(jean.pet.state.animation.playback, 'rest')
  return jean
}

test('activity keeps Jean up', () => {
  const { pet, advance } = petOnPage('home', '/zh')
  for (let i = 0; i < 20; i += 1) {
    advance(10_000)
    pet.noteActivity()
    assert.notEqual(pet.state.animation.playback, 'rest')
    pet.completeAnimation(pet.state.animation.generation)
  }
})

test('a tap while resting gets up first and then reacts, dragging does not wait', () => {
  const { pet, advance } = restingPet()
  pet.noteActivity()
  pet.playDirectReaction('single')
  assert.equal(pet.state.animation.playback, 'rise')
  pet.completeAnimation(pet.state.animation.generation)
  assert.equal(pet.state.animation.action, 'happy')
  assert.equal(pet.state.animation.priority, 4)
  pet.completeAnimation(pet.state.animation.generation)
  assert.equal(pet.state.animation.action, 'idle')

  pet.openMenu()
  advance(PET_REST_SIT_MS)
  pet.closeMenu()
  assert.equal(pet.state.animation.playback, 'rest')
  pet.beginDrag({ x: 10, y: 10 })
  assert.equal(pet.state.animation.action, 'drag')
})

test('changing pages while resting gets up and then plays the section reaction', () => {
  const { pet } = restingPet()
  pet.setRoute({ name: 'miletTimeLine', lang: 'zh', fullPath: '/zh/milet/timeline' })
  assert.equal(pet.state.animation.playback, 'rise')
  pet.completeAnimation(pet.state.animation.generation)
  assert.equal(pet.state.animation.action, 'curious')
})

test('an overlay hides Jean at once instead of waiting to get up', () => {
  const { pet } = restingPet()
  const release = pet.suspend('dialog')
  assert.equal(pet.state.animation.action, 'idle')
  release()
  // 刚关掉弹窗说明有人在
  assert.equal(pet.state.animation.playback, 'loop')
})

test('without the sheets Jean gives up resting until the next activity', () => {
  const { pet, advance } = petOnPage('home', '/zh')
  pet.setAssetStatus('sit', { sheet: 'none' })
  pet.openMenu()
  advance(PET_REST_SIT_MS)
  pet.closeMenu()
  assert.equal(pet.state.animation.action, 'sit')
  advance(PET_ASSET_WAIT_MS)
  assert.equal(pet.state.animation.action, 'idle')
  advance(9_000)
  assert.equal(pet.state.animation.action, 'idle')

  // 睡觉的图集没下载好：继续坐着
  const other = petOnPage('home', '/zh')
  other.pet.setAssetStatus('sleep', { sheet: 'loading' })
  other.pet.openMenu()
  other.advance(PET_REST_SIT_MS)
  other.pet.closeMenu()
  other.advance(PET_REST_SLEEP_MS)
  assert.equal(other.pet.state.animation.action, 'sit')
})

test('a mouse left beside Jean does not keep the gaze forever', () => {
  const { pet, advance } = petOnPage('home', '/zh')
  pet.beginAttention('left')
  pet.completeAnimation(pet.state.animation.generation)
  assert.equal(pet.state.attention.phase, 'holding')
  advance(PET_REST_SIT_MS - 1)
  assert.equal(pet.state.attention.phase, 'holding')
  advance(1)
  assert.equal(pet.state.attention.phase, 'leaving')
  pet.completeAnimation(pet.state.animation.generation)
  assert.equal(pet.state.animation.action, 'sit')
  assert.equal(pet.state.animation.playback, 'rest')
})
