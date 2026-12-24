import apiProxyConfig from '../api-proxy.config.json'
import renderConfig from '../render.config.json'
import { resolvePreferredUrlLang } from '../src/composables/useLangRoute'
import { buildShortLinkTarget } from '../src/config/shortLinks'
import { injectHtml } from '../src/server/runtime'
import { createWorkerApiFetch } from '../src/server/worker-api'

interface FetcherLike {
  fetch(request: Request): Promise<Response>
}

interface PagesFunctionEnv {
  ASSETS: FetcherLike
  /** 指向 api-worker-production 的 Service Binding；没有配置时 SSR 取数退回公网请求 */
  API_WORKER?: FetcherLike
  MILET_SOURCE_GUARD_TOKEN: string
}

interface FunctionContext {
  request: Request
  env: PagesFunctionEnv
}

const supportedLangs = ['zh', 'ja'] as const
const ssgRoutes = new Set((renderConfig.ssgRoutes || []).flatMap(localizeConfiguredRoute))
const baiduVerificationContent = '3c345798cdedc5cdc0a388e198c65a32'
const baiduVerificationPaths = new Set([
  '/baidu_verify_codeva-HqQ4QBPDlh.html',
  '/baidu_verify_codeva-HqQ4QBPDlh',
])
const allowedApiPrefixes = Object.values(apiProxyConfig.routes) as string[]
const allowedStaticPrefixes = Object.values(apiProxyConfig.staticRoutes) as string[]
const allowedOtherPaths = new Set(
  Object.keys(apiProxyConfig.otherRquests || {}).map((key) => `/other/${key}`),
)
const pagesRuntimeConfig = apiProxyConfig.origins.production
const upstreamOrigin = pagesRuntimeConfig.backend

function normalizeUrl(url = '/') {
  const [pathname] = url.split('?')
  if (!pathname) return '/'
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }
  return pathname
}

function localizeConfiguredRoute(route: string) {
  const cleanPath = normalizeUrl(route)
  if (cleanPath === '/') {
    return supportedLangs.map((lang) => `/${lang}`)
  }

  if (/^\/(?:zh|ja)(?=\/|$)/i.test(cleanPath)) {
    return [cleanPath]
  }

  return supportedLangs.map((lang) => `/${lang}${cleanPath}`)
}

function isAssetRequest(url = '/') {
  return /\.[a-z0-9]+$/i.test(normalizeUrl(url))
}

function isSsgRoute(url = '/') {
  return ssgRoutes.has(normalizeUrl(url))
}

function resolvePreferredLang(request: Request) {
  return resolvePreferredUrlLang({
    cookie: request.headers.get('cookie') ?? undefined,
    'accept-language': request.headers.get('accept-language') ?? undefined,
  })
}

function convertLegacyPath(pathname: string, lang: 'zh' | 'ja') {
  const cleanPath = normalizeUrl(pathname)
  return cleanPath === '/' ? `/${lang}` : `/${lang}${cleanPath}`
}

/**
 * 给请求添加语言前缀的重定向，例如 /about -> /zh/about 或 /ja/about，具体取决于用户的语言偏好
 * @param pathname
 * @param request
 * @returns
 */
function buildBarePathRedirect(pathname: string, request: Request) {
  const cleanPath = normalizeUrl(pathname)
  if (cleanPath === '/' || /^\/(?:zh|ja)(?:\/|$)/.test(cleanPath)) {
    return null
  }

  if (isAssetRequest(cleanPath)) {
    return null
  }

  if (cleanPath.startsWith('/api/')) {
    return null
  }
  if (cleanPath.startsWith('/other/')) {
    return null
  }

  return convertLegacyPath(cleanPath, resolvePreferredLang(request))
}

function buildShortLinkRedirect(pathname: string, request: Request) {
  return buildShortLinkTarget(pathname, resolvePreferredLang(request))
}

function getRequestOrigin(request: Request) {
  const url = new URL(request.url)
  return pagesRuntimeConfig.site || url.origin
}

