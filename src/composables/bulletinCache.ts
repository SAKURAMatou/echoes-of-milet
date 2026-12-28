import type { BulletinPayload } from '@/composables/bulletinContent'

/**
 * 公告栏数据在本机的短期缓存，让直接打开链接、新标签页等整页加载不必每次请求接口。
 * 站内跳转不经过这里，用的是 useMiletBulletin 的内存数据。
 */

/** 接口返回结构变化时改版本号，避免读到旧结构 */
const CACHE_KEY = 'eom:bulletin-data:v1'
export const BULLETIN_CACHE_TTL_MS = 10 * 60 * 1000

export type CachedBulletin = { at: number; data: BulletinPayload }

function isComplete(data: unknown): data is BulletinPayload {
  const payload = data as BulletinPayload | null | undefined
  return [payload?.notices, payload?.schedule, payload?.news].every(Array.isArray)
}

/** 没有缓存、已过期、内容损坏或本机时间被调回过去时返回 null */
export function readBulletinCache(now: number): CachedBulletin | null {
  try {
    const cached = JSON.parse(
      window.localStorage.getItem(CACHE_KEY) || 'null',
    ) as CachedBulletin | null
    if (!cached || !isComplete(cached.data)) return null
    const age = now - cached.at
    return age >= 0 && age < BULLETIN_CACHE_TTL_MS ? { at: cached.at, data: cached.data } : null
  } catch {
    return null
  }
}

/** 有一类读取失败（null）时不缓存，下次打开页面重新请求 */
export function writeBulletinCache(data: BulletinPayload, now: number) {
  if (!isComplete(data)) return
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ at: now, data }))
  } catch {
    // 隐私模式等无法写入时，每次打开页面都请求
  }
}

/** 当前页面是否由刷新打开。刷新表示想看最新内容，不使用本机缓存 */
export function openedByReload() {
  const [entry] = window.performance?.getEntriesByType?.('navigation') ?? []
  return (entry as PerformanceNavigationTiming | undefined)?.type === 'reload'
}
