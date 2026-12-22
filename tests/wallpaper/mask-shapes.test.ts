import assert from 'node:assert/strict'
import test from 'node:test'

import { cleanMatte, eraseRegion, matteBounds } from '@/composables/wallpaper/maskShapes'
import { featherFor } from '@/composables/wallpaper/types'

const SIZE = 200

function paint(rects: [x: number, y: number, width: number, height: number, value: number][]) {
  const mask = new Float32Array(SIZE * SIZE)
  for (const [left, top, width, height, value] of rects) {
    for (let y = top; y < top + height; y += 1) {
      for (let x = left; x < left + width; x += 1) mask[y * SIZE + x] = value
    }
  }
  return mask
}
const at = (mask: ArrayLike<number>, x: number, y: number) => mask[y * SIZE + x]

test('精细抠图整理：保留贴着身体的发丝，去掉远处的半透明残影', () => {
  const mask = paint([
    [60, 60, 60, 120, 1],
    [120, 80, 3, 40, 0.4],
    [123, 100, 60, 40, 0.35],
    [10, 10, 6, 6, 1],
  ])
  cleanMatte(mask, SIZE, SIZE)
  assert.ok(at(mask, 80, 100) > 0.99, '身体保持不透明')
  assert.ok(at(mask, 121, 90) > 0.3, '发丝仍是半透明')
  assert.equal(at(mask, 160, 120), 0, '残影被去掉')
  assert.equal(at(mask, 12, 12), 0, '零散的小块被去掉')
})

test('精细抠图整理：细长的麦克风杆不会断', () => {
  const mask = paint([
    [60, 60, 60, 120, 1],
    [120, 100, 70, 2, 0.95],
  ])
  cleanMatte(mask, SIZE, SIZE)
  for (let x = 120; x < 190; x += 1) assert.ok(at(mask, x, 100) > 0.9, `x=${x}`)
  assert.deepEqual(matteBounds(mask, SIZE, SIZE), { x: 0.3, y: 0.3, width: 0.65, height: 0.6 })
})

test('没有人物时范围为空', () => {
  assert.equal(matteBounds(paint([[5, 5, 4, 4, 1]]), SIZE, SIZE), null)
})

function toImage(mask: Float32Array) {
  const data = new Uint8ClampedArray(mask.length * 4).fill(255)
  mask.forEach((value, i) => (data[i * 4 + 3] = value * 255))
  return data
}
const alpha = (data: Uint8ClampedArray, x: number, y: number) => data[(y * SIZE + x) * 4 + 3]

test('去掉整块：只擦点中的人，连同半透明边缘，另一个人完全不变', () => {
  const data = toImage(
    paint([
      [20, 40, 60, 140, 1],
      [80, 90, 40, 20, 0.3],
      [120, 40, 60, 140, 1],
      [180, 60, 4, 60, 0.3],
    ]),
  )
  assert.equal(eraseRegion(data, SIZE, 150, 100), true)
  assert.equal(alpha(data, 150, 100), 0)
  assert.equal(alpha(data, 182, 80), 0)
  for (let y = 40; y < 180; y += 1) assert.equal(alpha(data, 79, y), 255)
})

test('去掉整块：点在空白处或画面外时不做任何改动', () => {
  const data = toImage(paint([[20, 40, 60, 140, 1]]))
  const before = data.slice()
  assert.equal(eraseRegion(data, SIZE, 150, 100), false)
  assert.equal(eraseRegion(data, SIZE, -5, 10), false)
  assert.equal(eraseRegion(data, SIZE, 10, 900), false)
  assert.deepEqual(data, before)
})

test('边缘柔和：切换抠图方式时跟着换默认值，手动调过的不动', () => {
  assert.equal(featherFor(40, true), 90)
  assert.equal(featherFor(90, false), 40)
  assert.equal(featherFor(15, true), 15)
})
