import assert from 'node:assert/strict'
import test from 'node:test'

import { boxMask, coverPixels, readText, toHex } from '@/composables/sticker/eraseText'
import { dilate, type PixelArea, type Rgb } from '@/composables/sticker/pixels'

type Paint = (x: number, y: number) => Rgb

const WIDTH = 220
const HEIGHT = 90
const BOX = { x: 20, y: 20, width: 180, height: 50 }

function render(paint: Paint, width = WIDTH, height = HEIGHT): PixelArea {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) {
    data.set([...paint(index % width, Math.floor(index / width)), 255], index * 4)
  }
  return { data, width, height }
}

/** 一排“田”字形的假字，笔画 stroke 像素宽 */
function letters(x: number, y: number, size: number, count: number, stroke: number) {
  return (px: number, py: number) => {
    const [dx, dy] = [px - x, py - y]
    const step = size + 4
    if (dy < 0 || dy >= size || dx < 0 || dx >= step * count) return false
    const within = dx % step
    if (within >= size) return false
    const middle = (size - stroke) / 2
    const onLine = (at: number) =>
      at < stroke || at >= size - stroke || (at >= middle && at < middle + stroke)
    return onLine(within) || onLine(dy)
  }
}

const mix = (from: Rgb, to: Rgb, at: number) =>
  from.map((value, index) => value + (to[index] - value) * at) as Rgb

/** 和没有字的画面相比，最大差多少 */
function worst(result: PixelArea, clean: PixelArea) {
  let most = 0
  for (let index = 0; index < clean.data.length; index += 1) {
    most = Math.max(most, Math.abs(result.data[index] - clean.data[index]))
  }
  return most
}

const INK: Rgb = [30, 40, 60]
const word = letters(40, 30, 28, 4, 3)
const GROUNDS: Record<string, Paint> = {
  纯白: () => [255, 255, 255],
  聊天气泡的绿色: () => [149, 236, 105],
  横向渐变: (x) => mix([255, 210, 220], [170, 200, 255], x / WIDTH),
  斜向渐变: (x, y) => mix([250, 240, 200], [150, 210, 190], (x / WIDTH + y / HEIGHT) / 2),
}

for (const [name, ground] of Object.entries(GROUNDS)) {
  test(`${name}上的字去掉后看不出痕迹`, () => {
    const area = render((x, y) => (word(x, y) ? INK : ground(x, y)))
    const reading = readText(area, BOX)
    assert.ok(reading.flat)
    assert.deepEqual(reading.ink, { x: 40, y: 30, width: 124, height: 28 })
    assert.equal(reading.vertical, false)
    assert.equal(reading.lines, 1)
    assert.ok(Math.abs(reading.lineHeight - 28) < 2, `字高 ${reading.lineHeight}`)
    assert.ok(Math.hypot(...reading.color.map((value, i) => value - INK[i])) < 12)
    assert.equal(reading.stroke, null)
    const result = coverPixels(area, reading.mask, reading)
    assert.ok(worst(result, render(ground)) <= 3, `差 ${worst(result, render(ground))}`)
  })
}

test('两行字分得开，字高按一行算', () => {
  const [first, second] = [letters(40, 24, 18, 5, 3), letters(40, 48, 18, 5, 3)]
  const reading = readText(
    render((x, y) => (first(x, y) || second(x, y) ? INK : [255, 255, 255])),
    BOX,
  )
  assert.equal(reading.lines, 2)
  assert.ok(Math.abs(reading.lineHeight - 18) < 2)
})

test('认得出竖排、粗体和描边', () => {
  const column = (x: number, y: number) => {
    const row = Math.floor((y - 20) / 32)
    return y >= 20 && row < 4 && letters(30, 20 + row * 32, 28, 1, 3)(x, y)
  }
  const tall = readText(
    render((x, y) => (column(x, y) ? INK : [255, 255, 255]), 90, 170),
    { x: 20, y: 12, width: 48, height: 140 },
  )
  assert.ok(tall.vertical)
  assert.ok(Math.abs(tall.lineHeight - 28) < 2)

  // 常规体的笔画约为字宽的 7%，粗体在 15% 以上
  const [light, heavy] = [letters(40, 30, 28, 4, 2), letters(40, 30, 28, 4, 5)]
  const read = (shape: typeof light) =>
    readText(
      render((x, y) => (shape(x, y) ? INK : [255, 255, 255])),
      BOX,
    )
  assert.equal(read(light).bold, false)
  assert.equal(read(heavy).bold, true)

  // 白字黑边，画在中间色的背景上
  const edge = (x: number, y: number) =>
    [-2, -1, 0, 1, 2].some((dx) => [-2, -1, 0, 1, 2].some((dy) => heavy(x + dx, y + dy)))
  const lined = readText(
    render((x, y) => (heavy(x, y) ? [255, 255, 255] : edge(x, y) ? [0, 0, 0] : [90, 150, 210])),
    BOX,
  )
  assert.equal(toHex(lined.color), '#ffffff')
  assert.equal(lined.stroke && toHex(lined.stroke), '#000000')
})

