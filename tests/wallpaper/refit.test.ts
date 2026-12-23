import assert from 'node:assert/strict'
import test from 'node:test'

import { createRefit } from '@/composables/wallpaper/refit'
import { coverSize, stickerBox } from '@/composables/wallpaper/stickers'
import type { WallpaperSticker } from '@/composables/wallpaper/types'

const SIZES = [
  { width: 1440, height: 900 },
  { width: 3840, height: 2160 },
  { width: 1290, height: 2796 },
  { width: 2880, height: 1800 },
]

function layer(kind: string, options = {}) {
  const source = { width: 1200, height: 800 }
  return { id: kind, kind, source, x: 0.5, y: 0.5, size: 60, ...options } as WallpaperSticker
}

test('换尺寸：铺满的照片在任意比例之间来回切换都不露底，也不会越变越大', () => {
  for (const start of SIZES) {
    const item = layer('photo')
    item.size = coverSize(item, start.width, start.height)
    const original = item.size
    const refit = createRefit()
    let current = start
    for (const next of [...SIZES, ...SIZES.toReversed(), start]) {
      refit([item], current, next)
      current = next
      const box = stickerBox(item, next.width, next.height)
      assert.ok(box.width >= next.width - 0.01 && box.height >= next.height - 0.01)
    }
    assert.ok(Math.abs(item.size - original) < 1e-6)
  }
})

test('换尺寸：没碰到边缘的照片、人物和文字大小不变', () => {
  const items = [
    layer('photo', { size: 40 }),
    layer('subject', { size: 200 }),
    layer('text', { size: 200 }),
  ]
  createRefit()(items, SIZES[0], SIZES[1])
  assert.deepEqual(
    items.map(({ size }) => size),
    [40, 200, 200],
  )
})

test('换尺寸：中途手动调过大小，就以新的大小为准', () => {
  const item = layer('photo')
  item.size = coverSize(item, 1440, 900)
  const refit = createRefit()
  refit([item], SIZES[0], SIZES[1])
  item.size *= 1.5
  const manual = item.size
  refit([item], SIZES[1], SIZES[0])
  refit([item], SIZES[0], SIZES[1])
  assert.ok(Math.abs(item.size - manual) < 1e-6)
})
