import assert from 'node:assert/strict'
import test from 'node:test'

import {
  mergeShortSteps,
  motionPoses,
  pingPong,
  roundDelays,
  sampleTimes,
  stepAt,
  STICKER_MOTIONS,
  thinSteps,
} from '@/composables/sticker/timeline'
import type { StickerPose } from '@/composables/sticker/types'

const total = (steps: { delay: number }[]) => steps.reduce((sum, { delay }) => sum + delay, 0)

test('GIF 时间取整到 10 毫秒，总时长误差不累积', () => {
  const delays = Array.from({ length: 30 }, () => 1000 / 15)
  const rounded = roundDelays(delays)
  assert.ok(rounded.every((delay) => delay % 10 === 0 && delay >= 20))
  assert.ok(Math.abs(rounded.reduce((sum, delay) => sum + delay, 0) - 2000) <= 10)
})

test('合并短帧后帧数减少，总时长不变，长停顿保留', () => {
  const steps = [36, 36, 36, 36, 900, 36, 36, 42].map((delay, index) => ({ index, delay }))
  const merged = mergeShortSteps(steps, 70)
  assert.equal(total(merged), total(steps))
  assert.ok(merged.length < steps.length)
  assert.ok(merged.every(({ delay }) => delay >= 35))
  assert.ok(merged.some(({ index, delay }) => index === 4 && delay >= 900))
  assert.equal(steps[0].delay, 36)
})

test('抽帧保留第一帧，时间并进前一帧', () => {
  const steps = Array.from({ length: 30 }, (_, index) => ({ index, delay: 100 }))
  for (const keep of [0.67, 0.5, 0.34]) {
    const thinned = thinSteps(steps, keep)
    assert.equal(thinned.length, Math.round(30 * keep))
    assert.equal(thinned[0].index, 0)
    assert.equal(total(thinned), 3000)
  }
  assert.equal(thinSteps(steps, 1), steps)
  assert.equal(thinSteps([steps[0]], 0.34).length, 1)
})

test('来回播放不重复两端的帧', () => {
  assert.deepEqual(pingPong([1, 2, 3, 4]), [1, 2, 3, 4, 3, 2])
  assert.deepEqual(pingPong([1, 2]), [1, 2])
  assert.deepEqual(pingPong([1]), [1])
})

test('取帧时间落在选中的范围内，不超出视频末尾', () => {
  const times = sampleTimes(2, 1.5, 10, 10)
  assert.equal(times.length, 15)
  assert.ok(times[0] >= 2 && times[14] < 3.5)
  assert.ok(sampleTimes(9, 3, 10, 10).every((time) => time <= 9.95))
  assert.equal(sampleTimes(0, 0.01, 10, 0.3).length, 1)
})

test('按时刻找到对应的帧，并且循环', () => {
  const delays = [100, 300, 100]
  assert.equal(stepAt(delays, 0), 0)
  assert.equal(stepAt(delays, 100), 1)
  assert.equal(stepAt(delays, 399), 1)
  assert.equal(stepAt(delays, 450), 2)
  assert.equal(stepAt(delays, 500), 0)
  assert.equal(stepAt([], 100), 0)
})

/** 动效之后，方格里的一点落在哪里；和 renderSticker 的变换一致 */
function moved(pose: StickerPose, x: number, y: number) {
  const [dx, dy] = [(x - 0.5) * pose.scaleX, (y - pose.pivot) * pose.scaleY]
  const [cos, sin] = [Math.cos(pose.rotate), Math.sin(pose.rotate)]
  return {
    x: 0.5 + pose.x + dx * cos - dy * sin,
    y: pose.pivot + pose.y + dx * sin + dy * cos,
  }
}

test('动起来时人物的头不会顶出画面；静止只有一帧', () => {
  assert.equal(motionPoses('none').length, 1)
  for (const motion of STICKER_MOTIONS) {
    for (const { pose, delay } of motionPoses(motion)) {
      assert.ok(delay >= 20)
      // 自动取景后头顶在 5% 的高度，头的左右大约在 30% 到 70%
      for (const x of [0.3, 0.7]) {
        const head = moved(pose, x, 0.05)
        assert.ok(head.y >= -0.001, `${motion} 头顶到 ${head.y}`)
        assert.ok(head.x >= 0 && head.x <= 1, `${motion} 头偏到 ${head.x}`)
      }
    }
  }
})

test('铺满的照片抖动、缩放时不露出边缘', () => {
  for (const motion of ['none', 'shake', 'pulse'] as const) {
    for (const { pose } of motionPoses(motion, true)) {
      const [a, b, c, d] = [
        moved(pose, 0, 0),
        moved(pose, 1, 0),
        moved(pose, 0, 1),
        moved(pose, 1, 1),
      ]
      assert.ok(Math.max(a.x, c.x) <= 1e-9 && Math.min(b.x, d.x) >= 1 - 1e-9, motion)
      assert.ok(Math.max(a.y, b.y) <= 1e-9 && Math.min(c.y, d.y) >= 1 - 1e-9, motion)
    }
  }
})

test('冲到眼前之后停住，不重复存同样的帧', () => {
  const pop = motionPoses('pop', true)
  assert.equal(pop[pop.length - 1].pose.scaleX, 1)
  assert.ok(pop[pop.length - 1].delay > 300)
})
