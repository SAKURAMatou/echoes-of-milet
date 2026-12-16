import { computed, ref, type Ref } from 'vue'

import axiosInstance from '@/AxiosUtil'
import { apiRoutes } from '@/config/api'

/**
 * 公告栏数据：最近的几条未来日程（时间线）+ 最新几条新闻。首页的 On Air 也用这份数据。
 *
 * - 只复用现有接口，不新增服务端路由；以后有聚合接口时只需替换 fetch 部分。
 * - 「下一条日程」依赖今天的日期，所以只在浏览器端加载（load 由组件在 onMounted 之后调用），
 *   SSR 不会读写这里的状态。
 */

export type BulletinNews = {
  id: string
  title: string
  url: string
  publishDate: string
  sourceHost: string
  lang?: string
}

export type BulletinEvent = {
  id: string
  date: string
  title: string
}

type TimelineRow = {
  timeline_id?: string | number
  event_date?: string
  timeline_title?: string
}

type TimelinePageResponse = {
  data?: {
    data?: { zh?: TimelineRow[]; jp?: TimelineRow[] }
    hasMore?: boolean
  }
}

type NewsResponse = {
  success?: boolean
  items?: Array<{
    id?: string | number
    title?: string
    url?: string
    publishDate?: string
    sourceHost?: string
    lang?: string
  }>
}

const NEWS_LIMIT = 3
/** 保留最近的几条未来日程：公告栏只用第一条，首页 On Air 显示全部 */
const UPCOMING_LIMIT = 3
/** 时间线按日期倒序分页；第一页全是未来日程时再往后翻，最多翻这么多页 */
const MAX_TIMELINE_PAGES = 3
const CACHE_TTL_MS = 10 * 60 * 1000
/** 7 天内有日程时，在收起状态的入口上显示提示点 */
const SOON_DAYS = 7

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}/

const news = ref<BulletinNews[]>([])
const upcoming = ref<{ zh: BulletinEvent[]; jp: BulletinEvent[] }>({ zh: [], jp: [] })
const todayKey = ref('')
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')

let loadedAt = 0
let inflight: Promise<void> | null = null

function localDateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function dayNumber(dateKey: string) {
  const [year, month, day] = dateKey.slice(0, 10).split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

function toEvent(row: TimelineRow): BulletinEvent | null {
  const date = String(row.event_date || '')
  const title = String(row.timeline_title || '').trim()
  if (!DATE_PATTERN.test(date) || !title) return null
  return { id: String(row.timeline_id ?? `${date}-${title}`), date: date.slice(0, 10), title }
}

function nearestUpcoming(rows: TimelineRow[], today: string) {
  return rows
    .map(toEvent)
    .filter((event): event is BulletinEvent => event !== null && event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, UPCOMING_LIMIT)
}

async function fetchTimeline(today: string) {
  const rows: { zh: TimelineRow[]; jp: TimelineRow[] } = { zh: [], jp: [] }
  for (let page = 1; page <= MAX_TIMELINE_PAGES; page += 1) {
    const response = await axiosInstance.get<TimelinePageResponse>(
      `${apiRoutes.miletTimeline}/${page}`,
    )
    const data = response?.data?.data
    const zh = Array.isArray(data?.zh) ? data.zh : []
    const jp = Array.isArray(data?.jp) ? data.jp : []
    rows.zh.push(...zh)
    rows.jp.push(...jp)

    // 倒序分页：这一页最早的日期已经早于今天，后面的页不会再有未来日程
    const oldest = [...zh, ...jp]
      .map((row) => String(row.event_date || ''))
      .filter((date) => DATE_PATTERN.test(date))
      .sort()[0]
    if (!response?.data?.hasMore || !oldest || oldest < today) break
  }
  return { zh: nearestUpcoming(rows.zh, today), jp: nearestUpcoming(rows.jp, today) }
}

async function fetchNews() {
  const response = await axiosInstance.get<NewsResponse>(apiRoutes.miletNews, {
    params: { page: 1, pageSize: NEWS_LIMIT },
  })
  if (response?.success === false || !Array.isArray(response?.items)) return []
  return response.items
    .filter((item) => /^https?:\/\//i.test(String(item.url || '')) && item.title)
    .slice(0, NEWS_LIMIT)
    .map((item) => ({
      id: String(item.id ?? item.url),
      title: String(item.title).trim(),
      url: String(item.url),
      publishDate: DATE_PATTERN.test(String(item.publishDate || ''))
        ? String(item.publishDate).slice(0, 10)
        : '',
      sourceHost: String(item.sourceHost || '').replace(/^www\./, ''),
      lang: item.lang || undefined,
    }))
}

async function loadBulletin() {
  if (inflight) return inflight
  if (status.value === 'ready' && Date.now() - loadedAt < CACHE_TTL_MS) return

  const today = localDateKey(new Date())
  status.value = 'loading'
  inflight = Promise.allSettled([fetchTimeline(today), fetchNews()])
    .then(([timelineResult, newsResult]) => {
      todayKey.value = today
      if (timelineResult.status === 'fulfilled') upcoming.value = timelineResult.value
      if (newsResult.status === 'fulfilled') news.value = newsResult.value
      const anyLoaded = timelineResult.status === 'fulfilled' || newsResult.status === 'fulfilled'
      status.value = anyLoaded ? 'ready' : 'error'
      loadedAt = Date.now()
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function useMiletBulletin(lang: Ref<string>) {
  const upcomingList = computed(() => upcoming.value[lang.value === 'ja' ? 'jp' : 'zh'])
  const next = computed(() => upcomingList.value[0] ?? null)
  const hasContent = computed(() => Boolean(next.value) || news.value.length > 0)
  /** 距离下一条日程的天数（0 = 今天）；还没加载时为 null */
  const nextInDays = computed(() => {
    if (!next.value || !todayKey.value) return null
    return dayNumber(next.value.date) - dayNumber(todayKey.value)
  })
  const nextIsSoon = computed(() => nextInDays.value !== null && nextInDays.value <= SOON_DAYS)
  const nextInThisYear = computed(
    () => Boolean(next.value) && next.value!.date.slice(0, 4) === todayKey.value.slice(0, 4),
  )

  return {
    news,
    next,
    upcoming: upcomingList,
    nextInDays,
    nextIsSoon,
    nextInThisYear,
    hasContent,
    status,
    load: loadBulletin,
  }
}
