import assert from 'node:assert/strict'
import test from 'node:test'

import {
  actionAt,
  cropPixels,
  growBox,
  moveBox,
  resizeBox,
  spanBox,
  squareBox,
} from '@/composables/sticker/cropBox'

const MIN = { width: 0.05, height: 0.05 }
const REACH = { width: 0.02, height: 0.02 }
const BOX = { x: 0.2, y: 0.3, width: 0.4, height: 0.2 }

function assertBox(actual: typeof BOX, expected: typeof BOX) {
  for (const key of ['x', 'y', 'width', 'height'] as const)
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, `${key}: ${actual[key]}`)
}

test('向任何方向拖都能画框，拖出画面时停在边上', () => {
  assertBox(spanBox({ x: 0.6, y: 0.5 }, { x: 0.2, y: 0.3 }), BOX)
  assertBox(spanBox({ x: -0.3, y: 0.5 }, { x: 0.5, y: 1.8 }), {
    x: 0,
    y: 0.5,
    width: 0.5,
    height: 0.5,
  })
})

test('移动时大小不变，不会跑出画面', () => {
  assertBox(moveBox(BOX, 0.1, -0.1), { ...BOX, x: 0.3, y: 0.2 })
  assertBox(moveBox(BOX, 5, -5), { ...BOX, x: 0.6, y: 0 })
})

test('拖边只改一个方向，拖角改两个方向，对面不动', () => {
  assertBox(resizeBox(BOX, 'e', 0.1, 0.4, MIN), { ...BOX, width: 0.5 })
  assertBox(resizeBox(BOX, 'nw', -0.1, 0.05, MIN), { x: 0.1, y: 0.35, width: 0.5, height: 0.15 })
})

test('缩到最小就停住，不会翻到另一边', () => {
  assertBox(resizeBox(BOX, 'w', 9, 0, MIN), { ...BOX, x: 0.55, width: 0.05 })
  assertBox(resizeBox(BOX, 'se', -9, -9, MIN), { ...BOX, width: 0.05, height: 0.05 })
  assertBox(resizeBox(BOX, 'se', 9, 9, MIN), { ...BOX, width: 0.8, height: 0.7 })
})

test('正方形按像素算是方的，留在画面里，并包住原来的内容', () => {
  const aspect = 16 / 9
  const square = squareBox(BOX, aspect)
  assert.ok(Math.abs(square.width * aspect - square.height) < 1e-9)
  assert.ok(square.x <= BOX.x + 1e-9 && square.x + square.width >= BOX.x + BOX.width - 1e-9)
  for (const box of [null, { x: 0.9, y: 0, width: 0.1, height: 1 }]) {
    for (const ratio of [aspect, 1 / aspect]) {
      const { x, y, width, height } = squareBox(box, ratio)
      assert.ok(Math.abs(width * ratio - height) < 1e-9)
      assert.ok(x >= 0 && y >= 0 && x + width <= 1 + 1e-9 && y + height <= 1 + 1e-9)
    }
  }
})

test('按下的位置决定是画框、移动还是改大小', () => {
  assert.equal(actionAt(null, { x: 0.4, y: 0.4 }, REACH), 'draw')
  assert.equal(actionAt(BOX, { x: 0.4, y: 0.4 }, REACH), 'move')
  assert.equal(actionAt(BOX, { x: 0.9, y: 0.4 }, REACH), 'draw')
  assert.equal(actionAt(BOX, { x: 0.19, y: 0.29 }, REACH), 'nw')
  assert.equal(actionAt(BOX, { x: 0.61, y: 0.4 }, REACH), 'e')
  assert.equal(actionAt(BOX, { x: 0.4, y: 0.51 }, REACH), 's')
  // 框比感应范围还小时，中间仍然可以移动
  const small = { x: 0.5, y: 0.5, width: 0.02, height: 0.02 }
  assert.equal(actionAt(small, { x: 0.51, y: 0.51 }, REACH), 'move')
})

test('外扩后仍然包住原来的框，碰到画面边缘就停', () => {
  assertBox(growBox(BOX, 2), { x: 0, y: 0.2, width: 0.8, height: 0.4 })
  assertBox(growBox({ x: 0.8, y: 0.8, width: 0.2, height: 0.2 }, 2), {
    x: 0.6,
    y: 0.6,
    width: 0.4,
    height: 0.4,
  })
  assertBox(growBox(BOX, 9), { x: 0, y: 0, width: 1, height: 1 })
})

test('换算成原画像素时取整，不超出画面', () => {
  assert.deepEqual(cropPixels(null, 1920, 1080), { x: 0, y: 0, width: 1920, height: 1080 })
  assert.deepEqual(cropPixels({ x: 0.25, y: 0.5, width: 0.5, height: 0.25 }, 1920, 1080), {
    x: 480,
    y: 540,
    width: 960,
    height: 270,
  })
  const edge = cropPixels({ x: 0.9999, y: 0.9999, width: 0.5, height: 0.5 }, 101, 57)
  assert.ok(edge.x + edge.width <= 101 && edge.y + edge.height <= 57 && edge.width >= 1)
})
