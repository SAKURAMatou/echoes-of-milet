import assert from 'node:assert/strict'
import test from 'node:test'

import { layerPoint } from '@/composables/wallpaper/layerImage'
import { coverSize, cropRegion, replaceSubject, stickerBox } from '@/composables/wallpaper/stickers'
import type { WallpaperPhoto, WallpaperSticker } from '@/composables/wallpaper/types'

const [WIDTH, HEIGHT] = [1920, 1080]

function sticker(width: number, height: number, options = {}) {
  return {
    source: { width, height },
    x: 0.4,
    y: 0.6,
    size: 80,
    rotation: 0,
    flip: false,
    region: { x: 0.2, y: 0.1, width: 0.5, height: 0.8 },
    ...options,
  } as unknown as WallpaperSticker
}

test('铺满画面：无论横竖照片，两个方向都不露底', () => {
  for (const [width, height] of [
    [800, 1200],
    [3000, 1000],
    [1000, 1000],
  ]) {
    const item = sticker(width, height)
    item.size = coverSize(item, WIDTH, HEIGHT)
    const box = stickerBox(item, WIDTH, HEIGHT)
    assert.ok(box.width >= WIDTH - 0.01 && box.height >= HEIGHT - 0.01)
    assert.ok(Math.abs(box.width - WIDTH) < 0.01 || Math.abs(box.height - HEIGHT) < 0.01)
  }
})

test('裁切区域保持目标宽高比，不超出照片，并且包含人物的头肩', () => {
  const photo = {
    source: { width: 3000, height: 2000 },
    subject: { x: 0.7, y: 0.1, width: 0.25, height: 0.9 },
  } as unknown as WallpaperPhoto
  for (const [aspect, limit] of [
    [0.4, 1],
    [1, 1],
    [1.5, 1],
    [3, 1],
    [0.4, 0.5],
    [3, 0.35],
  ]) {
    const region = cropRegion(photo, aspect, limit)
    assert.ok(region.height <= limit + 1e-9)
    const actual = (region.width * 3000) / (region.height * 2000)
    assert.ok(Math.abs(actual - aspect) < 1e-6)
    assert.ok(region.x >= 0 && region.x + region.width <= 1 + 1e-9)
    assert.ok(region.y >= 0 && region.y + region.height <= 1 + 1e-9)
    assert.ok(region.x <= 0.825 && region.x + region.width >= 0.825)
  }
})

test('修补抠图后，旋转和翻转过的人物仍在原来的位置', () => {
  for (const rotation of [0, 35, -120]) {
    for (const flip of [false, true]) {
      const item = sticker(1500, 1600, { rotation, flip })
      // 照片里同一个点，修补前后应落在画面上的同一处
      const locate = (target: WallpaperSticker) => {
        const { region } = target
        const u = (0.45 - region!.x) / region!.width
        const v = (0.35 - region!.y) / region!.height
        const box = stickerBox(target, WIDTH, HEIGHT)
        const x = (u - 0.5) * box.width * (flip ? -1 : 1)
        const y = (v - 0.5) * box.height
        const angle = (rotation * Math.PI) / 180
        return [
          box.x + x * Math.cos(angle) - y * Math.sin(angle),
          box.y + x * Math.sin(angle) + y * Math.cos(angle),
        ]
      }
      const before = locate(item)
      const next = sticker(1050, 1200, { region: { x: 0.3, y: 0.2, width: 0.35, height: 0.6 } })
      replaceSubject(item, next, WIDTH, HEIGHT)
      const after = locate(item)
      assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) < 0.5)
    }
  }
})

test('点选换算：旋转翻转后，图层中心和角落对应正确', () => {
  const item = sticker(1000, 500, { rotation: 90, flip: true })
  const box = stickerBox(item, WIDTH, HEIGHT)
  const center = layerPoint(item, { x: box.x, y: box.y }, WIDTH, HEIGHT)
  assert.ok(Math.abs(center.u - 0.5) < 1e-9 && Math.abs(center.v - 0.5) < 1e-9)
  const edge = layerPoint(item, { x: box.x, y: box.y + box.width / 2 }, WIDTH, HEIGHT)
  assert.ok(Math.abs(edge.u) < 1e-9 && Math.abs(edge.v - 0.5) < 1e-9)
})
