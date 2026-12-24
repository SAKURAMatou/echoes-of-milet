import { inject, type InjectionKey } from 'vue'
import type {
  GalleryPageData,
  NewsPageData,
  ReleasePageData,
  TimelinePageData,
} from './publicPageData'

import type { AnniversaryApiPayload } from '@/composables/miletAnniversary'
import type { PublicArticleDetail, RelatedArticleSummary } from '@/composables/articleType'
import type { PilgrimageSsrPayload } from '@/composables/miletPilgrimage'
import type { LiveEventDetailPayload, LiveEventListResponse } from '@/composables/liveArchive'

export interface CachedPayload<T> {
  key: string
  payload: T
}

export interface AppState {
  miletGalleryPageData: CachedPayload<GalleryPageData> | null
  miletNewsPageData: CachedPayload<NewsPageData> | null
  miletReleasePageData: Record<string, ReleasePageData>
  miletTimelineData: TimelinePageData | null
  lang: SupportedLang
  miletHomeData: Record<string, any> | null
  miletHomeDataFetchedAt: number
  miletArticleError: CachedPayload<string> | null
  miletArticleData: PublicArticleDetail | null
  miletArticleListData: CachedPayload<{ items: RelatedArticleSummary[]; error?: string }> | null
  miletAnniversaryData: CachedPayload<AnniversaryApiPayload> | null
  miletPilgrimageData: PilgrimageSsrPayload | null
  miletLiveListData: CachedPayload<LiveEventListResponse> | null
  miletLiveDetailData: CachedPayload<LiveEventDetailPayload> | null
  miletLivePreviewData: CachedPayload<LiveEventDetailPayload> | null
  /**
   * 服务端取数失败时的提示，按页面各自的缓存 key 记录。有记录时页面返回 503（内容不存在时 404，见 page-seo.ts）。
   * 客户端水合时据此还原同样的错误状态，首屏结构才会和服务端 HTML 一致；
   * 挂载后照常重新请求，开始请求时删除对应记录。
   */
  ssrLoadErrors: Record<string, string>
  miletGalleryListData: CachedPayload<Record<string, any>> | null
}

export const AppStateKey: InjectionKey<AppState> = Symbol('app-state')

export function createInitialState(initialState?: Partial<AppState>): AppState {
  return {
    miletGalleryPageData: initialState?.miletGalleryPageData ?? null,
    miletNewsPageData: initialState?.miletNewsPageData ?? null,
    miletReleasePageData: initialState?.miletReleasePageData ?? {},
    miletTimelineData: initialState?.miletTimelineData ?? null,
    lang: initialState?.lang === 'jp' ? 'jp' : 'zh',
    miletHomeData: initialState?.miletHomeData ?? null,
    miletHomeDataFetchedAt: initialState?.miletHomeDataFetchedAt ?? 0,
    miletArticleData: initialState?.miletArticleData ?? null,
    miletArticleError: initialState?.miletArticleError ?? null,
    miletArticleListData: initialState?.miletArticleListData ?? null,
    miletAnniversaryData: initialState?.miletAnniversaryData ?? null,
    miletPilgrimageData: initialState?.miletPilgrimageData ?? null,
    miletLiveListData: initialState?.miletLiveListData ?? null,
    miletLiveDetailData: initialState?.miletLiveDetailData ?? null,
    miletLivePreviewData: initialState?.miletLivePreviewData ?? null,
    ssrLoadErrors: initialState?.ssrLoadErrors ?? {},
    miletGalleryListData: initialState?.miletGalleryListData ?? null,
  }
}

export function useAppState() {
  const state = inject(AppStateKey)

  if (!state) {
    throw new Error('App state is not available')
  }

  return state
}
