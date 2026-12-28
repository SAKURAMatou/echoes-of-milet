import { computed, ref, shallowRef, type Ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import axiosInstance from '@/AxiosUtil'
import {
  BULLETIN_CACHE_TTL_MS,
  openedByReload,
  readBulletinCache,
  writeBulletinCache,
} from '@/composables/bulletinCache'
import {
  cleanNews,
  localDateKey,
  pickNotices,
  pickRecentNews,
  pickUpcoming,
  type BulletinEvent,
  type BulletinLang,
  type BulletinPayload,
} from '@/composables/bulletinContent'
import { apiRoutes } from '@/config/api'

/**
 * 公告栏数据：站务公告 + 接下来的日程 + 最新新闻。首页的 On Air 也用这份数据。
 *
 * - 服务端一次返回三类内容和两种语言，切换语言不重新请求。
 * - 内存和本机各缓存 10 分钟：站内跳转用内存，直接打开链接和新标签页用本机缓存；刷新页面总是请求最新内容。
 * - 日程和新闻的筛选依赖今天的日期，所以只在浏览器端加载（load 由组件在 onMounted 之后调用），
 *   SSR 不会读写这里的状态。
 */

const content = shallowRef<BulletinPayload>({ notices: null, schedule: null, news: null })
const today = ref('')
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')

let loadedAt = 0
let inflight: Promise<void> | null = null

async function loadBulletin() {
  if (inflight) return inflight
  today.value = localDateKey(new Date())
  if (status.value === 'ready' && Date.now() - loadedAt < BULLETIN_CACHE_TTL_MS) return

  // 只在页面打开后的第一次加载读取本机缓存
  if (status.value === 'idle' && !openedByReload()) {
    const cached = readBulletinCache(Date.now())
    if (cached) {
      content.value = cached.data
      loadedAt = cached.at
      status.value = 'ready'
      return
    }
  }

  status.value = 'loading'
  inflight = axiosInstance
    .get<{ data: BulletinPayload }>(apiRoutes.miletBulletin)
    .then(({ data }) => {
      // 某一类读取失败时保留上一次的内容
      content.value = {
        notices: data.notices ?? content.value.notices,
        schedule: data.schedule ?? content.value.schedule,
        news: data.news ?? content.value.news,
      }
      status.value = 'ready'
      loadedAt = Date.now()
      writeBulletinCache(data, loadedAt)
    })
    .catch(() => {
      status.value = 'error'
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function useMiletBulletin(lang: Ref<BulletinLang>) {
  const notices = computed(() => pickNotices(content.value.notices, lang.value))
  const upcoming = computed(() => pickUpcoming(content.value.schedule, lang.value, today.value))
  const news = computed(() => cleanNews(content.value.news))
  const recentNews = computed(() => pickRecentNews(news.value, today.value))

  return { content, today, notices, upcoming, news, recentNews, status, load: loadBulletin }
}

/** 演出场次进入演出档案，其他日程进入时间线 */
export function bulletinEventRoute(event: BulletinEvent, lang: BulletinLang): RouteLocationRaw {
  return event.liveSlug
    ? { name: 'miletLiveDetail', params: { lang, slug: event.liveSlug } }
    : { name: 'miletTimeLine', params: { lang } }
}
