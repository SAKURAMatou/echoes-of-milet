import assert from 'node:assert/strict'
import test from 'node:test'

import { snapPosition } from '@/composables/wallpaper/snap'
import type { WallpaperSticker } from '@/composables/wallpaper/types'

const AREA = { width: 2000, height: 1000 }
/** 画面上占 400×200 */
const sticker = (options = {}) =>
  ({
    source: { width: 800, height: 400 },
    x: 0.3,
    y: 0.3,
    size: 40,
    rotation: 0,
    ...options,
  }) as unknown as WallpaperSticker

test('靠近画面中线时对齐，并给出参考线', () => {
  const result = snapPosition(sticker(), { x: 0.504, y: 0.3 }, [], AREA, 12)
  assert.equal(result.x, 0.5)
  assert.equal(result.y, 0.3)
  assert.deepEqual(result.guides, [{ axis: 'x', at: 0.5 }])
})

test('图层边缘贴齐画面边缘', () => {
  const result = snapPosition(sticker(), { x: 0.103, y: 0.895 }, [], AREA, 12)
  assert.equal(result.x, 0.1)
  assert.equal(result.y, 0.9)
  assert.deepEqual(result.guides, [
    { axis: 'x', at: 0 },
    { axis: 'y', at: 1 },
  ])
})

test('转过角度的图层只对齐中心，不贴边', () => {
  const tilted = sticker({ rotation: 20 })
  assert.deepEqual(snapPosition(tilted, { x: 0.1, y: 0.1 }, [], AREA, 12).guides, [])
  assert.equal(snapPosition(tilted, { x: 0.5, y: 0.505 }, [], AREA, 12).y, 0.5)
})

test('和其他图层的中心对齐；超出吸附距离时保持原位', () => {
  const other = sticker({ x: 0.7, y: 0.62 })
  const near = snapPosition(sticker(), { x: 0.703, y: 0.2 }, [other], AREA, 12)
  assert.equal(near.x, 0.7)
  const far = snapPosition(sticker(), { x: 0.72, y: 0.64 }, [other], AREA, 12)
  assert.deepEqual(far, { x: 0.72, y: 0.64, guides: [] })
})
