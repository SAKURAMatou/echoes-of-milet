import type { SsrApiFetch } from '@/AxiosUtil'

interface WorkerApiOptions {
  /** 实际发出请求的方式：线上是 Service Binding，本地验证是普通 fetch */
  fetch: (url: string, init: RequestInit) => Promise<Response>
  /** Worker 地址。使用 Service Binding 时只用来拼出完整 URL，不会经过公网 */
  upstreamOrigin: string
  /** 公开端域名，Worker 按它校验来源 */
  siteOrigin: string
  sourceToken?: string
  isAllowedPath: (pathname: string) => boolean
}

/**
 * 生成 SSR 取数时直接请求 Worker 的方法。
 *
 * 这条通道不经过 Page Function 的 /api 代理，所以代理做的两件事要在这里保留：
 * - 路径白名单：页面会把 URL 参数拼进接口路径，先按最终路径（`..` 已展开）校验再请求；
 * - 来源 token：只加在发往 Worker 的请求上，不进入 axios 配置，避免随错误日志输出。
 */
export function createWorkerApiFetch(options: WorkerApiOptions): SsrApiFetch {
  const upstream = new URL(options.upstreamOrigin)
  const site = new URL(options.siteOrigin)

  return async (path, init) => {
    const url = new URL(path, upstream)
    if (url.origin !== upstream.origin || !options.isAllowedPath(url.pathname)) {
      return new Response('Forbidden', { status: 403 })
    }

    const headers = new Headers(init.headers)
    headers.set('origin', site.origin)
    headers.set('referer', `${site.origin}/`)
    headers.set('accept-encoding', 'identity')
    headers.set('x-forwarded-host', site.host)
    headers.set('x-forwarded-proto', site.protocol.replace(':', ''))
    headers.set('x-forwarded-origin', site.origin)
    if (options.sourceToken) headers.set('X-Milet-Source-Token', options.sourceToken)

    return options.fetch(url.toString(), { ...init, headers })
  }
}
