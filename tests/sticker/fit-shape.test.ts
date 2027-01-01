import assert from 'node:assert/strict'
import test from 'node:test'

import { coverPixels, readText } from '@/composables/sticker/eraseText'
import { fitPanel, fitText, type FittedShape } from '@/composables/sticker/fitShape'
import type { PixelArea, Rgb } from '@/composables/sticker/pixels'
import {
  boundsOf,
  fillPolygon,
  insidePolygon,
  polygonArea,
  tiltOf,
  type Point,
  type Quad,
} from '@/composables/sticker/quad'

const WIDTH = 320
const HEIGHT = 200
const ALL = { left: true, top: true, right: true, bottom: true }
const PAGE: Rgb = [235, 235, 238]
const GREEN: Rgb = [149, 236, 105]
const INK: Rgb = [30, 34, 48]

type Shape = (x: number, y: number) => boolean
interface Layer {
  shape: Shape
  color: Rgb | ((x: number, y: number) => Rgb)
}

/** 每个像素取 4×4 个点平均，边缘和真实截图一样有过渡色 */
function render(layers: Layer[], width = WIDTH, height = HEIGHT): PixelArea {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) {
    const [x, y] = [index % width, Math.floor(index / width)]
    const sum = [0, 0, 0]
    for (let spot = 0; spot < 16; spot += 1) {
      const [px, py] = [x + ((spot % 4) + 0.5) / 4, y + (Math.floor(spot / 4) + 0.5) / 4]
      const { color } = layers.findLast(({ shape }) => shape(px, py))!
      const value = typeof color === 'function' ? color(px, py) : color
      value.forEach((part, channel) => (sum[channel] += part / 16))
    }
    data.set([...sum, 255], index * 4)
  }
  return { data, width, height }
}

const everywhere: Shape = () => true
const rounded =
  (x: number, y: number, width: number, height: number, radius: number): Shape =>
  (px, py) => {
    const dx = Math.max(x + radius - px, px - (x + width - radius), 0)
    const dy = Math.max(y + radius - py, py - (y + height - radius), 0)
    return Math.hypot(dx, dy) <= radius
  }
const polygon =
  (points: Point[]): Shape =>
  (x, y) =>
    insidePolygon(points, { x, y })
/** 把形状绕一点转过去 */
const turned =
  (shape: Shape, degrees: number, cx = WIDTH / 2, cy = HEIGHT / 2): Shape =>
  (x, y) => {
    const angle = (-degrees * Math.PI) / 180
    const [dx, dy] = [x - cx, y - cy]
    return shape(
      cx + dx * Math.cos(angle) - dy * Math.sin(angle),
      cy + dx * Math.sin(angle) + dy * Math.cos(angle),
    )
  }
