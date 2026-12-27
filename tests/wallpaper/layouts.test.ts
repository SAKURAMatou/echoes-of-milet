import assert from 'node:assert/strict'
import test from 'node:test'

import {
  dragPhoto,
  fitPhoto,
  isExposed,
  MAX_PLACE,
  MIN_ZOOM,
  panPhoto,
  photoToCanvas,
  placePhoto,
  startDrag,
  zoomPhoto,
} from '@/composables/wallpaper/layouts'
import { createPlacement, type WallpaperPhoto } from '@/composables/wallpaper/types'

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

const HOLD = 40
const drag = (item: WallpaperPhoto, dx: number, dy: number, steps = 10) => {
  const state = startDrag(item, cell, HOLD)
  for (let i = 0; i < steps; i += 1) {
    dragPhoto(item, cell, state, dx / steps, dy / steps, HOLD)
  }
}

test('没有余量的方向也能拖出去，边缘有一段阻尼', () => {
  // 与格子同比例，两个方向都没有余量
  const item = photo(1200, 760)
  drag(item, 30, -30)
  assert.ok(!isExposed(placePhoto(item, cell)), '拖得不远时不露底')
  drag(item, 140, 0)
  const placed = placePhoto(item, cell)
  assert.ok(isExposed(placed))
  assert.ok(Math.abs(placed.offsetX - (140 - HOLD)) < 0.01)
  assert.equal(placed.offsetY, 0)
  // 已经在格子外时直接跟手，不再有阻尼
  drag(item, 50, 0)
  assert.ok(Math.abs(placePhoto(item, cell).offsetX - 150) < 0.01)
  drag(item, -190, 0)
  assert.ok(!isExposed(placePhoto(item, cell)), '往回拖会重新贴合边缘')
})

test('照片边角的内容可以拖到格子中间，再远也不会整张消失', () => {
  for (const [width, height] of [
    [1200, 800],
    [800, 1600],
  ]) {
    for (const quarter of [0, 90]) {
      for (const zoom of [MIN_ZOOM, 0.6, 1, 2]) {
        const item = photo(width, height, { quarter, zoom })
        const corner = photoToCanvas(placePhoto(item, cell), 0, 0)
        const dx = cell.x + cell.width / 2 - corner.x
        const dy = cell.y + cell.height / 2 - corner.y
        drag(item, dx + Math.sign(dx) * HOLD, dy + Math.sign(dy) * HOLD, 1)
        const moved = photoToCanvas(placePhoto(item, cell), 0, 0)
        const gap = Math.hypot(moved.x - 340, moved.y - 280)
        if (zoom >= 1) assert.ok(gap < 1, `${width}x${height} ${quarter} ${zoom}: ${gap}`)
        drag(item, 9999, 9999)
        const far = placePhoto(item, cell)
        assert.ok(far.offsetX < (far.width + far.needX) / 2 || quarter === 90)
        assert.ok(Math.abs(item.placement.x) <= MAX_PLACE + 1e-9)
        assert.ok(Math.abs(item.placement.y) <= MAX_PLACE + 1e-9)
      }
    }
  }
})

test('缩放：铺满时放大缩小不会露底，移出去的照片保持在外面', () => {
  const item = photo(1200, 800, { zoom: 2 })
  drag(item, 9999, 0, 1)
  item.placement.x = 1
  zoomPhoto(item, cell, 0.5, cell.x, cell.y)
  assertCovers(item, '缩小到 1')
  zoomPhoto(item, cell, 0.5)
  assert.equal(item.placement.zoom, 0.5)
  assert.ok(isExposed(placePhoto(item, cell)))
  const outside = photo(1200, 800, { x: 1.5 })
  zoomPhoto(outside, cell, 1.2)
  assert.ok(isExposed(placePhoto(outside, cell)))
})

test('显示整张和铺满格子', () => {
  for (const [width, height] of [
    [1200, 800],
    [800, 1600],
  ]) {
    for (const tilt of [0, 20]) {
      const item = photo(width, height, { tilt, x: 1.8, y: -0.4, zoom: 1.7 })
      fitPhoto(item, cell, true)
      const placed = placePhoto(item, cell)
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const { x, y } = photoToCanvas(placed, u, v)
        assert.ok(x >= cell.x - 0.01 && x <= cell.x + cell.width + 0.01)
        assert.ok(y >= cell.y - 0.01 && y <= cell.y + cell.height + 0.01)
      }
      fitPhoto(item, cell, false)
      assertCovers(item, '铺满')
    }
  }
})
