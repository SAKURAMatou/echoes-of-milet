import assert from 'node:assert/strict'
import test from 'node:test'

import {
  fitClip,
  formatTime,
  moveClip,
  parseTime,
  stepFrames,
  stripActionAt,
  stripFrom,
  trimEnd,
  trimStart,
} from '@/composables/sticker/clipRange'

const LIMITS = { duration: 3600, min: 0.5, max: 3 }
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} / ${expected}`)

test('整段移动不改变长度，不会超出视频', () => {
  assert.deepEqual(moveClip({ start: 10, length: 2 }, 5, LIMITS), { start: 15, length: 2 })
  assert.deepEqual(moveClip({ start: 10, length: 2 }, -50, LIMITS), { start: 0, length: 2 })
  assert.deepEqual(moveClip({ start: 10, length: 2 }, 9999, LIMITS), { start: 3598, length: 2 })
})

test('视频比最短长度还短时，选中整段', () => {
  assert.deepEqual(fitClip({ start: 1, length: 2 }, { duration: 0.3, min: 0.5, max: 3 }), {
    start: 0,
    length: 0.3,
  })
})

test('拖开头时结尾不动，拖结尾时开头不动，长度在 0.5 到 3 秒之间', () => {
  const clip = { start: 10, length: 2 }
  for (const [delta, start] of [
    [0.4, 10.4],
    [9, 11.5],
    [-9, 9],
  ]) {
    const next = trimStart(clip, delta, LIMITS)
    near(next.start, start)
    near(next.start + next.length, 12)
  }
  assert.deepEqual(trimStart({ start: 0.2, length: 1 }, -5, LIMITS).start, 0)
  near(trimEnd(clip, 9, LIMITS).length, 3)
  near(trimEnd(clip, -9, LIMITS).length, 0.5)
  near(trimEnd({ start: 3599, length: 0.8 }, 9, LIMITS).length, 1)
})

test('胶片条：选框还在中间时不动，靠边或跑出去时重新居中', () => {
  const clip = { start: 100, length: 2 }
  near(stripFrom(clip, 3600, 12), 95)
  near(stripFrom({ start: 103, length: 2 }, 3600, 12, 95), 95)
  near(stripFrom({ start: 104.9, length: 2 }, 3600, 12, 95), 99.9)
  near(stripFrom({ start: 2000, length: 2 }, 3600, 12, 95), 1995)
  // 视频开头和结尾已经到头，不再移动
  near(stripFrom({ start: 0, length: 2 }, 3600, 12, 0), 0)
  near(stripFrom({ start: 3598, length: 2 }, 3600, 12, 3588), 3588)
  near(stripFrom({ start: 1, length: 2 }, 5, 5, 0), 0)
})

test('逐帧移动每次正好一帧，来回不走偏', () => {
  for (const fps of [23.976, 25, 29.97, 30, 60]) {
    const frame = 1 / fps
    let time = 754.3
    const first = Math.floor(time * fps + 1e-6)
    for (let i = 1; i <= 50; i += 1) {
      time = stepFrames(time, 1, frame)
      assert.equal(Math.floor(time * fps + 1e-6), first + i)
    }
    for (let i = 0; i < 50; i += 1) time = stepFrames(time, -1, frame)
    assert.equal(Math.floor(time * fps + 1e-6), first)
  }
  near(stepFrames(0, -1, 0.04), 0)
})

test('选框很窄时，两边和中间都还能按到', () => {
  assert.equal(stripActionAt(90, 100, 160, 22), 'start')
  assert.equal(stripActionAt(170, 100, 160, 22), 'end')
  assert.equal(stripActionAt(130, 100, 160, 22), 'move')
  assert.equal(stripActionAt(60, 100, 160, 22), 'jump')
  assert.equal(stripActionAt(107, 100, 114, 22), 'move')
})

test('时间的显示和输入', () => {
  assert.equal(formatTime(0), '0:00.00')
  assert.equal(formatTime(59.999), '1:00.00')
  assert.equal(formatTime(754.567), '12:34.57')
  assert.equal(formatTime(3723.4), '1:02:03.40')
  assert.equal(formatTime(3599.6, false), '59:59')
  assert.equal(formatTime(3600, false), '1:00:00')
  assert.equal(parseTime('83.5'), 83.5)
  assert.equal(parseTime('1:23.5'), 83.5)
  assert.equal(parseTime(' 1：02：03 '), 3723)
  for (const bad of ['', 'abc', '1:2:3:4', '-5', '1::2']) assert.equal(parseTime(bad), null)
  near(parseTime(formatTime(754.56))!, 754.56)
})
