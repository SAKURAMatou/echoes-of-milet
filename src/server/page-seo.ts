import { getLocalizedBranch } from '@/composables/miletPilgrimage'
import type { PilgrimageSeoSpot } from './seo'
import type { AppState } from '@/composables/useAppState'
import { liveEventDetailCacheKey, livePreviewCacheKey } from '@/composables/liveArchive'
import { stripLangPrefix } from '@/composables/useLangRoute'
import { apiRoutes } from '@/config/api'
import { renderSeoTags, type RenderSeoOptions, type SeoKey } from './seo'

function collectPilgrimageSeoSpots(state: AppState): PilgrimageSeoSpot[] {
  const payload = state.miletPilgrimageData
  const localizedTree = getLocalizedBranch(payload?.regionTree, state.lang)
  const regionSpots =
    localizedTree?.cities.flatMap((city) =>
      city.districts.flatMap((district) => district.spots || []),
    ) || []
  const localizedSpotList =
    regionSpots.length > 0
      ? regionSpots
      : Object.values(payload?.spotsByDistrictId || {}).flatMap(
          (spotListPayload) => getLocalizedBranch(spotListPayload, state.lang)?.spots || [],
        )

  return localizedSpotList.map((spot) => {
    const localizedDetail = getLocalizedBranch(payload?.spotDetailsBySpotId[spot.id], state.lang)
    const detail = localizedDetail?.spot
    return {
      id: spot.id,
      title: detail?.title || spot.title,
      workTitle: detail?.workTitle || spot.workTitle,
      category: detail?.category || spot.category,
      tags: detail?.tags || spot.tags,
      description: detail?.description,
      displayLat: detail?.displayLat ?? spot.displayLat,
      displayLng: detail?.displayLng ?? spot.displayLng,
      coverImageUrl: detail?.coverImageUrl || spot.coverImageUrl,
    }
  })
}

/** Only use data belonging to this route; previous SPA pages may still be cached. */
export function pageSeoOptions(path: string, state: AppState): RenderSeoOptions {
  const url = new URL(path, 'https://seo.invalid')
  const pathname = stripLangPrefix(url.pathname).replace(/\/$/, '') || '/'
  const lang = url.pathname.startsWith('/ja/') || url.pathname === '/ja' ? 'ja' : 'zh'
  const slug = decodeURIComponent(pathname.split('/').pop() || '')
  const article =
    pathname.startsWith('/milet/articles/') &&
    state.miletArticleData?.slug === slug &&
    state.miletArticleData.requestedLang === lang
      ? state.miletArticleData
      : null
  const live =
    pathname.startsWith('/milet/live/') &&
    state.miletLiveDetailData?.key === liveEventDetailCacheKey(slug, lang)
      ? state.miletLiveDetailData.payload
      : null
  const preview =
    pathname.startsWith('/milet/live-preview/') &&
    state.miletLivePreviewData?.key ===
      livePreviewCacheKey(slug, url.searchParams.get('token') || '', lang)
      ? state.miletLivePreviewData.payload
      : null
  const gallery =
    pathname.startsWith('/milet/galleryDetail/') && state.miletGalleryPageData?.key === slug
      ? state.miletGalleryPageData.payload
      : null
  const list = state.miletGalleryListData?.payload
  const album = gallery
    ? gallery.album ||
      [...(list?.topAlbums || []), ...(list?.normalAlbums || [])].find(
        (item) => item.galleryId === slug,
      )
    : null
  const descriptions = album?.description || []
  const description =
    descriptions.find((item) => item.lang === (lang === 'ja' ? 'ja-JP' : 'zh-CN')) ||
    descriptions[0]
  return {
    path: url.pathname,
    article,
    liveDetail: preview || live,
    pilgrimageSpots:
      pathname === '/milet/pilgrimage' ? collectPilgrimageSeoSpots(state) : undefined,
    galleryImages: gallery?.images,
    galleryTitle: description?.title,
    galleryDescription: description?.description,
  }
}

/** 接口明确表示内容不存在：404 是没有这条记录，400 / 411 是路径参数格式不对 */
const MISSING_CONTENT_ERROR = /status code (?:400|404|411)$/

/** 详情页对应的内容不存在，页面应返回 404；取数的其他失败见 pageDataUnavailable */
export function pageContentMissing(path: string, state: AppState) {
  const pathname = stripLangPrefix(path.split('?')[0] || '/').replace(/\/$/, '')
  const matched = pathname.match(/^\/milet\/(galleryDetail|live|articles|anniversary)\/([^/]+)$/)
  if (!matched) return false

  const [, page, rawId] = matched
  const id = decodeURIComponent(rawId)
  const lang = path.startsWith('/ja/') ? 'ja' : 'zh'
  let error: string | undefined
  if (page === 'galleryDetail') {
    if (state.miletGalleryPageData?.key === id) error = state.miletGalleryPageData.payload.error
  } else if (page === 'articles') {
    if (state.miletArticleError?.key === `${lang}:${id}`) error = state.miletArticleError.payload
  } else if (page === 'live') {
    error = state.ssrLoadErrors[liveEventDetailCacheKey(id, lang)]
  } else {
    error = state.ssrLoadErrors[`${apiRoutes.miletAnniversary}/${id}`]
  }
  return MISSING_CONTENT_ERROR.test(error || '')
}

/**
 * 页面取数失败、只能显示错误提示时应返回 503，避免搜索引擎把错误页当成正常内容收录。
 * 内容不存在（404）要先用 pageContentMissing 判断；有本地内容可显示的页面不算失败。
 */
export function pageDataUnavailable(path: string, state: AppState) {
  const pathname = stripLangPrefix(path.split('?')[0] || '/').replace(/\/$/, '')
  const lang = path.startsWith('/ja/') ? 'jp' : 'zh'
  // 预览链接不收录，失效时维持 200，只显示提示
  if (pathname.startsWith('/milet/live-preview/')) return false
  // ssrLoadErrors 每次请求都是新的，有记录就说明当前页面取数失败；新页面照此记录即可，不用在这里登记
  if (Object.keys(state.ssrLoadErrors).length > 0) return true
  if (pathname === '/milet/articles') return Boolean(state.miletArticleListData?.payload.error)
  if (pathname === '/milet/news') {
    return state.miletNewsPageData?.key === lang && Boolean(state.miletNewsPageData.payload.error)
  }
  if (pathname === '/milet/release') {
    return [1, 2, 3].some((type) => Boolean(state.miletReleasePageData[`${lang}:${type}`]?.error))
  }
  if (/^\/milet\/articles\/[^/]+$/.test(pathname)) return Boolean(state.miletArticleError)
  const galleryId = pathname.match(/^\/milet\/galleryDetail\/([^/]+)$/)?.[1]
  return Boolean(
    galleryId &&
      state.miletGalleryPageData?.key === galleryId &&
      state.miletGalleryPageData.payload.error,
  )
}

export function renderPageSeo(seoKey: SeoKey | undefined, path: string, state: AppState) {
  const lang = path === '/ja' || path.startsWith('/ja/') || path.startsWith('/ja?') ? 'jp' : 'zh'
  return renderSeoTags(seoKey, lang, pageSeoOptions(path, state))
}
