import assert from 'node:assert/strict'
import test from 'node:test'

import {
  DEFAULT_BAND,
  layoutLines,
  linesWidth,
  MIN_BAND,
  moveEdge,
} from '@/composables/sticker/lineStrips'

test('三条线不会越过彼此，也不会出画面', () => {
  const band = { top: 0.1, line: 0.7, bottom: 0.9 }
  assert.equal(moveEdge(band, 'top', 0.95).top, 0.7)
  assert.equal(moveEdge(band, 'top', -1).top, 0)
  assert.equal(moveEdge(band, 'line', 0).line, 0.1)
  assert.ok(Math.abs(moveEdge(band, 'line', 1).line - (0.9 - MIN_BAND)) < 1e-9)
  assert.ok(Math.abs(moveEdge(band, 'bottom', 0).bottom - (0.7 + MIN_BAND)) < 1e-9)
  assert.equal(moveEdge(band, 'bottom', 2).bottom, 1)
})

test('第一张留完整画面，后面只留台词，一张接一张没有缝', () => {
  const shots = [
    { width: 1920, height: 1080 },
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]
  const { slices, height } = layoutLines(shots, DEFAULT_BAND, 960)
  assert.deepEqual(
    slices.map((slice) => slice.height),
    [540, 108, 108],
  )
  assert.equal(slices[0].bandY, 432)
  let y = 0
  for (const slice of slices) {
    assert.equal(slice.y, y)
    assert.ok(Math.abs(slice.bandY + slice.bandHeight - (slice.y + slice.height)) < 1e-9)
    y += slice.height
  }
  assert.equal(height, y)
  for (const [index, slice] of slices.entries()) {
    assert.ok(slice.from + slice.length <= shots[index].height + 1e-9)
  }
})

test('宽度有上下限，太长时整体缩小到手机也打得开', () => {
  const small = [{ width: 300, height: 200 }]
  assert.equal(linesWidth(small, DEFAULT_BAND), 480)
  assert.equal(linesWidth([{ width: 4000, height: 2000 }], DEFAULT_BAND), 1080)
  const tall = Array.from({ length: 12 }, () => ({ width: 1080, height: 2400 }))
  const band = { top: 0, line: 0.02, bottom: 1 }
  const width = linesWidth(tall, band)
  const { height } = layoutLines(tall, band, width)
  assert.ok(height <= 8010 && width * height <= 16_100_000)
})
