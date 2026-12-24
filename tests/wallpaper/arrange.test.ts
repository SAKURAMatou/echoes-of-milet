import assert from 'node:assert/strict'
import test from 'node:test'

import {
  fusionRows,
  groupSpots,
  overlapBands,
  splitRows,
} from '../../src/composables/wallpaper/arrange'

const COUNTS = Array.from({ length: 12 }, (_, index) => index + 1)
const sum = (list: number[]) => list.reduce((total, value) => total + value, 0)

test('分行后总数不变，各行最多差一个，多的在后面', () => {
  assert.deepEqual(splitRows(7, 3), [2, 2, 3])
  assert.deepEqual(splitRows(12, 2), [6, 6])
})

test('相融：3 张以内排成一条，再多按画面方向分行，每张都用上', () => {
  assert.deepEqual(fusionRows(3, 1920, 1080), [3])
  assert.deepEqual(fusionRows(3, 1080, 2400), [1, 1, 1])
  assert.ok(fusionRows(8, 1920, 1080).length < fusionRows(8, 1080, 2400).length)
  for (const count of COUNTS) {
    for (const [width, height] of [
      [2560, 1440],
      [1290, 2796],
    ]) {
      const rows = fusionRows(count, width, height)
      assert.equal(sum(rows), count)
      assert.ok(rows.every((size) => size > 0))
    }
  }
})

test('相融：每一段都接得上，首尾正好到画面边缘', () => {
  for (const count of COUNTS) {
    const { size, fade, centers } = overlapBands(count)
    assert.ok(Math.abs(centers[0] - size / 2) < 1e-9)
    assert.ok(Math.abs(centers[count - 1] + size / 2 - 1) < 1e-9)
    for (let i = 1; i < count; i += 1) assert.ok(centers[i] - centers[i - 1] < size)
    assert.ok(fade >= 0 && fade < 50, `${count} 张时渐隐 ${fade}`)
  }
})

test('合影：人人有位置，不出范围，前排不少于后排，相邻两排错开', () => {
  for (const perRow of [3, 4, 6]) {
    for (const count of COUNTS) {
      const area = 0.86
      const spots = groupSpots(count, { perRow, area, total: 0.9, overlap: 1.4 })
      assert.equal(spots.length, count)
      const rows = [...new Set(spots.map(({ row }) => row))].map((row) =>
        spots.filter((spot) => spot.row === row),
      )
      assert.equal(rows.length, Math.ceil(count / perRow))
      for (const { x, bottom, height } of spots) {
        assert.ok(x > 0 && x < area, `${count} 人，x=${x}`)
        assert.ok(bottom - height > 0.05 && bottom <= 1)
      }
      for (let i = 1; i < rows.length; i += 1) {
        assert.ok(rows[i].length <= rows[i - 1].length)
        assert.ok(rows[i][0].bottom < rows[i - 1][0].bottom)
        for (const back of rows[i])
          assert.ok(rows[i - 1].every((front) => Math.abs(front.x - back.x) > 0.02))
      }
    }
  }
})
