import assert from 'node:assert/strict'
import test from 'node:test'

import type { PublicTimelineItem } from '@/composables/publicPageData'
import { lowestContrast } from '@/composables/timeline/stageColor'
import { isThemeTooSimilar } from '@/composables/timeline/stagePalette'
import {
  DEFAULT_STAGE_THEME,
  daysBetween,
  GRAPHIC_CONTRAST,
  groupTimelineByStage,
  japanToday,
  normalizeStageTheme,
  normalizeTimelineMilestones,
  normalizeTimelineStages,
  TEXT_CONTRAST,
  type TimelineStage,
} from '@/composables/timeline/timelineStages'
import { TIMELINE_SCENE_THEMES } from '@/config/timelineScenes'
import { BUILT_IN_TIMELINE_STAGES } from '@/config/timelineStages'

const theme = DEFAULT_STAGE_THEME
const stage = (id: string, start: string): TimelineStage => ({
  id,
  start,
  title: { zh: id, jp: id },
  scene: 'default',
  theme,
})
const name = (text: string) => ({ zh: text, jp: text })
const item = (event_date: string) =>
  ({ event_date, timeline_title: event_date }) as PublicTimelineItem
/** 每组写成“阶段: 记录日期 / *路标日期”，便于比较顺序 */
const outline = (groups: ReturnType<typeof groupTimelineByStage>) =>
  groups.map(
    ({ stage: { id }, entries }) =>
      `${id}: ${entries
        .map((entry) =>
          entry.kind === 'item'
            ? entry.item.event_date
            : `*${entry.milestones.map(({ date }) => date).join('+')}`,
        )
        .join(' ')}`,
  )

test('内置阶段从早到晚排列，文字和轴线都看得清，相邻阶段能看出变化', () => {
  assert.deepEqual(normalizeTimelineStages(BUILT_IN_TIMELINE_STAGES), BUILT_IN_TIMELINE_STAGES)
  BUILT_IN_TIMELINE_STAGES.forEach(({ id, theme: colors }, index) => {
    assert.ok(lowestContrast(colors.date, colors.bg) >= TEXT_CONTRAST, `${id} date`)
    assert.ok(lowestContrast(colors.title, colors.bg) >= TEXT_CONTRAST, `${id} title`)
    assert.ok(lowestContrast(colors.axis, colors.bg) >= GRAPHIC_CONTRAST, `${id} axis`)
    const next = BUILT_IN_TIMELINE_STAGES[index + 1]
    if (next) assert.ok(!isThemeTooSimilar(colors, next.theme), `${id} 与 ${next.id} 太接近`)
  })
})

test('服务端阶段：丢弃无效的，排序，缺一种语言时用另一种', () => {
  const stages = normalizeTimelineStages([
    { id: 'b', start: '2022-01-22', title: { zh: 'visions' }, theme },
    { id: 'a', start: '2019-03-06', title: { jp: 'デビュー' }, theme },
    { id: 'bad-date', start: '2022-02-30', title: { zh: 'x' }, theme },
    { id: 'bad id"', start: '2022-01-01', title: { zh: 'x' }, theme },
    { id: 'no-title', start: '2022-01-01', title: {}, theme },
    null,
  ])
  assert.deepEqual(
    stages?.map(({ id, title }) => [id, title.zh, title.jp]),
    [
      ['a', 'デビュー', 'デビュー'],
      ['b', 'visions', 'visions'],
    ],
  )
  for (const empty of [undefined, null, {}, [], [{ id: 'x' }]]) {
    assert.equal(normalizeTimelineStages(empty), null)
  }
})

test('服务端场景：没有单独配色时用场景配套的颜色，没选或不认识的场景用默认背景', () => {
  const base = { start: '2019-03-06', title: { zh: 'a' } }
  const stages = normalizeTimelineStages([
    { ...base, id: 'paired', scene: 'coast' },
    { ...base, id: 'custom', scene: 'coast', theme },
    { ...base, id: 'unknown', scene: 'desert' },
    { ...base, id: 'none', scene: null, theme: TIMELINE_SCENE_THEMES.coast },
  ])
  assert.deepEqual(
    stages?.map(({ id, scene, theme: colors }) => [id, scene, colors]),
    [
      ['paired', 'coast', TIMELINE_SCENE_THEMES.coast],
      ['custom', 'coast', theme],
      ['unknown', 'default', DEFAULT_STAGE_THEME],
      ['none', 'default', TIMELINE_SCENE_THEMES.coast],
    ],
  )
})

