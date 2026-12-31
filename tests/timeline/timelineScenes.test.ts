import assert from 'node:assert/strict'
import test from 'node:test'

import { createTones, mix, random, rgb } from '@/composables/timeline/scenes/kit'
import { createRoad, FAR, NEAR } from '@/composables/timeline/scenes/road'
import { contrastRatio, lowestContrast, luminance } from '@/composables/timeline/stageColor'
import { DEFAULT_STAGE_THEME, normalizeStageTheme } from '@/composables/timeline/timelineStages'
import {
  TIMELINE_SCENE_IDS,
  TIMELINE_SCENE_LABELS,
  TIMELINE_SCENE_THEMES,
} from '@/config/timelineScenes'

const toHex = (color: readonly number[]) =>
  `#${color
    .map((value) =>
      Math.round(value * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

test('每个场景都有名称和能通过校验的配套颜色', () => {
  for (const id of TIMELINE_SCENE_IDS) {
    const theme = TIMELINE_SCENE_THEMES[id]
    assert.ok(TIMELINE_SCENE_LABELS[id])
    // 校验没有改动任何颜色，说明本来就看得清
    assert.deepEqual(normalizeStageTheme(theme), theme, id)
    assert.ok(lowestContrast(theme.title, theme.bg) >= lowestContrast(theme.date, theme.bg), id)
  }
})

test('场景里的任何颜色经过调整后，日期和标题压在上面都看得清', () => {
  const themes = [DEFAULT_STAGE_THEME, ...TIMELINE_SCENE_IDS.map((id) => TIMELINE_SCENE_THEMES[id])]
  for (const theme of themes) {
    const { tone } = createTones(theme)
    for (let index = 0; index < 300; index += 1) {
      const color = [random(index), random(index + 400), random(index + 800)] as const
      const hex = toHex(tone(color))
      assert.ok(contrastRatio(theme.date, hex) >= 4.5, `${theme.date} on ${hex}`)
      assert.ok(contrastRatio(theme.title, hex) >= 4.5, `${theme.title} on ${hex}`)
      assert.ok(contrastRatio(theme.axis, hex) >= 3, `${theme.axis} on ${hex}`)
    }
    // 本来就合适的颜色不改动
    const middle = rgb(theme.bg[1])
    assert.equal(tone(middle), middle)
  }
})

test('深色阶段里亮的颜色压暗后仍有明暗差别', () => {
  const { tone } = createTones(TIMELINE_SCENE_THEMES['fog-forest'])
  const levels = ['#8899a0', '#b8c6cc', '#ffffff'].map((hex) => luminance(tone(rgb(hex))))
  assert.ok(levels[0] < levels[1] && levels[1] < levels[2])
})

test('mode 与文字颜色对不上时画面退成纯色，不会算出无效的颜色', () => {
  const light = TIMELINE_SCENE_THEMES['after-rain']
  const dark = TIMELINE_SCENE_THEMES.viaduct
  for (const theme of [
    { ...light, mode: 'dark' as const },
    { ...dark, mode: 'light' as const },
  ]) {
    const { tone } = createTones(theme)
    for (const hex of ['#000000', '#808080', '#ffffff']) {
      assert.ok(
        tone(rgb(hex)).every((value) => value >= 0 && value <= 1.001),
        `${theme.mode} ${hex}`,
      )
    }
  }
})

test('混合两种颜色时亮度在两者之间', () => {
  const [dark, light] = [rgb('#101820'), rgb('#e0f0ff')]
  const middle = luminance(mix(dark, light, 0.5))
  assert.ok(middle > luminance(dark) && middle < luminance(light))
})

test('道路：画面底边与正文同速同方向，越远越慢，物体在路上的位置固定', () => {
  const road = createRoad({
    width: 820,
    height: 900,
    horizon: 0.45,
    halfWidth: 0.35,
    bend: 5,
    wavelength: 40,
  })
  /** 路上某个固定的点，滚动前后的位置 */
  const move = (travel: number, start: number) => {
    const before = road.at(0).project(start)
    const after = road.at(travel).project(start + travel / road.ground)
    return after.y - before.y
  }
  // 往下滚 1px，正文上移 1px，底边的路面也上移约 1px
  assert.ok(Math.abs(move(1, 1) + 1) < 0.01)
  assert.ok(move(10, 1) < move(10, 3) && move(10, 3) < move(10, 9) && move(10, 9) < 0)

  // 滚动后每个物体仍是原来的编号，只是变远了
  const seen = (travel: number) => {
    const found = new Map<number, number>()
    road.at(travel).along(1.5, NEAR, FAR, (depth, index) => found.set(index, depth))
    return found
  }
  const [before, after] = [seen(1000), seen(1100)]
  for (const [index, depth] of before) {
    const moved = after.get(index)
    if (moved !== undefined) assert.ok(Math.abs(moved - depth - 100 / road.ground) < 1e-9)
  }

  // 路始终从画面底部正中出发，任何位置都不会算出无效的坐标
  for (let travel = 0; travel < 20000; travel += 777) {
    const view = road.at(travel)
    assert.ok(Math.abs(view.project(1).x - 410) < 1e-6)
    for (const depth of [NEAR, 2, 10, FAR]) {
      const { x, y } = view.project(depth, 1)
      assert.ok(Number.isFinite(x) && Number.isFinite(y))
    }
  }
})
