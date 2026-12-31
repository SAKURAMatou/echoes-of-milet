import assert from 'node:assert/strict'
import test from 'node:test'

import { createPaceGuard, createRoadMotion } from '@/composables/timeline/roadMotion'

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

test('路面歇着时页面滚了多远都不攒，恢复后从原地接着走', () => {
  const motion = createRoadMotion()
  motion.scroll(300, HEIGHT)
  motion.rest(9000)
  assert.equal(motion.moving, false)
  motion.scroll(9100, HEIGHT)
  assert.ok(Math.abs(settle(motion).distance - 100 * 0.55) < 1e-6)
})

/** 连着走 count 帧，返回走完的时刻 */
function frames(guard: ReturnType<typeof createPaceGuard>, from: number, gap: number, count = 30) {
  let now = from
  for (let index = 0; index < count && guard.ready(now); index += 1) {
    now += gap
    guard.frame(gap, now)
  }
  return now
}

test('一时卡顿只歇几秒，之后能恢复', () => {
  const guard = createPaceGuard()
  // 隔得再久的几次卡顿，中间顺畅过，就不会累计成一直停住
  let now = 0
  for (let round = 0; round < 6; round += 1) {
    now = frames(guard, now, 80)
    assert.equal(guard.ready(now), false)
    now += 2100
    assert.equal(guard.ready(now), true)
    now = frames(guard, now, 16, 120)
    assert.equal(guard.ready(now), true)
  }
})

test('接连几次都跟不上才一直停住，30 帧的省电模式不算慢', () => {
  const slow = createPaceGuard()
  let now = 0
  for (let round = 0; round < 3; round += 1) now = frames(slow, now, 80) + 10000
  assert.equal(slow.ready(now + 1e9), false)

  const saving = createPaceGuard()
  assert.equal(saving.ready(frames(saving, 0, 34, 2000)), true)
})
