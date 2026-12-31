import type { PublicTimelineItem } from '@/composables/publicPageData'
import {
  isTimelineSceneId,
  TIMELINE_SCENE_THEMES,
  type TimelineSceneId,
} from '@/config/timelineScenes'
import { HEX_COLOR_RE, lowestContrast } from './stageColor'

/** 一个阶段的配色。底色从上到下三段；日期和标题直接压在底色上，轴线是图形 */
export interface TimelineStageTheme {
  mode: 'light' | 'dark'
  bg: [string, string, string]
  axis: string
  date: string
  title: string
}

export interface TimelineStage {
  id: string
  /** YYYY-MM-DD；结束日期就是下一个阶段的开始日期，不单独保存 */
  start: string
  title: Record<SupportedLang, string>
  /** 背景场景；为空时只显示底色渐变 */
  scene: TimelineSceneId | null
  theme: TimelineStageTheme
}

/** 时间线记录之外的路标：站内已有的作品和演出，由接口整理好，已经去掉时间线写过的 */
export interface TimelineMilestone {
  date: string
  kind: 'album' | 'single' | 'video' | 'live'
  title: Record<SupportedLang, string>
  /** 演出档案的 slug */
  slug?: string
}

const MILESTONE_KINDS: readonly unknown[] = ['album', 'single', 'video', 'live']

export type TimelineStageEntry =
  | { kind: 'item'; item: PublicTimelineItem; index: number }
  | { kind: 'milestones'; key: string; milestones: TimelineMilestone[] }

export interface TimelineStageGroup {
  stage: TimelineStage
  /** 下一个阶段的开始日期；最新的阶段为空 */
  end: string | null
  entries: TimelineStageEntry[]
}

/** 正文要求的最低对比度（WCAG AA）与图形要求的最低对比度 */
export const TEXT_CONTRAST = 4.5
export const GRAPHIC_CONTRAST = 3

/** 没有阶段或配色无效时使用，与改版前的时间线底色一致 */
export const DEFAULT_STAGE_THEME: TimelineStageTheme = {
  mode: 'light',
  bg: ['#f7fcff', '#ebf8ff', '#cfe8f7'],
  axis: '#317f8d',
  date: '#2f5f88',
  title: '#143d63',
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const isHex = (value: unknown): value is string =>
  typeof value === 'string' && HEX_COLOR_RE.test(value)

/**
 * 服务端下发的配色会写进 style，只接受 #rrggbb。
 * 文字或轴线在自己的底色上看不清时换成深色 / 浅色，配置写错也不会让日期消失。
 */
export function normalizeStageTheme(input: unknown): TimelineStageTheme | null {
  if (!isRecord(input) || !Array.isArray(input.bg)) return null
  const { mode, bg, axis, date, title } = input
  if (bg.length !== 3 || !bg.every(isHex) || !isHex(axis) || !isHex(date) || !isHex(title)) {
    return null
  }
  if (mode !== 'light' && mode !== 'dark') return null

  const backgrounds = bg as [string, string, string]
  const fallback = mode === 'dark' ? '#ffffff' : '#1a2c50'
  const readable = (color: string, minimum: number) =>
    lowestContrast(color, backgrounds) >= minimum ? color : fallback
  return {
    mode,
    bg: backgrounds,
    axis: readable(axis, GRAPHIC_CONTRAST),
    date: readable(date, TEXT_CONTRAST),
    title: readable(title, TEXT_CONTRAST),
  }
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value)
}

function localizedTitle(input: Record<string, unknown>): Record<SupportedLang, string> | null {
  const zh = typeof input.zh === 'string' ? input.zh.trim() : ''
  const jp = typeof input.jp === 'string' ? input.jp.trim() : ''
  return zh || jp ? { zh: zh || jp, jp: jp || zh } : null
}

/** 校验服务端下发的阶段列表，按开始日期从早到晚排列；没有可用的阶段时返回 null，由内置配置兜底 */
export function normalizeTimelineStages(input: unknown): TimelineStage[] | null {
  if (!Array.isArray(input)) return null
  const stages = new Map<string, TimelineStage>()

  for (const raw of input) {
    if (!isRecord(raw) || !isCalendarDate(raw.start) || !isRecord(raw.title)) continue
    // id 会用在锚点里
    if (typeof raw.id !== 'string' || !/^[\w.-]{1,64}$/.test(raw.id)) continue
    const title = localizedTitle(raw.title)
    if (!title) continue
    // 服务端可能先配了公开端还没有的场景，这时退回底色渐变
    const scene = isTimelineSceneId(raw.scene) ? raw.scene : null
    stages.set(raw.id, {
      id: raw.id,
      start: raw.start,
      title,
      scene,
      // 没有单独配色时使用场景配套的颜色
      theme:
        normalizeStageTheme(raw.theme) ??
        (scene ? TIMELINE_SCENE_THEMES[scene] : DEFAULT_STAGE_THEME),
    })
  }

  if (!stages.size) return null
  return [...stages.values()].sort((a, b) => a.start.localeCompare(b.start))
}

