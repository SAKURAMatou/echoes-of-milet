import assert from 'node:assert/strict'
import test from 'node:test'

import { createRoadMotion } from '@/composables/timeline/roadMotion'

const HEIGHT = 900

/** 一直走到停下，返回走了多少像素和用了多少毫秒 */
function settle(motion: ReturnType<typeof createRoadMotion>, frame = 16) {
  const from = motion.travel
  let ms = 0
  while (motion.moving && ms < 5000) {
    motion.step(frame)
    ms += frame
  }
  return { distance: motion.travel - from, ms }
}

test('往下滚和往上滚都向前走，距离相同', () => {
  const motion = createRoadMotion(1000)
  motion.scroll(1300, HEIGHT)
  const down = settle(motion)
  motion.scroll(1000, HEIGHT)
  const up = settle(motion)
  assert.ok(Math.abs(down.distance - 300 * 0.55) < 1e-6)
  assert.ok(Math.abs(up.distance - down.distance) < 1e-6)
})

test('每一帧都不后退，停手后一秒内停下', () => {
  const motion = createRoadMotion()
  let top = 0
  let last = 0
  for (let index = 0; index < 60; index += 1) {
    top += index % 7 < 4 ? 40 : -25
    motion.scroll(top, HEIGHT)
    motion.step(16)
    assert.ok(motion.travel > last)
    last = motion.travel
  }
  const { ms } = settle(motion)
  assert.ok(ms > 200 && ms < 1000, `${ms}`)
  assert.equal(motion.moving, false)
})

test('帧率不同的设备走得一样远，也差不多同时停下', () => {
  const run = (frame: number) => {
    const motion = createRoadMotion()
    motion.scroll(600, HEIGHT)
    return settle(motion, frame)
  }
  const [fast, slow] = [run(8), run(33)]
  assert.ok(Math.abs(fast.distance - slow.distance) < 1e-6)
  assert.ok(Math.abs(fast.ms - slow.ms) <= 33)
})

test('一下子跳很远时，路面只走一小段', () => {
  const motion = createRoadMotion(20000)
  motion.scroll(0, HEIGHT)
  assert.ok(settle(motion).distance <= HEIGHT * 0.6 + 1e-6)
})

test('没有滚动就不动', () => {
  const motion = createRoadMotion(500)
  motion.scroll(500, HEIGHT)
  assert.equal(motion.moving, false)
  motion.step(16)
  assert.equal(motion.travel, 0)
})