function buildProxyHeaders(request: Request, env?: PagesFunctionEnv | null) {
  const requestOrigin = getRequestOrigin(request)
  const headers = new Headers(request.headers)
  headers.delete('X-Milet-Client-IP')
  const clientIp = request.headers.get('CF-Connecting-IP')
  if (clientIp) headers.set('X-Milet-Client-IP', clientIp)
  headers.set('origin', requestOrigin || headers.get('origin'))
  headers.set('referer', headers.get('referer') || `${requestOrigin}/`)
  headers.set('accept-encoding', 'identity')
  headers.set('x-forwarded-host', new URL(request.url).host)
  headers.set('x-forwarded-proto', new URL(request.url).protocol.replace(':', ''))
  headers.set('x-forwarded-origin', requestOrigin)

  if (env?.MILET_SOURCE_GUARD_TOKEN) {
    headers.set('X-Milet-Source-Token', env.MILET_SOURCE_GUARD_TOKEN)
  }
  return headers
}

function stripProxyResponseHeaders(headers: Headers) {
  const cloned = new Headers(headers)
  const hopByHopHeaders = ['content-encoding', 'content-length', 'transfer-encoding', 'connection']
  hopByHopHeaders.forEach((name) => cloned.delete(name))
  return cloned
}

function buildHtmlResponseHeaders(pathname: string) {
  const headers = new Headers({
    'content-type': 'text/html; charset=utf-8',
  })

  if (pathname.includes('/milet/live-preview/')) {
    headers.set('cache-control', 'no-store')
    headers.set('x-robots-tag', 'noindex, nofollow')
    headers.set('referrer-policy', 'no-referrer')
  }

  return headers
}

function isPathUnder(pathname: string, prefix: string) {
  if (prefix.endsWith('/')) {
    return pathname.startsWith(prefix)
  }

  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function isAllowedApiPath(pathname: string) {
  return allowedApiPrefixes.some((prefix) => isPathUnder(pathname, prefix))
}

function isAllowedStaticPath(pathname: string) {
  return allowedStaticPrefixes.some((prefix) => isPathUnder(pathname, prefix))
}

async function proxyApiRequest(request: Request, env: PagesFunctionEnv) {
  const url = new URL(request.url)
  if (!isAllowedApiPath(url.pathname)) {
    return new Response('Forbidden', {
      status: 403,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
      },
    })
  }
  const targetUrl = new URL(url.pathname + url.search, upstreamOrigin)

  const response = await fetch(targetUrl.toString(), {
    method: request.method,
    headers: buildProxyHeaders(request, env),
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
  })

  const headers = stripProxyResponseHeaders(response.headers)
  headers.set('x-robots-tag', 'noindex')
  return new Response(response.body, {
    status: response.status,
    headers,
  })
}

/**
 * SSR 取数直接调用 Worker，不再从公网重新请求本站的 /api/*。
 * 绕公网时，搜索引擎触发的请求会在途中得到 403，页面因此被渲染成错误页。
 */
function createSsrApiFetch(env: PagesFunctionEnv) {
  const apiWorker = env.API_WORKER
  if (!apiWorker) return undefined

  return createWorkerApiFetch({
    fetch: (url, init) => apiWorker.fetch(new Request(url, init)),
    upstreamOrigin,
    siteOrigin: pagesRuntimeConfig.site,
    sourceToken: env.MILET_SOURCE_GUARD_TOKEN,
    isAllowedPath: isAllowedApiPath,
  })
}

async function proxyStaticRequest(request: Request, env: PagesFunctionEnv) {
  const url = new URL(request.url)
  if (!['GET', 'HEAD'].includes(request.method) || !isAllowedStaticPath(url.pathname)) {
    return new Response('Forbidden', {
      status: 403,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
      },
    })
  }

  const targetUrl = new URL(url.pathname + url.search, upstreamOrigin)
  const response = await fetch(targetUrl.toString(), {
    method: request.method,
    headers: buildProxyHeaders(request, env),
  })

  return new Response(response.body, {
    status: response.status,
    headers: stripProxyResponseHeaders(response.headers),
  })
}

