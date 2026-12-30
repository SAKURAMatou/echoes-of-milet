import assert from 'node:assert/strict'
import test from 'node:test'

import { contrastRatio, hexToRgb, lowestContrast } from '@/composables/timeline/stageColor'
import {
  buildStageCandidates,
  extractSwatches,
  pickAccentSwatch,
  pickBaseSwatch,
} from '@/composables/timeline/stagePalette'
import {
  GRAPHIC_CONTRAST,
  normalizeStageTheme,
  TEXT_CONTRAST,
} from '@/composables/timeline/timelineStages'

/** 按比例拼出一张图的像素 */
const image = (...parts: Array<[hex: string, count: number, alpha?: number]>) =>
  parts.flatMap(([hex, count, alpha = 255]) =>
    Array.from({ length: count }, () => [
      ...hexToRgb(hex).map((value) => Math.round(value * 255)),
      alpha,
    ]).flat(),
  )

test('对比度与 WCAG 的定义一致', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21)
  assert.equal(contrastRatio('#777777', '#ffffff').toFixed(2), '4.48')
})

test('取色：按占比排列，忽略透明像素，同一张图结果相同', () => {
  const pixels = image(['#cbbfb3', 600], ['#2f86bd', 200], ['#ff0000', 500, 0])
  const swatches = extractSwatches(pixels)
  assert.deepEqual(
    swatches.map(({ hex, weight }) => [hex, weight]),
    [
      ['#cbbfb3', 0.75],
      ['#2f86bd', 0.25],
    ],
  )
  assert.deepEqual(extractSwatches(pixels), swatches)
  assert.deepEqual(extractSwatches(image(['#ff0000', 10, 0])), [])
})

test('底色取占比最大的颜色而不是平均色，强调色取鲜艳的一种', () => {
  // 米色墙 + 蓝衣服：平均色是图里没有的灰绿
  const swatches = extractSwatches(image(['#cbbfb3', 700], ['#2f86bd', 200], ['#4a3f38', 100]))
  const base = pickBaseSwatch(swatches)
  assert.equal(base.hex, '#cbbfb3')
  assert.equal(pickAccentSwatch(swatches, base).hex, '#2f86bd')
})

test('大面积留白不当作底色，除非整张图都是黑白灰', () => {
  const poster = extractSwatches(image(['#ffffff', 700], ['#a9cfe8', 250], ['#101010', 50]))
  assert.equal(pickBaseSwatch(poster).hex, '#a9cfe8')
  const gray = extractSwatches(image(['#ffffff', 700], ['#808080', 300]))
  const [airy] = buildStageCandidates(pickBaseSwatch(gray), pickAccentSwatch(gray, gray[0]))
  // 灰色的图不凭空染上颜色
  const [r, g, b] = hexToRgb(airy.theme.bg[1])
  assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 0.01)
})

test('任何色相和鲜艳程度生成的三组候选都看得清，且能通过服务端配色的校验', () => {
  for (let step = 0; step < 24; step += 1) {
    const hue = (step / 24) * 2 * Math.PI - Math.PI
    for (const C of [0, 0.02, 0.1, 0.3]) {
      const candidates = buildStageCandidates({ C, hue }, { C, hue: hue + Math.PI })
      assert.deepEqual(
        candidates.map(({ id }) => id),
        ['airy', 'rich', 'deep'],
      )
      for (const { id, theme } of candidates) {
        const label = `${id} hue=${hue.toFixed(2)} C=${C}`
        assert.ok(lowestContrast(theme.date, theme.bg) >= TEXT_CONTRAST, label)
        assert.ok(lowestContrast(theme.title, theme.bg) >= TEXT_CONTRAST, label)
        assert.ok(lowestContrast(theme.axis, theme.bg) >= GRAPHIC_CONTRAST, label)
        assert.deepEqual(normalizeStageTheme(theme), theme, label)
      }
    }
  }
})
