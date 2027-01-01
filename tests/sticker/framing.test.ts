import assert from 'node:assert/strict'
import test from 'node:test'

import {
  frameOf,
  MAX_ZOOM,
  movePlacement,
  shapeOf,
  shapePixels,
  unionRect,
  zoomPlacement,
} from '@/composables/sticker/framing'
import { createPlacement } from '@/composables/sticker/types'

/** 画面某个比例位置（0 到 1）落在方格的哪里 */
function locate(width: number, height: number, framing: ReturnType<typeof frameOf>) {
  return (u: number, v: number) => ({
    x: framing.x + (u - 0.5) * width * framing.scale,
    y: framing.y + (v - 0.5) * height * framing.scale,
  })
}

test('铺满：横竖画面都不露底，竖幅偏上取景', () => {
  for (const [width, height] of [
    [1080, 720],
    [720, 1280],
    [500, 500],
  ]) {
    const at = locate(width, height, frameOf(width, height, 'cover', null, createPlacement()))
    const [start, end] = [at(0, 0), at(1, 1)]
    assert.ok(start.x <= 1e-9 && start.y <= 1e-9 && end.x >= 1 - 1e-9 && end.y >= 1 - 1e-9)
  }
  const at = locate(720, 1280, frameOf(720, 1280, 'cover', null, createPlacement()))
  assert.ok(-at(0, 0).y < at(1, 1).y - 1, '上方切掉的比下方少')
})

test('抠出的人物完整放进方格；被照片下边缘截断时贴着底边', () => {
  const whole = { x: 0.3, y: 0.2, width: 0.2, height: 0.5 }
  const at = locate(1000, 800, frameOf(1000, 800, 'subject', whole, createPlacement()))
  const [start, end] = [at(0.3, 0.2), at(0.5, 0.7)]
  assert.ok(start.x >= 0 && start.y >= 0.049 && end.x <= 1 && end.y <= 0.951)
  assert.ok(Math.abs((start.x + end.x) / 2 - 0.5) < 1e-9)

  const cropped = { x: 0.6, y: 0.4, width: 0.3, height: 0.6 }
  const foot = locate(1000, 800, frameOf(1000, 800, 'subject', cropped, createPlacement()))
  assert.ok(Math.abs(foot(0.7, 1).y - 1) < 1e-9)
})

test('没有人物范围时，抠图取景退回铺满', () => {
  assert.deepEqual(
    frameOf(600, 400, 'subject', null, createPlacement()),
    frameOf(600, 400, 'cover', null, createPlacement()),
  )
})

test('以手指位置缩放时，手指下的内容不动', () => {
  const placement = { x: 0.1, y: -0.05, zoom: 1.2 }
  const point = { x: 0.3, y: 0.8 }
  const before = frameOf(900, 600, 'cover', null, placement)
  const u = (point.x - before.x) / before.scale
  const v = (point.y - before.y) / before.scale
  zoomPlacement(placement, 1.5, point)
  const after = frameOf(900, 600, 'cover', null, placement)
  assert.ok(Math.abs(after.x + u * after.scale - point.x) < 1e-9)
  assert.ok(Math.abs(after.y + v * after.scale - point.y) < 1e-9)
})

test('缩放和移动都有范围，不会把画面弄丢', () => {
  const placement = createPlacement()
  zoomPlacement(placement, 100)
  assert.equal(placement.zoom, MAX_ZOOM)
  const fresh = createPlacement()
  movePlacement(fresh, 9, -9)
  assert.deepEqual([fresh.x, fresh.y], [1, -1])
})

test('多帧人物范围取并集，忽略没找到人物的帧', () => {
  const rect = unionRect([
    null,
    { x: 0.2, y: 0.3, width: 0.2, height: 0.2 },
    { x: 0.3, y: 0.1, width: 0.4, height: 0.3 },
  ])!
  assert.ok(Math.abs(rect.x - 0.2) < 1e-9 && Math.abs(rect.y - 0.1) < 1e-9)
  assert.ok(Math.abs(rect.width - 0.5) < 1e-9 && Math.abs(rect.height - 0.4) < 1e-9)
  assert.equal(unionRect([null, null]), null)
})

test('保留原图比例：画面形状和图片一致，刚好铺满', () => {
  for (const [width, height] of [
    [1920, 1080],
    [1080, 2400],
  ]) {
    const stage = shapeOf(width, height)
    assert.equal(Math.min(stage.width, stage.height), 1)
    const frame = frameOf(width, height, 'cover', null, createPlacement(), stage)
    const at = locate(width, height, frame)
    const [start, end] = [at(0, 0), at(1, 1)]
    assert.ok(Math.abs(start.x) < 1e-9 && Math.abs(start.y) < 1e-9)
    assert.ok(Math.abs(end.x - stage.width) < 1e-9 && Math.abs(end.y - stage.height) < 1e-9)
  }
  assert.deepEqual(shapePixels(shapeOf(1920, 1080), 320), { width: 320, height: 180 })
  assert.deepEqual(shapePixels(shapeOf(1080, 2400), 320), { width: 144, height: 320 })
})

test('长方形画面里缩放，手指着的地方也不动', () => {
  const stage = shapeOf(1600, 900)
  const placement = createPlacement()
  const point = { x: 1.4, y: 0.3 }
  const spot = () => {
    const framing = frameOf(1600, 900, 'cover', null, placement, stage)
    return [(point.x - framing.x) / framing.scale, (point.y - framing.y) / framing.scale]
  }
  const before = spot()
  zoomPlacement(placement, 1.8, point, stage)
  const after = spot()
  assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) < 1e-6)
})
