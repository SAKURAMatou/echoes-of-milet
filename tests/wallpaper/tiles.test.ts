import assert from 'node:assert/strict'
import test from 'node:test'

import { arrangeTiles, type PlacedTile } from '@/composables/wallpaper/tiles'

const ASPECTS = [0.66, 1.5, 1, 0.75, 1.78, 0.56, 1.33, 1]
const RATIOS = [16 / 9, 9 / 19.5, 1, 21 / 9]

/** 用密集采样确认画面上没有露底的地方 */
function uncovered(tiles: PlacedTile[]) {
  let missed = 0
  for (let row = 0; row < 60; row += 1) {
    for (let column = 0; column < 60; column += 1) {
      const x = (column + 0.5) / 60
      const y = (row + 0.5) / 60
      const hit = tiles.some(
        (tile) =>
          x >= tile.x - 1e-9 &&
          x <= tile.x + tile.width + 1e-9 &&
          y >= tile.y - 1e-9 &&
          y <= tile.y + tile.height + 1e-9,
      )
      if (!hit) missed += 1
    }
  }
  return missed
}

test('多图铺底：任意比例、数量和排列都铺满画面', () => {
  for (const ratio of RATIOS) {
    for (const count of [1, 6, 28, 80]) {
      for (let seed = 1; seed <= 12; seed += 1) {
        for (const overlap of [0, 100]) {
          const tiles = arrangeTiles(ASPECTS, ratio, { count, seed, overlap })
          assert.equal(tiles.length, count)
          assert.equal(uncovered(tiles), 0, `ratio ${ratio} count ${count} seed ${seed}`)
        }
      }
    }
  }
})

test('多图铺底：同一编号排法固定，换编号会变', () => {
  const options = { count: 28, seed: 3, overlap: 40 }
  const first = arrangeTiles(ASPECTS, 16 / 9, options)
  assert.deepEqual(arrangeTiles(ASPECTS, 16 / 9, options), first)
  assert.notDeepEqual(arrangeTiles(ASPECTS, 16 / 9, { ...options, seed: 4 }), first)
})

test('多图铺底：每张图都用到，次数平均，同图尽量不相邻', () => {
  let beside = 0
  let pairs = 0
  for (let seed = 1; seed <= 40; seed += 1) {
    const tiles = arrangeTiles(ASPECTS, 16 / 9, { count: 28, seed, overlap: 0 })
    const uses = ASPECTS.map((_, index) => tiles.filter((tile) => tile.index === index).length)
    assert.ok(Math.min(...uses) >= 2 && Math.max(...uses) <= 6, `seed ${seed}: ${uses}`)
    tiles.forEach((a, index) => {
      for (const b of tiles.slice(index + 1)) {
        const touching =
          a.x < b.x + b.width + 1e-6 &&
          b.x < a.x + a.width + 1e-6 &&
          a.y < b.y + b.height + 1e-6 &&
          b.y < a.y + a.height + 1e-6
        if (!touching) continue
        pairs += 1
        if (a.index === b.index) beside += 1
      }
    })
  }
  // 完全随机时约为 1/8
  assert.ok(beside / pairs < 0.03, `${beside}/${pairs}`)
})

test('多图铺底：没有图片时不画，只有一张时重复使用', () => {
  assert.deepEqual(arrangeTiles([], 1, { count: 12, seed: 1, overlap: 0 }), [])
  const tiles = arrangeTiles([1], 1, { count: 12, seed: 1, overlap: 0 })
  assert.ok(tiles.every((tile) => tile.index === 0))
})
