import assert from 'node:assert/strict'
import test from 'node:test'

import {
  countCells,
  cutCell,
  growLayout,
  randomLayout,
  removeCell,
  seededRandom,
  swapCells,
  transposeLayout,
  type LineStyle,
} from '@/composables/wallpaper/cells'
import { createSplit, isValidLayout, resolveCells } from '@/composables/wallpaper/dividers'
import { layoutsFor, MAX_PHOTOS } from '@/composables/wallpaper/layouts'
import type { WallpaperLayout } from '@/composables/wallpaper/types'

const FLAT = { gap: 0, margin: 0, radius: 0 }

function area(points: { x: number; y: number }[]) {
  return Math.abs(
    points.reduce((sum, a, index) => {
      const b = points[(index + 1) % points.length]
      return sum + a.x * b.y - b.x * a.y
    }, 0) / 2,
  )
}

/** 格子编号连续，加起来正好铺满画面 */
function assertComplete(layout: WallpaperLayout, count: number, label: string) {
  assert.ok(isValidLayout(layout), `${label} 有格子被挤没`)
  const cells = resolveCells(layout, 1600, 900, FLAT)
  assert.equal(cells.length, count, label)
  assert.equal(Object.keys(cells).length, count, `${label} 编号不连续`)
  const total = cells.reduce((sum, cell) => sum + area(cell.points), 0)
  // 相邻格子故意重叠 0.75 像素，格子越多累计越多
  assert.ok(
    Math.abs(total / (1600 * 900) - 1) < 0.006 + count * 0.0005,
    `${label} 没有铺满：${total}`,
  )
}

test('切开一格：原来的照片留在前半，新格子接着编号', () => {
  const half = createSplit('x', 0.5, 0, 1)
  const cut = cutCell(half, 1, 'y')!
  assertComplete(cut, 3, '切开')
  const [, top, bottom] = resolveCells(cut, 1000, 1000, FLAT)
  assert.ok(top.y < 1 && bottom.y > 498 && top.x > 498 && bottom.x > 498)
  assertComplete(cutCell(half, 0, 'x', undefined, true)!, 3, '斜着切')
})

test('一直切到切不动为止，每一步都有效', () => {
  let layout: WallpaperLayout = 0
  let steps = 0
  for (; steps < 80; steps += 1) {
    const next: WallpaperLayout | null = growLayout(layout, 16 / 9)
    if (!next) break
    layout = next
    assertComplete(layout, steps + 2, `第 ${steps + 1} 次`)
  }
  // 每格宽高都不小于 12%，最多 8 × 8 格
  assert.ok(steps + 1 >= MAX_PHOTOS && steps + 1 <= 64, `${steps + 1} 格`)
})

test('删掉任意一格后，旁边的格子补满画面', () => {
  for (const device of ['phone', 'pc'] as const) {
    for (let count = 2; count <= MAX_PHOTOS; count += 1) {
      layoutsFor(device, count).forEach((layout, order) => {
        for (let index = 0; index < count; index += 1) {
          assertComplete(
            removeCell(layout, index),
            count - 1,
            `${device} ${count} 张 #${order + 1} 删 ${index}`,
          )
        }
      })
    }
  }
  assert.equal(removeCell(0, 0), 0)
})

test('切开再删掉新格子，回到原样', () => {
  const layout = layoutsFor('pc', 3)[1]
  assert.deepEqual(removeCell(cutCell(layout, 1, 'x')!, 3), layout)
})

test('对调只换编号；翻转两次回到原样', () => {
  const layout = layoutsFor('pc', 4)[2]
  const before = resolveCells(layout, 1600, 900, FLAT)
  const after = resolveCells(swapCells(layout, 0, 3), 1600, 900, FLAT)
  assert.equal(after[0].path, before[3].path)
  assert.equal(after[1].path, before[1].path)
  assert.deepEqual(transposeLayout(transposeLayout(layout)), layout)
  assertComplete(transposeLayout(layout), 4, '翻转')
})

test('内置版式和随机版式都铺满画面，没有过小的格子', () => {
  for (const device of ['phone', 'pc'] as const) {
    for (let count = 5; count <= MAX_PHOTOS; count += 1) {
      const list = layoutsFor(device, count)
      assert.ok(list.length >= 4)
      list.forEach((layout, order) => assertComplete(layout, count, `${device} ${count} #${order}`))
    }
  }
  for (const style of ['line', 'slant', 'curve'] as LineStyle[]) {
    for (let count = 2; count <= MAX_PHOTOS; count += 1) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const ratio = seed % 2 ? 16 / 9 : 9 / 19.5
        const photos = Array.from({ length: count }, (_, i) => (i % 2 ? 1.5 : 0.7))
        const layout = randomLayout(count, ratio, photos, style, seededRandom(seed))
        assertComplete(layout, count, `${style} ${count} 张 种子 ${seed}`)
      }
    }
  }
})