/** 校验接口返回的路标，从新到旧排列；没有返回时是空列表，时间线照常显示 */
export function normalizeTimelineMilestones(input: unknown): TimelineMilestone[] {
  if (!Array.isArray(input)) return []
  const milestones: TimelineMilestone[] = []
  for (const raw of input) {
    if (!isRecord(raw) || !isCalendarDate(raw.date) || !isRecord(raw.title)) continue
    const title = localizedTitle(raw.title)
    if (!title || !MILESTONE_KINDS.includes(raw.kind)) continue
    milestones.push({
      date: raw.date,
      kind: raw.kind as TimelineMilestone['kind'],
      title,
      ...(typeof raw.slug === 'string' && raw.slug ? { slug: raw.slug } : {}),
    })
  }
  return milestones.sort((a, b) => b.date.localeCompare(a.date))
}

/** 时间线允许只写到年或月（例如 2024-08），比较时按当月 1 日 */
export function comparableDate(value: string) {
  const [year = '', month = '01', day = '01'] = value.trim().slice(0, 10).split('-')
  return `${year}-${month}-${day}`
}

/** 日期所在的阶段；早于第一个阶段的归入第一个 */
function stageIndexOf(stages: readonly TimelineStage[], date: string) {
  let index = 0
  stages.forEach((stage, position) => {
    if (stage.start <= date) index = position
  })
  return index
}

/**
 * 把从新到旧的记录和路标按阶段分组，结果也从新到旧。
 * 还有下一页时，比已加载的最后一条更早的阶段和路标先不输出，避免之后的记录插到它们前面。
 */
export function groupTimelineByStage(options: {
  items: readonly PublicTimelineItem[]
  stages: readonly TimelineStage[]
  milestones: readonly TimelineMilestone[]
  hasMore: boolean
}): TimelineStageGroup[] {
  const { items, stages, milestones, hasMore } = options
  if (!items.length || !stages.length) return []

  const itemDates = items.map((item) => comparableDate(item.event_date))
  const loadedUntil = itemDates.reduce((oldest, date) => (date < oldest ? date : oldest))
  const oldestStage = hasMore ? stageIndexOf(stages, loadedUntil) : 0

  type Dated = { date: string; order: number } & (
    | { item: PublicTimelineItem; index: number }
    | { milestone: TimelineMilestone }
  )
  const buckets: Dated[][] = stages.map(() => [])
  milestones.forEach((milestone, order) => {
    if (hasMore && milestone.date < loadedUntil) return
    buckets[stageIndexOf(stages, milestone.date)].push({ date: milestone.date, order, milestone })
  })
  // 同一天时记录排在路标后面（更靠近起点），出道那条因此始终是最后一条
  items.forEach((item, index) => {
    const date = itemDates[index]
    buckets[stageIndexOf(stages, date)].push({
      date,
      order: milestones.length + index,
      item,
      index,
    })
  })

  const groups: TimelineStageGroup[] = []
  for (let position = stages.length - 1; position >= oldestStage; position -= 1) {
    const stage = stages[position]
    const entries: TimelineStageEntry[] = []
    buckets[position].sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order)
    for (const entry of buckets[position]) {
      if ('item' in entry) {
        entries.push({ kind: 'item', item: entry.item, index: entry.index })
        continue
      }
      const previous = entries[entries.length - 1]
      if (previous?.kind === 'milestones') previous.milestones.push(entry.milestone)
      else {
        entries.push({
          kind: 'milestones',
          key: `${stage.id}-${entry.milestone.date}`,
          milestones: [entry.milestone],
        })
      }
    }
    groups.push({ stage, end: stages[position + 1]?.start ?? null, entries })
  }
  return groups
}

/** 页面根节点上的 CSS 变量，文字、轴线和卡片都从这里取色 */
export function stageThemeVars(theme: TimelineStageTheme): Record<string, string> {
  return {
    '--tl-bg': theme.bg[1],
    '--tl-axis': theme.axis,
    '--tl-date': theme.date,
    '--tl-title': theme.title,
    // 文字边缘的柔光，压在车道线、树影上时不会发花
    '--tl-halo': theme.mode === 'dark' ? 'rgba(6, 10, 18, 0.72)' : 'rgba(255, 255, 255, 0.78)',
    '--tl-card': theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(255, 255, 255, 0.82)',
  }
}

export const stageBackground = ({ bg }: TimelineStageTheme) =>
  `linear-gradient(165deg, ${bg[0]} 0%, ${bg[1]} 48%, ${bg[2]} 100%)`

/** 白底上代表这个阶段的颜色：深色主题的轴线是亮色，放在白底上看不清，改用底色 */
export const stageSwatch = (theme: TimelineStageTheme) =>
  theme.mode === 'dark' ? theme.bg[1] : theme.axis

/** 内容区以外的墙面颜色。侧栏、页头的文字是深色的，所以深色阶段只取一层浅影 */
export const stageWallTint = (theme: TimelineStageTheme) =>
  theme.mode === 'dark' ? `color-mix(in oklab, ${theme.bg[1]} 34%, white)` : theme.bg[2]

const DAY_MS = 24 * 60 * 60 * 1000

/** 按日本时间的今天，服务端和访客所在时区不同也得到同一天 */
export const japanToday = (now = Date.now()) =>
  new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)

/** 历程线上每段的宽度：按时长开方压缩，几个月的阶段也看得见 */
export function stageWeights(stages: readonly TimelineStage[], today: string) {
  return stages.map((stage, index) => {
    const end = stages[index + 1]?.start ?? today
    return Math.sqrt(Math.max(30, daysBetween(stage.start, end)) / 30)
  })
}