test('花纹背景认作不平滑，交给用户改用纯色盖住', () => {
  const busy: Paint = (x, y) => ((x + y) % 24 < 12 ? [220, 60, 60] : [40, 90, 200])
  assert.equal(readText(render(busy), BOX).flat, false)
})

const PAGE: Rgb = [237, 237, 237]
for (const [name, fill] of Object.entries<Rgb>({
  绿色气泡: [149, 236, 105],
  和页面颜色接近的白色气泡: [255, 255, 255],
})) {
  /** 圆角气泡，留白 12 像素 */
  const bubble = (x: number, y: number) => {
    const dx = Math.max(38 - x, x - 165, 0)
    const dy = Math.max(28 - y, y - 59, 0)
    return Math.hypot(dx, dy) <= 10
  }
  const ground: Paint = (x, y) => (bubble(x, y) ? fill : PAGE)
  const area = render((x, y) => (word(x, y) ? INK : ground(x, y)))
  for (const [how, box] of Object.entries({
    框越过了气泡的边: { x: 34, y: 24, width: 160, height: 40 },
    整个气泡都框进来: { x: 14, y: 10, width: 180, height: 70 },
    框在气泡里面: { x: 36, y: 26, width: 132, height: 36 },
  })) {
    test(`${name}，${how}：只去掉里面的字`, () => {
      const reading = readText(area, box)
      assert.ok(reading.flat && reading.panel)
      assert.deepEqual(reading.ink, { x: 40, y: 30, width: 124, height: 28 })
      assert.deepEqual(reading.panel.rect, { x: 28, y: 18, width: 148, height: 52 })
      const clean = render(ground)
      assert.ok(worst(coverPixels(area, reading.mask, reading), clean) <= 2)
      const whole = coverPixels(area, boxMask(area, box, null, reading.panel), reading)
      assert.ok(worst(whole, clean) <= 2, `整块填平差 ${worst(whole, clean)}`)
    })
  }
}

test('页面底色比气泡还多，也认得出里面的字', () => {
  const small = letters(150, 36, 16, 2, 2)
  const bubble = (x: number, y: number) => x >= 142 && x < 198 && y >= 26 && y < 62
  const ground: Paint = (x, y) => (bubble(x, y) ? [0, 122, 255] : [255, 255, 255])
  // 蓝底白字，页面也是白色
  const area = render((x, y) => (small(x, y) ? [255, 255, 255] : ground(x, y)))
  const reading = readText(area, { x: 70, y: 14, width: 140, height: 62 })
  assert.deepEqual(reading.ink, { x: 150, y: 36, width: 36, height: 16 })
  assert.equal(toHex(reading.color), '#ffffff')
  assert.ok(worst(coverPixels(area, reading.mask, reading), render(ground)) <= 2)
})

test('单独一个“口”字不会被当成气泡', () => {
  const box = (x: number, y: number, inset: number) =>
    x >= 60 + inset && x < 110 - inset && y >= 20 + inset && y < 70 - inset
  const area = render((x, y) => (box(x, y, 0) && !box(x, y, 8) ? INK : [255, 255, 255]))
  const reading = readText(area, { x: 52, y: 12, width: 66, height: 66 })
  assert.deepEqual(reading.ink, { x: 60, y: 20, width: 50, height: 50 })
  const clean = render(() => [255, 255, 255])
  assert.ok(worst(coverPixels(area, reading.mask, reading), clean) <= 2)
})

test('柔和的渐变不会被当成色块', () => {
  const ground = GROUNDS.斜向渐变
  const reading = readText(
    render((x, y) => (word(x, y) ? INK : ground(x, y))),
    BOX,
  )
  assert.equal(reading.panel, null)
})

test('框里没有字时说得出来', () => {
  const reading = readText(
    render(() => [255, 255, 255]),
    BOX,
  )
  assert.equal(reading.ink, null)
  assert.ok(reading.flat)
})

test('框旁边的边线保持原样，颜色也不会渗进来', () => {
  const ground: Paint = (x, y) => (y >= 78 && y < 81 ? [200, 30, 30] : [245, 245, 245])
  const area = render((x, y) => (word(x, y) ? INK : ground(x, y)))
  const reading = readText(area, BOX)
  const result = coverPixels(area, reading.mask, reading)
  assert.ok(worst(result, render(ground)) <= 3)
})

test('整块填平：框里全部换成四周的颜色，框外不动', () => {
  const ground = GROUNDS.横向渐变
  const area = render((x, y) => (word(x, y) ? INK : ground(x, y)))
  const result = coverPixels(area, boxMask(area, BOX), readText(area, BOX))
  assert.ok(worst(result, render(ground)) <= 4)
})

test('扩边：上下左右各扩出指定的像素', () => {
  const mask = new Uint8Array(81)
  mask[40] = 1
  const grown = dilate(mask, 9, 9, 2)
  for (let index = 0; index < 81; index += 1) {
    const near = Math.abs((index % 9) - 4) <= 2 && Math.abs(Math.floor(index / 9) - 4) <= 2
    assert.equal(grown[index], near ? 1 : 0)
  }
})
