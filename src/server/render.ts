import { renderToString } from 'vue/server-renderer'

import { createApp } from '@/app'
import { setSsrApiFetch, type SsrApiFetch } from '@/AxiosUtil'
import { cjkFontStylesheetUrl, renderCjkFontLinkTags } from '@/assets/theme/fonts'
import {
  resolvePreferredUrlLang,
  resolveSupportedLang,
  resolveUrlLangFromPath,
} from '@/composables/useLangRoute'
import { getSiteOrigin } from '@/config/api'
import { buildShortLinkTarget } from '@/config/shortLinks'
import { renderSeoTags, toHtmlLang } from '@/server/seo'
import { pageContentMissing, pageDataUnavailable, pageSeoOptions } from '@/server/page-seo'

/**
 * 「组件源码 → 路由分包 CSS 和页面脚本」映射：客户端构建时由 vite.config.js 的
 * route-assets-manifest 从 ssr-manifest 里挑出来写到 dist/route-assets.json，服务端构建时经
 * import.meta.glob 直接内联进 bundle。所以 SSG 预渲染、本地验证（会把 dist/server 复制到临时目录）
 * 和 Pages Function 都不用再读文件；开发或类型检查时文件不存在，得到空对象，不输出任何链接。
 */
const routeAssets: Record<string, string[]> =
  Object.values(
    import.meta.glob<Record<string, string[]>>('/dist/route-assets.json', {
      eager: true,
      import: 'default',
    }),
  )[0] ?? {}

/**
 * 本次渲染实际用到的组件需要的样式表和脚本：
 * - 样式：模板里只链接了入口的 index.css，路由分包样式（布局、菜单、页面的 scoped 样式等）原本要等
 *   JS 加载后才插入，首屏会先出现一段没有样式的菜单和页面。中日文字体表另由 renderCjkFontLinkTags 非阻塞加载。
 * - 脚本：页面分包原本要等入口脚本执行后才开始下载，提前声明可以少等一个网络来回，页面更早可以操作。
 */
function renderRouteAssetTags(modules: Set<string> | undefined): string {
  if (!modules) return ''
  const files = new Set([...modules].flatMap((id) => routeAssets[id] ?? []))
  files.delete(cjkFontStylesheetUrl)

  const styles = [...files].filter((file) => file.endsWith('.css'))
  const scripts = [...files].filter((file) => file.endsWith('.js'))
  return [
    ...styles.map((file) => `<link rel="stylesheet" crossorigin href="${file}">`),
    ...scripts.map((file) => `<link rel="modulepreload" crossorigin href="${file}">`),
  ].join('')
}

interface RenderRequest {
  headers?: Record<string, string | string[] | undefined>
  /** 渲染时直接请求 Worker 的方法，见 worker-api.ts；不传则请求公开端域名 */
  apiFetch?: SsrApiFetch
}

export interface RenderResult {
  appHtml: string
  headTags: string
  /**
   * 路由分包的样式表链接和脚本预加载标签。样式要插在模板里入口样式之后（`</head>` 前），
   * 保持与客户端相同的层叠顺序
   */
  assetTags: string
  initialState: ReturnType<typeof createApp>['state']
  htmlLang: string
  renderMode: 'ssg' | 'ssr' | 'csr'
  status: number
}

export async function render(url: string, request: RenderRequest = {}): Promise<RenderResult> {
  setSsrApiFetch(request.apiFetch)
  const siteOrigin = getSiteOrigin()
  const requestUrl = new URL(url, siteOrigin)
  const shortLinkTarget = buildShortLinkTarget(
    requestUrl.pathname,
    resolvePreferredUrlLang(request.headers),
  )
  const renderUrl = shortLinkTarget ? `${shortLinkTarget}${requestUrl.search}` : url
  const requestLang = resolveSupportedLang(
    resolveUrlLangFromPath(new URL(renderUrl, siteOrigin).pathname),
  )
  const { app, router, state } = createApp({
    initialState: {
      lang: requestLang,
    },
    requestHeaders: request.headers,
    currentPath: requestUrl.pathname,
  })

  await router.push(renderUrl)
  await router.isReady()

  const currentRoute = router.currentRoute.value
  const leafRoute = currentRoute.matched[currentRoute.matched.length - 1]
  const matchedSeoKey = leafRoute?.meta?.seoKey
  const renderMode = leafRoute?.meta?.renderMode ?? 'csr'
  const ssrContext: { modules?: Set<string> } = {}
  const appHtml = renderMode === 'csr' ? '' : await renderToString(app, ssrContext)

  return {
    appHtml,
    headTags:
      renderSeoTags(matchedSeoKey, state.lang, {
        ...pageSeoOptions(currentRoute.fullPath, state),
      }) + renderCjkFontLinkTags(),
    assetTags: renderRouteAssetTags(ssrContext.modules),
    initialState: state,
    htmlLang: toHtmlLang(state.lang),
    renderMode,
    status:
      currentRoute.matched.length === 0 ||
      currentRoute.name === 'notFound' ||
      pageContentMissing(currentRoute.path, state)
        ? 404
        : pageDataUnavailable(currentRoute.path, state)
          ? 503
          : 200,
  }
}
