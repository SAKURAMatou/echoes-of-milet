import assert from 'node:assert/strict'
import test from 'node:test'

import { cleanMask } from '@/composables/popCard/cleanMask'

const [WIDTH, HEIGHT, ZOOM] = [240, 200, 5]

/** 一条斜边，按 5×5 的方格画出来，就像小遮罩直接放大 */
function stairs() {
  const alpha = new Uint8ClampedArray(WIDTH * HEIGHT)
  for (let y = 0; y < HEIGHT; y += 1) {
    const edge = 60 + Math.floor(Math.floor(y / ZOOM) * 0.4) * ZOOM
    alpha.fill(255, y * WIDTH + edge, y * WIDTH + 220)
  }
  return alpha
}

/** 每一行边缘的位置，减去直线后的起伏 */
function ripple(alpha: Uint8ClampedArray) {
  const offsets: number[] = []
  for (let y = 40; y < HEIGHT - 40; y += 1) {
    const row = alpha.subarray(y * WIDTH, (y + 1) * WIDTH)
    offsets.push(row.findIndex((value) => value > 127) - y * 0.4)
  }
  return Math.max(...offsets) - Math.min(...offsets)
}

test('放大露出的锯齿变平滑，边缘位置不变', () => {
  const before = stairs()
  const after = cleanMask(before, WIDTH, HEIGHT, ZOOM, 0)
  assert.ok(ripple(after) < ripple(before) * 0.6, `${ripple(before)} → ${ripple(after)}`)
  const total = (alpha: Uint8ClampedArray) => alpha.reduce((sum, value) => sum + value, 0)
  assert.ok(Math.abs(total(after) / total(before) - 1) < 0.02)
})

test('去掉飘着的小碎片，大块和主体留下', () => {
  const alpha = stairs()
  const box = (x: number, y: number, size: number) => {
    for (let row = y; row < y + size; row += 1) {
      alpha.fill(255, row * WIDTH + x, row * WIDTH + x + size)
    }
  }
  box(10, 20, 6)
  // 很淡的一小片
  for (let y = 60; y < 66; y += 1) alpha.fill(90, y * WIDTH + 10, y * WIDTH + 16)
  box(10, 100, 24)
  const after = cleanMask(alpha, WIDTH, HEIGHT, 1, 100)
  assert.equal(after[23 * WIDTH + 13], 0)
  assert.equal(after[63 * WIDTH + 13], 0)
  assert.equal(after[112 * WIDTH + 22], 255)
  assert.equal(after[100 * WIDTH + 180], 255)
})

test('没有放大时，原来的半透明过渡不变', () => {
  const alpha = new Uint8ClampedArray(WIDTH * HEIGHT).fill(255)
  for (let y = 0; y < HEIGHT; y += 1) alpha.set([0, 60, 120, 200], y * WIDTH)
  assert.deepEqual(cleanMask(alpha, WIDTH, HEIGHT, 1, 100), alpha)
})