async function proxyOtherRequest(request: Request, env: PagesFunctionEnv) {
  const url = new URL(request.url)
  if (!allowedOtherPaths.has(url.pathname)) {
    return new Response('Forbidden', {
      status: 403,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
      },
    })
  }
  const uri = apiProxyConfig.otherRquests[url.pathname.replace('/other/', '')]
  if (!uri) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
      },
    })
  }
  const targetUrl = new URL(uri, upstreamOrigin)

  const response = await fetch(targetUrl.toString(), {
    method: request.method,
    headers: buildProxyHeaders(request, env),
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
  })
  return new Response(response.body, {
    status: response.status,
    headers: stripProxyResponseHeaders(response.headers),
  })
}

/**
 * sitemap.xml 在请求时按已发布内容生成，后台发布后不用重新部署。
 * 取数失败时返回 503，搜索引擎会稍后重试，不会拿到不完整的列表。
 */
async function createSitemapResponse(request: Request, env: PagesFunctionEnv) {
  try {
    const { renderSitemap } = await import('../dist/server/entry-server.js')
    const xml = await renderSitemap(createSsrApiFetch(env))
    return new Response(request.method === 'HEAD' ? null : xml, {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
    })
  } catch (error) {
    logRenderError(request, error)
    return new Response('Service Unavailable', {
      status: 503,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    })
  }
}

async function getTemplate(request: Request, env: PagesFunctionEnv) {
  let templateUrl = new URL('/ssr-template.html', request.url)
  let response: Response | null = null

  for (let i = 0; i < 4; i += 1) {
    const templateRequest = new Request(templateUrl.toString(), request)
    response = await env.ASSETS.fetch(templateRequest)

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      if (!location) {
        throw new Error(`SSR template redirect is missing location header: ${response.status}`)
      }

      templateUrl = new URL(location, templateUrl)
      continue
    }

    break
  }

  if (!response || !response.ok) {
    throw new Error(`SSR template fetch failed: ${response?.status} ${response?.statusText}`)
  }

  const template = await response.text()
  if (!template.includes('<!--app-html-->')) {
    throw new Error('SSR template is missing <!--app-html--> placeholder')
  }

  return template
}

/**
 * 读取 SSG 预构建 HTML。Pages Assets 对 index.html 可能返回 308 到目录路径
 * （例如 /ja/index.html -> /ja/），这里手动跟随重定向，避免因 308 导致
 * SSG 读取失败而不必要地回落到 SSR。
 */
async function fetchSsgAsset(request: Request, env: PagesFunctionEnv, pathname: string) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return null
  }

  let assetPath = pathname === '/' ? '/index.html' : `${pathname}/index.html`

  for (let i = 0; i < 4; i += 1) {
    const assetRequest = new Request(new URL(assetPath, request.url).toString(), request)
    const response = await env.ASSETS.fetch(assetRequest)

    if (![301, 302, 303, 307, 308].includes(response.status)) {
      return response
    }

    const location = response.headers.get('location')
    if (!location) {
      return null
    }

    assetPath = new URL(location, assetRequest.url).pathname
  }

  return null
}

function createRedirectResponse(target: string, status: number) {
  return new Response(null, {
    status,
    headers: {
      location: target,
    },
  })
}

/**
 * 不带语言的旧地址用 301，让搜索引擎把带语言的地址当作正式地址。
 * 目标取决于访客语言，所以禁止缓存，避免浏览器在切换语言后仍跳到旧目标。
 */
function createLangPrefixRedirect(target: string) {
  const response = createRedirectResponse(target, 301)
  response.headers.set('cache-control', 'no-store')
  return response
}

/** 缺失的文件由 404.html 应答；禁止缓存，避免发版瞬间的 404 在新文件上线后仍留在浏览器里 */
async function fetchAsset(request: Request, env: PagesFunctionEnv) {
  const response = await env.ASSETS.fetch(request)
  if (response.status !== 404) return response

  const missing = new Response(response.body, response)
  missing.headers.set('cache-control', 'no-store')
  return missing
}

function logRenderError(request: Request, error: unknown) {
  const errorText = error instanceof Error ? error.stack || error.message : String(error)
  console.error('pages function render failed', {
    url: request.url,
    error: errorText,
  })
  return errorText
}

