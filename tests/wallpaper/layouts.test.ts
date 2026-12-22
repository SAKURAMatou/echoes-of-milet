import assert from 'node:assert/strict'
import test from 'node:test'

import {
  findDividers,
  layoutsFor,
  moveDivider,
  panPhoto,
  photoToCanvas,
  placePhoto,
  zoomPhoto,
} from '@/composables/wallpaper/layouts'
import {
  createPlacement,
  type WallpaperCell,
  type WallpaperPhoto,
} from '@/composables/wallpaper/types'

const cell = { x: 40, y: 90, width: 600, height: 380 }

function photo(width: number, height: number, placement = {}) {
  return {
    source: { width, height },
    placement: { ...createPlacement(), ...placement },
  } as unknown as WallpaperPhoto
}

/** 格子四角换算回照片坐标后都应落在照片内，否则会露出底色 */
function assertCovers(item: WallpaperPhoto, label: string) {
  const placed = placePhoto(item, cell)
  const cos = Math.cos(placed.angle)
  const sin = Math.sin(placed.angle)
  for (const x of [cell.x, cell.x + cell.width]) {
    for (const y of [cell.y, cell.y + cell.height]) {
      const dx = x - placed.centerX
      const dy = y - placed.centerY
      assert.ok(Math.abs(dx * cos + dy * sin) <= placed.width / 2 + 0.01, `${label} 横向露底`)
      assert.ok(Math.abs(dy * cos - dx * sin) <= placed.height / 2 + 0.01, `${label} 纵向露底`)
    }
  }
}

/** 版式里各格的总面积和两两重叠面积 */
function measure(cells: WallpaperCell[]) {
  const area = cells.reduce((sum, item) => sum + item[2] * item[3], 0)
  let overlap = 0
  cells.forEach((a, i) =>
    cells.slice(i + 1).forEach((b) => {
      const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])
      const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])
      if (w > 1e-6 && h > 1e-6) overlap += w * h
    }),
  )
  return { area, overlap }
}

test('任意旋转、翻转和拖动后照片都铺满格子', () => {
  for (const [width, height] of [
    [1200, 800],
    [800, 1600],
    [1000, 1000],
  ]) {
    for (const quarter of [0, 90, 180, 270]) {
      for (const tilt of [-45, -13, 0, 7, 45]) {
        for (const flip of [false, true]) {
          const item = photo(width, height, { quarter, tilt, flip })
          assertCovers(item, `${quarter}+${tilt}`)
          panPhoto(item, cell, 5000, -5000)
          assertCovers(item, `${quarter}+${tilt} 拖到尽头`)
        }
      }
    }
  }
})

test('旋转后的照片跟随手指方向移动', () => {
  for (const quarter of [0, 90, 180, 270]) {
    for (const flip of [false, true]) {
      const item = photo(1200, 800, { quarter, tilt: 10, flip, zoom: 2.5 })
      const before = placePhoto(item, cell)
      panPhoto(item, cell, 30, 20)
      const after = placePhoto(item, cell)
      assert.ok(Math.abs(after.centerX - before.centerX - 30) < 0.01)
      assert.ok(Math.abs(after.centerY - before.centerY - 20) < 0.01)
    }
  }
})

test('缩放时手指下的画面保持不动', () => {
  const item = photo(1200, 800, { quarter: 90, tilt: -12, flip: true, zoom: 2 })
  const point = photoToCanvas(placePhoto(item, cell), 0.52, 0.47)
  zoomPhoto(item, cell, 1.3, point.x, point.y)
  const after = photoToCanvas(placePhoto(item, cell), 0.52, 0.47)
  assert.ok(Math.hypot(after.x - point.x, after.y - point.y) < 0.01)
})

test('田字格的横竖分割线可以分段拖动', () => {
  const grid = layoutsFor('pc', 4)[1]
  const dividers = findDividers(grid)
  assert.equal(dividers.filter((item) => item.axis === 'x').length, 2)
  const top = dividers.find((item) => item.axis === 'x' && item.start < 0.1)!
  const next = moveDivider(grid, top, 0.7)
  assert.ok(Math.abs(next[0][2] - 0.7) < 1e-9)
  assert.equal(next[2][2], 0.5)
})

test('所有版式随意拖动分割线后，格子不重叠、不留缝、不会过小', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const device of ['phone', 'pc'] as const) {
    for (const count of [1, 2, 3, 4]) {
      for (const layout of layoutsFor(device, count)) {
        const full = Math.abs(measure(layout).area - 1) < 1e-6
        let cells = layout
        for (let step = 0; step < 40; step += 1) {
          const dividers = findDividers(cells)
          if (!dividers.length) break
          const divider = dividers[Math.floor(random() * dividers.length)]
          cells = moveDivider(cells, divider, random() * 1.4 - 0.2)
          const { area, overlap } = measure(cells)
          assert.ok(overlap < 1e-6, `${device}-${count} 出现重叠`)
          if (full) assert.ok(Math.abs(area - 1) < 1e-6, `${device}-${count} 出现空隙`)
          assert.ok(cells.every((item) => Math.min(item[2], item[3]) > 0.119))
        }
      }
    }
  }
})