/** 一排“田”字形的假字 */
const letters =
  (x: number, y: number, size: number, count: number, stroke = 3): Shape =>
  (px, py) => {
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

const degreesOf = (quad: Quad) => (tiltOf(quad) * 180) / Math.PI
function panelIn(area: PixelArea, box: Parameters<typeof fitPanel>[1], tap = false) {
  const found = fitPanel(area, box, ALL, tap)
  assert.ok(found, '应当找到底板')
  return found as FittedShape & { outline: Point[] }
}
/** 两个形状重合的程度，1 为完全一样 */
function overlap(points: Point[], shape: Shape) {
  const mask = fillPolygon(points, WIDTH, HEIGHT)
  let [both, either] = [0, 0]
  mask.forEach((value, index) => {
    const real = shape((index % WIDTH) + 0.5, Math.floor(index / WIDTH) + 0.5)
    if (value && real) both += 1
    if (value || real) either += 1
  })
  return both / either
}

const word = letters(110, 86, 22, 4)
const wordBox = { x: 104, y: 80, width: 112, height: 34 }

test('圆角气泡：轮廓贴着圆角，四个角是正的长方形', () => {
  const bubble = rounded(80, 70, 160, 54, 16)
  const area = render([
    { shape: everywhere, color: PAGE },
    { shape: bubble, color: GREEN },
    { shape: word, color: INK },
  ])
  const { quad, outline } = panelIn(area, wordBox)
  assert.ok(overlap(outline, bubble) > 0.97)
  assert.equal(degreesOf(quad), 0)
  const bounds = boundsOf(quad)
  assert.ok(Math.abs(bounds.x - 80) <= 1 && Math.abs(bounds.width - 160) <= 2)
  // 点一下气泡的空白处也能选中
  assert.ok(
    overlap(panelIn(area, { x: 92, y: 92, width: 8, height: 8 }, true).outline, bubble) > 0.97,
  )
  // 框拉得比气泡大一圈，结果一样
  const loose = panelIn(area, { x: 66, y: 58, width: 190, height: 80 })
  assert.ok(overlap(loose.outline, bubble) > 0.97)
})

test('气泡的小尾巴算在轮廓里，不影响四个角', () => {
  const body = rounded(80, 70, 160, 54, 12)
  const tail = polygon([
    { x: 60, y: 110 },
    { x: 84, y: 92 },
    { x: 84, y: 112 },
  ])
  const bubble: Shape = (x, y) => body(x, y) || tail(x, y)
  const area = render([
    { shape: everywhere, color: PAGE },
    { shape: bubble, color: [255, 255, 255] },
    { shape: word, color: INK },
  ])
  const { quad, outline } = panelIn(area, wordBox)
  assert.ok(overlap(outline, bubble) > 0.97)
  assert.equal(degreesOf(quad), 0)
  assert.ok(Math.abs(boundsOf(quad).x - 80) <= 4, `左边在 ${boundsOf(quad).x}`)
})

test('椭圆的对话框：轮廓是圆的，字保持水平', () => {
  const balloon: Shape = (x, y) => Math.hypot((x - 160) / 105, (y - 97) / 52) <= 1
  const area = render([
    { shape: everywhere, color: [120, 150, 190] },
    { shape: balloon, color: [255, 255, 255] },
    { shape: word, color: INK },
  ])
  const { quad, outline } = panelIn(area, wordBox)
  assert.ok(overlap(outline, balloon) > 0.97)
  assert.equal(degreesOf(quad), 0)
})

test('倾斜的牌子：角度和四条边都跟着牌子', () => {
  for (const degrees of [-18, 9, 24]) {
    const sign = turned(rounded(90, 70, 140, 60, 3), degrees)
    const area = render([
      { shape: everywhere, color: [96, 120, 110] },
      { shape: sign, color: [250, 214, 90] },
      { shape: turned(letters(110, 88, 22, 4), degrees), color: INK },
    ])
    const { quad, outline } = panelIn(area, { x: 95, y: 50, width: 130, height: 100 })
    assert.ok(Math.abs(degreesOf(quad) - degrees) < 1, `${degrees} 度，得到 ${degreesOf(quad)}`)
    assert.ok(overlap(quad, sign) > 0.95)
    assert.ok(overlap(outline, sign) > 0.96)
    assert.equal(outline.length, 4)
  }
})

test('倾斜的圆角牌子保留圆角', () => {
  const sign = turned(rounded(90, 70, 140, 60, 18), 12)
  const area = render([
    { shape: everywhere, color: [96, 120, 110] },
    { shape: sign, color: [250, 214, 90] },
    { shape: turned(letters(110, 88, 22, 4), 12), color: INK },
  ])
  const { quad, outline } = panelIn(area, { x: 95, y: 60, width: 130, height: 80 })
  assert.ok(Math.abs(degreesOf(quad) - 12) < 1)
  assert.ok(outline.length > 8 && overlap(outline, sign) > 0.96)
})

test('近大远小、受光不均匀的牌子也能贴合', () => {
  const board: Quad = [
    { x: 70, y: 60 },
    { x: 250, y: 35 },
    { x: 255, y: 165 },
    { x: 75, y: 140 },
  ]
  const area = render([
    { shape: everywhere, color: [60, 70, 90] },
    { shape: polygon(board), color: (x) => [225 - x * 0.12, 222 - x * 0.12, 214 - x * 0.12] },
    { shape: turned(letters(115, 86, 24, 4), -2), color: INK },
  ])
  const { quad } = panelIn(area, { x: 100, y: 75, width: 130, height: 50 })
  quad.forEach(({ x, y }, index) => {
    const off = Math.hypot(x - board[index].x, y - board[index].y)
    assert.ok(off < 4, `第 ${index} 个角差 ${off.toFixed(1)} 像素`)
  })
})

test('页面底色不算底板，改为贴着字', () => {
  const area = render([
    { shape: everywhere, color: PAGE },
    { shape: word, color: INK },
  ])
  assert.equal(fitPanel(area, wordBox, ALL, false), null)
  assert.equal(fitPanel(area, { x: 20, y: 20, width: 8, height: 8 }, ALL, true), null)
  const { quad, outline } = fitText(area, { x: 90, y: 60, width: 150, height: 80 })
  assert.equal(outline, null)
  const bounds = boundsOf(quad)
  assert.ok(bounds.x > 98 && bounds.x < 110 && bounds.y > 74 && bounds.y < 86)
  assert.ok(bounds.x + bounds.width < 224 && bounds.y + bounds.height < 120)
})

test('一张卡片上有几行字，只框了一行时不会选中整张卡片', () => {
  const area = render([
    { shape: everywhere, color: [70, 90, 120] },
    { shape: rounded(40, 20, 240, 160, 8), color: [255, 255, 255] },
    { shape: letters(110, 40, 22, 4), color: INK },
    { shape: word, color: INK },
    { shape: letters(110, 132, 22, 4), color: INK },
  ])
  assert.equal(fitPanel(area, wordBox, ALL, false), null)
  const bounds = boundsOf(fitText(area, wordBox).quad)
  assert.ok(bounds.y > 72 && bounds.y + bounds.height < 126)
  // 三行都框住就是整张卡片
  const card = panelIn(area, { x: 90, y: 30, width: 140, height: 140 })
  assert.ok(Math.abs(boundsOf(card.quad).width - 240) <= 2)
})

test('渐变上倾斜的字：选区跟着字倾斜', () => {
  for (const degrees of [-15, 12]) {
    const area = render([
      { shape: everywhere, color: (x, y) => [250 - x * 0.2, 215 + y * 0.1, 200 + x * 0.15] },
      { shape: turned(letters(96, 88, 24, 5), degrees), color: INK },
    ])
    const box = { x: 70, y: 40, width: 180, height: 120 }
    assert.equal(fitPanel(area, box, ALL, false), null)
    const { quad } = fitText(area, box)
    assert.ok(Math.abs(degreesOf(quad) - degrees) < 2, `${degrees} 度，得到 ${degreesOf(quad)}`)
    assert.ok(polygonArea(quad) < box.width * box.height * 0.4)
  }
})

test('底板没看全时不算找到；字太短时不猜角度', () => {
  const area = render([
    { shape: everywhere, color: GREEN },
    { shape: rounded(-20, -20, 380, 100, 4), color: [255, 255, 255] },
    { shape: letters(110, 30, 22, 4), color: INK },
  ])
  const box = { x: 104, y: 24, width: 112, height: 34 }
  assert.equal(fitPanel(area, box, { ...ALL, left: false }, false), null)
  const single = render([
    { shape: everywhere, color: PAGE },
    { shape: turned(letters(148, 88, 24, 1), 20), color: INK },
  ])
  assert.equal(degreesOf(fitText(single, { x: 130, y: 70, width: 60, height: 60 }).quad), 0)
})

test('复杂背景认不出字时，保持画的框', () => {
  const area = render([
    {
      shape: everywhere,
      color: (x, y) => [128 + 100 * Math.sin(x / 3) * Math.cos(y / 4), 120, 90],
    },
    { shape: word, color: INK },
  ])
  assert.deepEqual(boundsOf(fitText(area, wordBox).quad), wordBox)
})

test('整块底板里的字去得干净，底板的圆角和外面的画面不动', () => {
  const bubble = rounded(80, 70, 160, 54, 16)
  const layers = [
    { shape: everywhere, color: [70, 90, 120] as Rgb },
    { shape: bubble, color: GREEN },
  ]
  const clean = render(layers)
  const area = render([...layers, { shape: word, color: INK }])
  const { outline } = panelIn(area, wordBox)
  const shape = { mask: fillPolygon(outline, WIDTH, HEIGHT), solid: true }
  const reading = readText(area, { x: 80, y: 70, width: 160, height: 54 }, shape)
  assert.ok(reading.flat && reading.ink)
  assert.ok(Math.abs(reading.ink.width - 100) <= 2, `字宽 ${reading.ink.width}`)
  assert.equal(reading.lines, 1)
  const result = coverPixels(area, reading.mask, reading)
  for (let index = 0; index < clean.data.length; index += 1) {
    assert.ok(Math.abs(result.data[index] - clean.data[index]) <= 3, `像素 ${index >> 2}`)
  }
})
