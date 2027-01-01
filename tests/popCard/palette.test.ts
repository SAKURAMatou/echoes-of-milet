import assert from 'node:assert/strict'
import test from 'node:test'

import { cardColors, oklch, readPalette } from '@/composables/popCard/palette'

type Color = [number, number, number]
/** 按数量拼出一张图 */
function picture(...parts: [Color, number][]) {
  return new Uint8ClampedArray(
    parts.flatMap(([color, count]) => Array.from({ length: count }, () => [...color, 255]).flat()),
  )
}
const degrees = (hue: number) => ((hue * 180) / Math.PI + 360) % 360
const between = (value: number, low: number, high: number) =>
  assert.ok(value > low && value < high, `${value} 不在 ${low} 到 ${high} 之间`)
const channels = (color: string) => color.match(/[\d.]+/g)!.map(Number)
/** WCAG 对比度 */
function contrast(a: string, b: string) {
  const [x, y] = [a, b].map((color) => {
    const [r, g, bl] = (color === '#ffffff' ? [255, 255, 255] : channels(color)).map((value) => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  })
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

test('主色取衣服和灯光，不被大片肤色带走', () => {
  const { main, second } = readPalette(
    picture([[224, 172, 140], 700], [[30, 90, 200], 260], [[200, 40, 90], 60]),
    null,
  )
  between(degrees(main.hue), 230, 290)
  between(degrees(second.hue), 0, 30)
})

test('黑白照片用网站的蓝绿，不会报错', () => {
  const { main, second } = readPalette(picture([[120, 120, 120], 800], [[20, 20, 20], 200]), null)
  between(degrees(main.hue), 200, 250)
  assert.notEqual(main.hue, second.hue)
})

test('颜色由种子决定，文字始终看得清', () => {
  const palettes = [
    [30, 90, 200],
    [200, 160, 40],
    [220, 40, 60],
    [40, 170, 90],
  ].map((color) => readPalette(picture([color as Color, 900]), null))
  let dark = 0
  for (const palette of palettes) {
    for (let seed = 0; seed < 40; seed += 1) {
      const colors = cardColors(palette, seed * 7919)
      assert.deepEqual(colors, cardColors(palette, seed * 7919))
      if (colors.dark) dark += 1
      for (const base of colors.base) assert.ok(contrast(colors.text, base) > 4.5)
    }
  }
  // 深色和浅色都会出现
  between(dark, 60, 140)
})

test('超出屏幕范围的颜色会收回来', () => {
  for (const value of channels(oklch(0.8, 0.4, 2)).slice(0, 3)) between(value, -1, 256)
})
