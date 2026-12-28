/**
 * 公告栏内容的筛选规则：哪些公告、日程、新闻要显示，哪些公告还没看过。
 * 都是纯函数，「今天」由调用方传入，便于测试。
 */

export type BulletinLang = 'zh' | 'ja'
export type BulletinNoticeCategory = 'update' | 'event' | 'maintenance'

type LocalizedText = Record<BulletinLang, string>

/** 服务端 /api/milet/bulletin 的返回；某一类读取失败时为 null */
export type BulletinPayload = {
  notices: Array<{
    id: number
    category: BulletinNoticeCategory
    title: LocalizedText
    link: string
  }> | null
  schedule: Array<{
    id: string
    date: string
    title: LocalizedText
    city: string
    venue: string
    liveSlug: string
  }> | null
  news: BulletinNews[] | null
}

export type BulletinNotice = {
  id: number
  category: BulletinNoticeCategory
  title: string
  /** 站内为带语言前缀的路径，外部为完整地址，没有链接时为空 */
  link: string
  external: boolean
}

export type BulletinEvent = {
  id: string
  date: string
  title: string
  /** 城市 · 会场；时间线条目为空 */
  place: string
  /** 演出档案的 slug；为空时链接到时间线 */
  liveSlug: string
  /** 距离今天的天数，0 为今天 */
  inDays: number
}

export type BulletinNews = {
  id: string | number
  title: string
  url: string
  publishDate: string
  sourceHost: string
  lang?: string
}

const NOTICE_LIMIT = 2
const UPCOMING_LIMIT = 3
const RECENT_NEWS_LIMIT = 2
/** 公告栏只放最近的新闻；更早的留在新闻页和首页 On Air */
const RECENT_NEWS_DAYS = 30

export function localDateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function daysBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000
}

export function pickNotices(payload: BulletinPayload['notices'], lang: BulletinLang) {
  return (payload ?? [])
    .filter((notice) => notice.title[lang])
    .slice(0, NOTICE_LIMIT)
    .map(({ id, category, title, link }): BulletinNotice => {
      const internal = /^\/(?![/\\])/.test(link)
      const external = /^https?:\/\//i.test(link)
      return {
        id,
        category,
        title: title[lang],
        link: internal ? `/${lang}${link}` : external ? link : '',
        external,
      }
    })
}

/** 服务端多给了一天，这里按访客当地的日期去掉已经过去的 */
export function pickUpcoming(
  payload: BulletinPayload['schedule'],
  lang: BulletinLang,
  today: string,
) {
  if (!today) return []
  return (payload ?? [])
    .filter((event) => event.title[lang] && event.date >= today)
    .slice(0, UPCOMING_LIMIT)
    .map(
      (event): BulletinEvent => ({
        id: event.id,
        date: event.date,
        title: event.title[lang],
        place: [event.city, event.venue].filter(Boolean).join(' · '),
        liveSlug: event.liveSlug,
        inDays: daysBetween(today, event.date),
      }),
    )
}

export function cleanNews(payload: BulletinPayload['news']) {
  return (payload ?? [])
    .filter((item) => /^https?:\/\//i.test(item.url) && item.title)
    .map((item) => ({ ...item, sourceHost: (item.sourceHost || '').replace(/^www\./, '') }))
}

export function pickRecentNews(news: BulletinNews[], today: string) {
  return news
    .filter((item) => item.publishDate && daysBetween(item.publishDate, today) <= RECENT_NEWS_DAYS)
    .slice(0, RECENT_NEWS_LIMIT)
}

/** 日期显示：今年的省略年份 */
export function dateLabel(date: string, today: string) {
  return (date.slice(0, 4) === today.slice(0, 4) ? date.slice(5) : date).replace(/-/g, '.')
}

export function hasUnreadNotice(notices: BulletinNotice[], readIds: number[]) {
  return notices.some((notice) => !readIds.includes(notice.id))
}

/** 公告栏平时收着时，只为没看过、也没自动展开过的公告自动展开；访客手动收起过就不再打扰 */
export function shouldPeekNotices(
  notices: BulletinNotice[],
  prefs: { collapsed?: boolean; read?: number[]; shown?: number[] },
) {
  return (
    !prefs.collapsed && hasUnreadNotice(notices, [...(prefs.read ?? []), ...(prefs.shown ?? [])])
  )
}

/**
 * 把公告编号加入已读或已展示的记录。只保留还在展示的编号（含另一种语言的），记录不会越积越多。
 * 没有变化时返回原数组。
 */
export function recordNoticeIds(
  ids: number[],
  added: BulletinNotice[],
  payload: BulletinPayload['notices'],
) {
  if (!hasUnreadNotice(added, ids)) return ids
  const active = new Set((payload ?? []).map((notice) => notice.id))
  return [...new Set([...ids, ...added.map((notice) => notice.id)])].filter((id) => active.has(id))
}