function createErrorResponse(request: Request, errorText: string) {
  const isPreviewHost = new URL(request.url).hostname.endsWith('.pages.dev')

  return new Response(isPreviewHost ? errorText : 'Internal Server Error', {
    status: 500,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
    },
  })
}

/**
 * 服务端渲染失败时返回没有正文的模板，由浏览器完成渲染，访客仍能看到页面。
 * 状态码保持 500，搜索引擎不会收录这次的空页面。标题带 data-milet-seo，客户端会换成正式标题。
 */
async function createClientRenderResponse(request: Request, env: PagesFunctionEnv, pathname: string) {
  const template = await getTemplate(request, env)
  const html = injectHtml(template, {
    htmlLang: /^\/ja(?:\/|$)/.test(pathname) ? 'ja-JP' : 'zh-CN',
    headTags: '<title data-milet-seo>Echoes of milet</title>',
    appHtml: '',
    initialState: {},
  })
  const headers = buildHtmlResponseHeaders(pathname)
  headers.set('cache-control', 'no-store')

  return new Response(request.method === 'HEAD' ? null : html, { status: 500, headers })
}

export const onRequest = async (context: FunctionContext) => {
  const { request, env } = context

  try {
    if (!env.MILET_SOURCE_GUARD_TOKEN) {
      return new Response('Source guard token is not configured', { status: 500 })
    }

    const url = new URL(request.url)
    const pathname = normalizeUrl(url.pathname)

    if (isAllowedStaticPath(pathname)) {
      return proxyStaticRequest(request, env)
    }

    if (baiduVerificationPaths.has(pathname)) {
      return new Response(baiduVerificationContent, {
        status: 200,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
        },
      })
    }

    if (pathname === '/sitemap.xml' && ['GET', 'HEAD'].includes(request.method)) {
      return createSitemapResponse(request, env)
    }

    if (isAssetRequest(pathname)) {
      return fetchAsset(request, env)
    }

    if (pathname === '/') {
      return createRedirectResponse(`/${resolvePreferredLang(request)}${url.search}`, 302)
    }

    const shortLinkRedirect = buildShortLinkRedirect(pathname, request)
    if (shortLinkRedirect) {
      return createRedirectResponse(`${shortLinkRedirect}${url.search}`, 302)
    }

    const barePathRedirect = buildBarePathRedirect(pathname, request)
    if (barePathRedirect) {
      return createLangPrefixRedirect(`${barePathRedirect}${url.search}`)
    }

    if (pathname.startsWith('/api/')) {
      return proxyApiRequest(request, env)
    }
    if (pathname.startsWith('/other/')) {
      //特殊处理的请求，例如二维码等
      return proxyOtherRequest(request, env)
    }

    // 以下都是页面，只接受读取请求
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: {
          allow: 'GET, HEAD',
          'content-type': 'text/plain; charset=utf-8',
        },
      })
    }

    if (isSsgRoute(pathname)) {
      const staticAssetResponse = await fetchSsgAsset(request, env, pathname)
      if (staticAssetResponse?.ok) {
        return staticAssetResponse
      }
    }

    try {
      const { render } = await import('../dist/server/entry-server.js')
      const rendered = await render(`${pathname}${url.search}`, {
        headers: Object.fromEntries(request.headers.entries()),
        apiFetch: createSsrApiFetch(env),
      })
      const status = rendered.status || 200
      const headers = buildHtmlResponseHeaders(pathname)

      if (request.method === 'HEAD') {
        return new Response(null, { status, headers })
      }

      const template = await getTemplate(request, env)
      const html = injectHtml(template, rendered)

      return new Response(html, { status, headers })
    } catch (error) {
      const errorText = logRenderError(request, error)
      // 预览域名直接显示错误堆栈，方便排查
      if (url.hostname.endsWith('.pages.dev')) return createErrorResponse(request, errorText)
      return await createClientRenderResponse(request, env, pathname)
    }
  } catch (error) {
    return createErrorResponse(request, logRenderError(request, error))
  }
}
