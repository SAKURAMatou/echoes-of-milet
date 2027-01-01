import assert from 'node:assert/strict'
import test from 'node:test'

import {
  motionLength,
  TEXT_MOTIONS,
  textPose,
  typedLetters,
  waveOffset,
  weaveSteps,
} from '@/composables/sticker/textMotion'

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

test('画面不动时，按动效的长度重复同一帧', () => {
  const need = motionLength('wave', 5)
  const steps = weaveSteps([1000], need)
  assert.ok(steps.length >= 10 && steps.length <= 50)
  assert.ok(steps.every(({ index }) => index === 0))
  assert.ok(Math.abs(sum(steps.map(({ delay }) => delay)) - need) < 1e-6)
})

test('画面会动时节奏不变，太短就多播几遍', () => {
  const delays = [100, 100, 120]
  const steps = weaveSteps(delays, 960)
  const rounds = steps.length / delays.length
  assert.ok(Number.isInteger(rounds) && rounds >= 2)
  assert.deepEqual(
    steps.slice(0, 3).map(({ index, delay }) => [index, delay]),
    delays.map((delay, index) => [index, delay]),
  )
})

test('一帧停留太久时拆开，帧数和时长都有上限', () => {
  const steps = weaveSteps([500, 500], 960)
  assert.ok(steps.length > 2)
  assert.ok(Math.abs(sum(steps.map(({ delay }) => delay)) - 1000) < 1e-6)
  const long = weaveSteps([1000], motionLength('type', 60))
  assert.ok(long.length <= 50)
  assert.ok(sum(long.map(({ delay }) => delay)) <= 4000 + 1e-6)
})

test('没有动效时不改动画面', () => {
  assert.equal(motionLength('none', 10), 0)
  assert.deepEqual(weaveSteps([100, 100], 0), [])
  assert.deepEqual(weaveSteps([], 500), [])
})

test('逐字出现：第一帧是完整的话，接着从头打出来，结尾不缺字', () => {
  const total = motionLength('type', 8)
  const shown = weaveSteps([1000], total).map(({ clock }) => typedLetters(8, clock))
  assert.equal(shown[0], 8)
  const start = shown.findIndex((count) => count < 8)
  assert.ok(start > 0 && shown[start] <= 1)
  for (let index = start + 1; index < shown.length; index += 1) {
    assert.ok(shown[index] >= shown[index - 1])
  }
  assert.ok(shown[shown.length - 1] >= 7)
  assert.equal(typedLetters(8), 8)
})

test('静态图里的文字不偏移、不消失', () => {
  for (const motion of TEXT_MOTIONS) {
    assert.deepEqual(textPose(motion), { x: 0, y: 0, rotate: 0, scale: 1, visible: true })
  }
  assert.equal(waveOffset(3), 0)
})

test('动效首尾接得上，第一帧看得见字', () => {
  for (const motion of TEXT_MOTIONS) {
    const start = textPose(motion, { time: 0, total: 2000 })
    assert.ok(start.visible)
    if (motion !== 'shake') {
      const end = textPose(motion, { time: 1999.9, total: 2000 })
      assert.ok(Math.abs(start.y - end.y) < 0.01 && Math.abs(start.scale - end.scale) < 0.01)
    }
  }
  const [start, end] = [0, 1999.9].map((time) => waveOffset(2, { time, total: 2000 }))
  assert.ok(Math.abs(start - end) < 0.01)
})
