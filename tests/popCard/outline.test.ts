import assert from 'node:assert/strict'
import test from 'node:test'

import { standShape } from '@/composables/popCard/outline'

const [WIDTH, HEIGHT, MARGIN] = [160, 220, 9]

function mask(...boxes: [left: number, top: number, right: number, bottom: number][]) {
  const alpha = new Uint8ClampedArray(WIDTH * HEIGHT)
  for (const [left, top, right, bottom] of boxes) {
    for (let y = top; y < bottom; y += 1) alpha.fill(255, y * WIDTH + left, y * WIDTH + right)
  }
  return alpha
}

function range(points: [number, number][]) {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  }
}
const near = (actual: number, expected: number, slack = 2.5) =>
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} / ${expected}`)

test('轮廓比人物大一圈，底部是平的', () => {
  const shape = standShape(mask([50, 40, 110, 180]), WIDTH, HEIGHT, MARGIN)!
  const box = range(shape.points)
  near(box.left, 50 - MARGIN)
  near(box.right, 110 + MARGIN)
  near(box.top, 40 - MARGIN)
  assert.equal(shape.foot, 179)
  assert.ok(shape.tab.left <= 53 && shape.tab.right >= 106)
})

test('脚很细时，插进底座的部分也够宽', () => {
  const shape = standShape(mask([40, 30, 120, 150], [76, 150, 84, 190]), WIDTH, HEIGHT, MARGIN)!
  assert.ok(shape.tab.right - shape.tab.left >= WIDTH * 0.33)
})

test('分开的两个人会连成一块', () => {
  const shape = standShape(mask([25, 40, 60, 180], [95, 60, 130, 180]), WIDTH, HEIGHT, MARGIN)!
  const box = range(shape.points)
  assert.ok(box.left < 25 && box.right > 130)
})

test('没有人物时不生成', () => {
  assert.equal(standShape(mask(), WIDTH, HEIGHT, MARGIN), null)
})
