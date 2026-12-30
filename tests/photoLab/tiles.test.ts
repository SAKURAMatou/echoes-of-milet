import assert from 'node:assert/strict'
import test from 'node:test'

import {
  blendRamp,
  colorShift,
  mirror,
  processTiles,
  readTile,
  shrinkTile,
  tileStarts,
  type Picture,
} from '../../src/composables/photoLab/tiles'

function createPicture(width: number, height: number): Picture {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set([(x * 3) % 256, (y * 5) % 256, (x + y) % 256, 255], (y * width + x) * 4)
    }
  }
  return { width, height, data }
}

/** 假模型：每个像素原样放大 factor 倍 */
const enlarge = (factor: number) => async (input: Float32Array, tile: number) => {
  const edge = tile * factor
  const output = new Float32Array(edge * edge * 3)
  for (let channel = 0; channel < 3; channel += 1) {
    for (let y = 0; y < edge; y += 1) {
      for (let x = 0; x < edge; x += 1) {
        output[channel * edge * edge + y * edge + x] =
          input[channel * tile * tile + Math.floor(y / factor) * tile + Math.floor(x / factor)]
      }
    }
  }
  return output
}

test('切块首尾贴边、没有空隙，相邻两块至少重叠指定的宽度', () => {
  for (const [length, tile, overlap] of [
    [100, 128, 24],
    [128, 128, 24],
    [129, 128, 24],
    [1600, 128, 24],
    [1600, 384, 64],
    [1201, 256, 32],
  ]) {
    const starts = tileStarts(length, tile, overlap)
    assert.equal(starts[0], 0)
    assert.equal(starts[starts.length - 1], Math.max(0, length - tile))
    for (let i = 1; i < starts.length; i += 1) {
      assert.ok(starts[i] > starts[i - 1])
      assert.ok(starts[i - 1] + tile - starts[i] >= overlap, `${length}/${tile} 第 ${i} 块重叠不够`)
    }
  }
})

test('超出图片的位置按镜像取', () => {
  assert.deepEqual(
    [-2, -1, 0, 3, 4, 5, 6, 7].map((index) => mirror(index, 4)),
    [2, 1, 0, 3, 2, 1, 0, 1],
  )
  assert.equal(mirror(9, 1), 0)
})

test('读出的一块按红绿蓝分开排列', () => {
  const source: Picture = {
    width: 2,
    height: 1,
    data: new Uint8ClampedArray([255, 0, 51, 255, 0, 255, 102, 255]),
  }
  const expected = [1, 0, 1, 0, 0, 1, 0, 1, 0.2, 0.4, 0.2, 0.4]
  readTile(source, 0, 0, 2).forEach((value, index) =>
    assert.ok(Math.abs(value - expected[index]) < 1e-6),
  )
})

test('缩小时取方格内的平均值', () => {
  const tile = new Float32Array(4 * 4 * 3)
  for (let i = 0; i < 16; i += 1) tile[i] = i
  const result = shrinkTile(tile, 4, 2)
  assert.deepEqual([...result.slice(0, 4)], [2.5, 4.5, 10.5, 12.5])
  assert.equal(shrinkTile(tile, 4, 1), tile)
})

test('接缝两侧最靠边的部分不用，中间平滑过渡', () => {
  assert.equal(blendRamp(0, 32), 0)
  assert.equal(blendRamp(7, 32), 0)
  assert.equal(blendRamp(24, 32), 1)
  assert.ok(Math.abs(blendRamp(15, 32) + blendRamp(16, 32) - 1) < 1e-9)
  assert.equal(blendRamp(0, 0), 1)
})

test('分块处理再拼回去，和原图逐像素一致', async () => {
  for (const [width, height] of [
    [150, 97],
    [20, 13],
    [64, 200],
  ]) {
    const source = createPicture(width, height)
    const seen: number[] = []
    const same = await processTiles(
      source,
      { tile: 48, overlap: 12, modelScale: 1, scale: 1 },
      enlarge(1),
      (done, total) => seen.push(done / total),
    )
    assert.deepEqual(same.data, source.data)
    assert.equal(seen[seen.length - 1], 1)

    // 模型放大 4 倍，只要 2 倍
    const doubled = await processTiles(
      source,
      { tile: 48, overlap: 12, modelScale: 4, scale: 2 },
      enlarge(4),
    )
    assert.equal(doubled.width, width * 2)
    assert.equal(doubled.height, height * 2)
    for (let y = 0; y < doubled.height; y += 1) {
      for (let x = 0; x < doubled.width; x += 1) {
        const from = ((y >> 1) * width + (x >> 1)) * 4
        assert.equal(doubled.data[(y * doubled.width + x) * 4], source.data[from])
      }
    }
  }
})

test('每一块只有边缘算错时，结果里看不出来', async () => {
  const source = createPicture(150, 97)
  const result = await processTiles(
    source,
    { tile: 48, overlap: 12, modelScale: 1, scale: 1 },
    async (input, tile) => {
      const output = input.slice()
      for (let i = 0; i < tile; i += 1) {
        for (let channel = 0; channel < 3; channel += 1) {
          const base = channel * tile * tile
          // 右边和下边各两个像素填成错误的值；图片最外侧除外，那里没有别的块可用
          output[base + i * tile + tile - 1] = 9
          output[base + (tile - 1) * tile + i] = 9
        }
      }
      return output
    },
  )
  for (let y = 0; y < source.height - 1; y += 1) {
    for (let x = 0; x < source.width - 1; x += 1) {
      const index = (y * source.width + x) * 4
      assert.equal(result.data[index], source.data[index], `${x},${y}`)
    }
  }
})

test('能认出整块偏色和无效数值，细节变化不算', () => {
  const input = Float32Array.from({ length: 12 }, (_, index) => (index % 4) / 4)
  // 放大两倍、细节略有变化，平均颜色不变
  const good = Float32Array.from({ length: 48 }, (_, index) => {
    const value = (Math.floor(index / 4) % 4) / 4
    return value + (index % 2 ? 0.1 : -0.1)
  })
  assert.ok(colorShift(input, good) < 1e-6)

  const green = good.map((value, index) => (index >= 16 && index < 32 ? value - 0.3 : value))
  assert.ok(Math.abs(colorShift(input, green) - 0.3) < 1e-6)

  const broken = good.slice()
  broken[40] = NaN
  assert.ok(!(colorShift(input, broken) <= 0.05))
})
