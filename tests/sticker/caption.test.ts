import assert from 'node:assert/strict'
import test from 'node:test'

import {
  anchorAt,
  hitsCaption,
  placeCaption,
  type CaptionLayout,
} from '@/composables/sticker/caption'
import type { StickerCaption } from '@/composables/sticker/types'
import { TEXT_SIZE } from '@/composables/wallpaper/stickerText'

const SQUARE_AREA = { x: 0, y: 0, width: 1, height: 1 }

const caption = (change: Partial<StickerCaption> = {}): StickerCaption => ({
  id: 'a',
  text: '',
  font: 'sans',
  bold: true,
  color: '#000000',
  stroke: '#ffffff',
  strokeWidth: 0,
  size: 10,
  x: 0.5,
  y: 0.5,
  align: 'center',
  rotate: 0,
  vertical: false,
  plate: 'none',
  plateColor: '#ffffff',
  motion: 'none',
  imageId: null,
  fit: 0,
  ...change,
})

/** 每个字一个字宽的假排版 */
function layout(rows: number[], vertical = false): CaptionLayout {
  const lines = rows.map((count) => ({
    text: '字'.repeat(count),
    length: count * TEXT_SIZE,
    glyphs: Array.from({ length: count }, (_, index) => ({
      text: '字',
      at: (index + 0.5) * TEXT_SIZE,
    })),
  }))
  return {
    font: '',
    lines,
    longest: Math.max(...lines.map(({ length }) => length)),
    letters: rows.reduce((sum, count) => sum + count, 0),
    vertical,
  }
}

test('字号按画面短边算，太长时整段缩小', () => {
  const short = placeCaption(caption(), layout([4]), SQUARE_AREA)
  assert.ok(Math.abs(short.size - 0.1) < 1e-9)
  assert.ok(Math.abs(short.width - 0.4) < 1e-9)
  const long = placeCaption(caption(), layout([20]), SQUARE_AREA)
  assert.ok(long.width <= 0.94 + 1e-9 && long.size < 0.1)
  const wide = placeCaption(caption(), layout([4]), { ...SQUARE_AREA, width: 2 })
  assert.ok(Math.abs(wide.size - 0.1) < 1e-9 && Math.abs(wide.x - 1) < 1e-9)
})

test('自己写的字拖到边上、转了角度，都完整留在画面里', () => {
  for (const rotate of [0, 30, 90, -45]) {
    for (const [x, y] of [
      [0, 0],
      [1, 1],
      [-3, 0.5],
    ]) {
      const place = placeCaption(caption({ x, y, rotate }), layout([5]), SQUARE_AREA)
      const [cos, sin] = [Math.abs(Math.cos(place.rotate)), Math.abs(Math.sin(place.rotate))]
      const half = (place.width * cos + place.height * sin) / 2
      assert.ok(place.x - half >= -1e-9 && place.x + half <= 1 + 1e-9)
    }
  }
})

test('换上去的字跟着图片走，框放不下才缩小', () => {
  const area = { x: -0.5, y: 0.2, width: 2, height: 1 }
  const swapped = caption({ imageId: 'p', x: 0.1, y: 0.5, align: 'left', fit: 0.2 })
  const place = placeCaption(swapped, layout([3]), area)
  assert.ok(Math.abs(place.x - place.width / 2 - (-0.5 + 0.2)) < 1e-9, '从原来的开头写起')
  assert.ok(Math.abs(place.y - 0.7) < 1e-9)
  assert.ok(Math.abs(place.size - 0.1) < 1e-9)
  const long = placeCaption(swapped, layout([8]), area)
  assert.ok(Math.abs(long.width - 0.4) < 1e-9)
})

test('换对齐、换方向、拖动后，文字中心落在想要的地方', () => {
  const rows = layout([4, 2])
  const turned = layout([4, 2], true)
  for (const align of ['left', 'center', 'right'] as const) {
    for (const plate of ['none', 'bar'] as const) {
      const before = caption({ plate, strokeWidth: 20, x: 0.4, y: 0.6, size: 8 })
      const place = placeCaption(before, rows, SQUARE_AREA)
      const moved = anchorAt(before, place, SQUARE_AREA, { x: 0.55, y: 0.45 }, { align })
      const after = placeCaption({ ...before, align, ...moved }, rows, SQUARE_AREA)
      assert.ok(Math.abs(after.x - 0.55) < 1e-9 && Math.abs(after.y - 0.45) < 1e-9)
    }
  }
  const before = caption({ align: 'left', x: 0.3 })
  const place = placeCaption(before, rows, SQUARE_AREA)
  const moved = anchorAt(before, place, SQUARE_AREA, place, { vertical: true })
  const after = placeCaption({ ...before, vertical: true, ...moved }, turned, SQUARE_AREA)
  assert.ok(Math.abs(after.x - place.x) < 1e-9)
  assert.ok(after.height > after.width)
})

test('点中旋转过的字；小字放宽点击范围', () => {
  const place = placeCaption(caption({ rotate: 90 }), layout([6]), SQUARE_AREA)
  assert.ok(hitsCaption(place, { x: 0.5, y: 0.75 }))
  assert.ok(!hitsCaption(place, { x: 0.75, y: 0.5 }))
  const tiny = placeCaption(caption({ size: 2 }), layout([2]), SQUARE_AREA)
  assert.ok(!hitsCaption(tiny, { x: 0.55, y: 0.5 }))
  assert.ok(hitsCaption(tiny, { x: 0.55, y: 0.5 }, 0.06))
})