test('服务端配色：只接受 #rrggbb；看不清的文字换成可读的颜色', () => {
  assert.equal(normalizeStageTheme({ ...theme, axis: 'red;background:url(//x)' }), null)
  assert.equal(normalizeStageTheme({ ...theme, bg: ['#ffffff', '#ffffff'] }), null)
  assert.equal(normalizeStageTheme({ ...theme, mode: 'auto' }), null)
  // 配色无效时阶段仍然保留，只是用默认配色
  assert.deepEqual(
    normalizeTimelineStages([{ id: 'a', start: '2019-03-06', title: { zh: 'a' }, theme: {} }])?.[0]
      .theme,
    theme,
  )

  const faint = normalizeStageTheme({ ...theme, date: '#e0f0ff', axis: '#e0f0ff' })!
  assert.ok(lowestContrast(faint.date, faint.bg) >= TEXT_CONTRAST)
  assert.ok(lowestContrast(faint.axis, faint.bg) >= GRAPHIC_CONTRAST)
  assert.equal(faint.title, theme.title)
})

test('按阶段分组：从新到旧，路标插在记录之间，没有记录的阶段也保留', () => {
  const options = {
    items: [item('2025-04-01'), item('2024-08'), item('2019-03-06')],
    stages: [stage('debut', '2019-03-06'), stage('eyes', '2020-06-03'), stage('5am', '2023-08-30')],
    milestones: [
      { date: '2024-09-01', kind: 'live' as const, title: name('a') },
      { date: '2024-07-26', kind: 'single' as const, title: name('b') },
      { date: '2024-06-05', kind: 'single' as const, title: name('c') },
      { date: '2020-06-03', kind: 'album' as const, title: name('d') },
      { date: '2019-03-06', kind: 'single' as const, title: name('e') },
    ],
    hasMore: false,
  }
  const groups = groupTimelineByStage(options)
  assert.deepEqual(outline(groups), [
    '5am: 2025-04-01 *2024-09-01 2024-08 *2024-07-26+2024-06-05',
    'eyes: *2020-06-03',
    'debut: *2019-03-06 2019-03-06',
  ])
  assert.deepEqual(
    groups.map(({ end }) => end),
    [null, '2023-08-30', '2020-06-03'],
  )

  // 还有下一页时，比已加载的最后一条更早的内容先不出现
  assert.deepEqual(
    outline(groupTimelineByStage({ ...options, items: options.items.slice(0, 2), hasMore: true })),
    ['5am: 2025-04-01 *2024-09-01 2024-08'],
  )
  assert.deepEqual(groupTimelineByStage({ ...options, items: [] }), [])
})

test('接口返回的路标：丢掉无效的，补齐语言，从新到旧', () => {
  assert.deepEqual(normalizeTimelineMilestones(undefined), [])
  assert.deepEqual(
    normalizeTimelineMilestones([
      { date: '2020-06-03', kind: 'album', title: { zh: 'eyes', jp: 'eyes' } },
      { date: '2023-11-29', kind: 'live', title: { zh: ' 台北 ', jp: '' }, slug: 'live-taipei' },
      { date: '2022-02-30', kind: 'album', title: name('日期不存在') },
      { date: '2022-02-22', kind: 'book', title: name('不认识的类型') },
      { date: '2022-02-22', kind: 'album', title: {} },
      null,
    ]),
    [
      { date: '2023-11-29', kind: 'live', title: name('台北'), slug: 'live-taipei' },
      { date: '2020-06-03', kind: 'album', title: name('eyes') },
    ],
  )
})

test('天数按日本日期计算', () => {
  assert.equal(japanToday(Date.parse('2026-12-30T14:59:00Z')), '2026-12-30')
  assert.equal(japanToday(Date.parse('2026-12-30T15:00:00Z')), '2026-12-31')
  assert.equal(daysBetween('2019-03-06', '2026-12-30'), 2856)
})
