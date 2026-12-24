import { createMemoryHistory, createRouter } from 'vue-router'

import axiosInstance, { setSsrApiFetch, type SsrApiFetch } from '@/AxiosUtil'
import type { RelatedArticleSummary } from '@/composables/articleType'
import { liveEventListUrl } from '@/composables/liveArchive'
import { apiRoutes } from '@/config/api'
import { routes } from '@/router/routes'
import { createLocalizedUrl, localizedAlternates } from './seo'

interface SitemapPage {
  /** 不带语言前缀的路径 */
  path: string
  /** 真正有内容的语言版本；不写表示中日文都有 */
  langs?: SupportedLang[]
  updatedAt?: string | null
}

interface PagedList<T> {
  items: T[]
  totalPages: number
}

/** 接口偶尔会以 200 返回空结果或错误信息，不检查就会漏掉整类页面 */
function requireList<T>(value: T[] | undefined, source: string): T[] {
  if (!Array.isArray(value)) throw new Error(`Sitemap source is invalid: ${source}`)
  return value
}

async function loadAllPages<T>(loadPage: (page: number) => Promise<PagedList<T>>) {
  const first = await loadPage(1)
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => loadPage(index + 2)),
  )
  return [first, ...rest].flatMap(({ items }) => items)
}

/**
 * 没有路径参数的页面直接从路由表取，新增页面不用另外登记。
 * CSR 页面的 HTML 没有正文，不主动提交给搜索引擎；改成 SSR 后会自动加入。
 */
function listFixedPages(): SitemapPage[] {
  return createRouter({ history: createMemoryHistory(), routes })
    .getRoutes()
    .filter(
      ({ meta }) => meta.seoKey && meta.seoKey !== 'notFound' && (meta.renderMode ?? 'csr') !== 'csr',
    )
    .map(({ path }) => ({ path: path.replace(/^\/:lang\([^)]*\)/, '') || '/' }))
    .filter(({ path }) => !path.includes(':'))
    .sort((a, b) => a.path.localeCompare(b.path))
}

async function listAlbumPages(): Promise<SitemapPage[]> {
  const loadAlbums = (pinned: 0 | 1) =>
    loadAllPages(async (page) => {
      const url = `${apiRoutes.miletGallery}/${pinned}/${page}`
      const response = await axiosInstance.get<{
        data?: { galleryId: string; updatedAt?: string }[]
        maxPage?: number
      }>(url)
      const items = requireList(response.data, url)
      // 相册接口查询失败时也返回 200 和空列表；普通相册不可能一页都没有
      if (!pinned && !items.length) throw new Error(`Sitemap source is empty: ${url}`)
      return { items, totalPages: response.maxPage || 1 }
    })

  const albums = (await Promise.all([loadAlbums(1), loadAlbums(0)])).flat()
  return albums.map(({ galleryId, updatedAt }) => ({
    path: `/milet/galleryDetail/${encodeURIComponent(galleryId)}`,
    updatedAt,
  }))
}

async function listLivePages(): Promise<SitemapPage[]> {
  const events = await loadAllPages(async (page) => {
    const url = liveEventListUrl({ lang: 'zh', page, pageSize: 50 })
    const response = await axiosInstance.get<{
      items?: { slug: string; updatedAt?: string }[]
      totalPages?: number
    }>(url)
    return { items: requireList(response.items, url), totalPages: response.totalPages || 1 }
  })
  return events.map(({ slug, updatedAt }) => ({
    path: `/milet/live/${encodeURIComponent(slug)}`,
    updatedAt,
  }))
}

/**
 * 文章没有对应译文时，接口会返回默认语言的内容，那个地址的规范网址指向默认语言的页面。
 * 所以只收录内容语言和请求语言一致的地址。
 */
async function listArticlePages(): Promise<SitemapPage[]> {
  const pages = new Map<string, SitemapPage & { langs: SupportedLang[] }>()
  const languages = [
    ['zh', 'zh'],
    ['ja', 'jp'],
  ] as const
  const lists = await Promise.all(
    languages.map(async ([urlLang]) => {
      const url = `${apiRoutes.miletArticle}${urlLang}`
      const response = await axiosInstance.get<{ items?: RelatedArticleSummary[] }>(url)
      return requireList(response.items, url)
    }),
  )

  languages.forEach(([urlLang, lang], index) => {
    for (const article of lists[index]) {
      if (article.lang !== urlLang) continue
      const path = `/milet/articles/${encodeURIComponent(article.slug)}`
      const page = pages.get(path) ?? { path, langs: [], updatedAt: article.updatedAt }
      page.langs.push(lang)
      pages.set(path, page)
    }
  })
  return [...pages.values()]
}

async function listAnniversaryPages(): Promise<SitemapPage[]> {
  const url = apiRoutes.miletAnniversary
  const response = await axiosInstance.get<{ data?: { recordYears?: number[] } }>(url)
  return requireList(response.data?.recordYears, url).map((year) => ({
    path: `/milet/anniversary/${year}`,
  }))
}

function renderPage({ path, langs = ['zh', 'jp'], updatedAt }: SitemapPage) {
  const modified = Date.parse(updatedAt || '')
  const details = [
    Number.isNaN(modified) ? '' : `<lastmod>${new Date(modified).toISOString()}</lastmod>`,
    // 只有一种语言时没有可以互相指向的版本，与页面标签的规则一致
    ...(langs.length > 1 ? localizedAlternates(path) : []).map(
      ({ hreflang, href }) =>
        `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}" />`,
    ),
  ].filter(Boolean)

  return langs.map((lang) =>
    [
      '  <url>',
      `    <loc>${createLocalizedUrl(path, lang)}</loc>`,
      ...details.map((detail) => `    ${detail}`),
      '  </url>',
    ].join('\n'),
  )
}

/**
 * 按路由表和已发布内容生成 sitemap.xml。
 * 任何一类内容取不到就抛错，由调用方返回 503：搜索引擎会稍后重试，不会拿到缺了一大块的列表。
 */
export async function renderSitemap(apiFetch?: SsrApiFetch): Promise<string> {
  setSsrApiFetch(apiFetch)
  const contentPages = await Promise.all([
    listAnniversaryPages(),
    listLivePages(),
    listArticlePages(),
    listAlbumPages(),
  ])
  // 翻页期间有新内容发布时，同一条可能出现在相邻两页
  const pages = new Map([...listFixedPages(), ...contentPages.flat()].map((page) => [page.path, page]))

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...[...pages.values()].flatMap(renderPage),
    '</urlset>',
    '',
  ].join('\n')
}
