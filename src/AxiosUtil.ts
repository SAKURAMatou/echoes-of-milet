import axios, { AxiosError, CanceledError } from 'axios'

import { getSiteOrigin } from '@/config/api'

import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'

interface CustomAxiosInstance extends AxiosInstance {
  get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>
  put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>
  delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>
}

type DeferredResponse = {
  promise: Promise<any>
  resolve: (value: any) => void
  reject: (reason?: any) => void
}

const inflightReadRequests = new Map<string, DeferredResponse>()

function createDeferredResponse(): DeferredResponse {
  let resolve!: (value: any) => void
  let reject!: (reason?: any) => void

  const promise = new Promise<any>((res, rej) => {
    resolve = res
    reject = rej
  })
  // 只有同时发起的重复请求才会等待这个 promise。没有重复请求时它被 reject，
  // 会变成未处理的 Promise 拒绝，页面抛出 AxiosError（压缩后显示为 "ne"）；
  // 在这里标记为已处理，等待它的重复请求照常拿到同一个错误。
  promise.catch(() => {})

  return { promise, resolve, reject }
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'object') return String(value)
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`

  const record = value as Record<string, unknown>
  const sortedKeys = Object.keys(record).sort()
  return `{${sortedKeys.map((key) => `${key}:${stableStringify(record[key])}`).join(',')}}`
}

function headerValue(headers: unknown, name: string) {
  if (!headers) return ''
  const source = headers as any
  const lowerName = name.toLowerCase()
  if (typeof source.get === 'function') {
    return source.get(name) ?? source.get(lowerName) ?? ''
  }

  const key = Object.keys(source).find((item) => item.toLowerCase() === lowerName)
  return key ? String(source[key] ?? '') : ''
}

function buildReadDedupKey(config: AxiosRequestConfig) {
  const method = (config.method || 'get').toLowerCase()
  const languageHeaders = {
    acceptLanguage: headerValue(config.headers, 'Accept-Language'),
    miletLang: headerValue(config.headers, 'X-Milet-Lang'),
    miletRouteLang: headerValue(config.headers, 'X-Milet-Route-Lang'),
  }

  return [
    method,
    config.baseURL || '',
    config.url || '',
    stableStringify(config.params),
    stableStringify(languageHeaders),
  ].join('|')
}

function resolveDedupRequest(config: any, response: any) {
  const dedupKey = config?._requestDedupKey
  if (!dedupKey) return

  const deferred = inflightReadRequests.get(dedupKey)
  if (deferred) deferred.resolve(response)
  inflightReadRequests.delete(dedupKey)
}

function rejectDedupRequest(config: any, error: any) {
  const dedupKey = config?._requestDedupKey
  if (!dedupKey) return

  const deferred = inflightReadRequests.get(dedupKey)
  if (deferred) deferred.reject(error)
  inflightReadRequests.delete(dedupKey)
}

function resolveBaseURL() {
  if (import.meta.env.SSR) {
    return getSiteOrigin()
  }

  return ''
}

function resolveSsrHeaders() {
  if (!import.meta.env.SSR) {
    return undefined
  }

  const siteOrigin = getSiteOrigin()

  return {
    Origin: siteOrigin,
    Referer: `${siteOrigin}/`,
  }
}

const axiosInstance = axios.create({
  baseURL: resolveBaseURL(),
  timeout: 5000,
  headers: resolveSsrHeaders(),
}) as CustomAxiosInstance

/** SSR 时请求 Worker 的方式；path 是站内接口路径（含查询串） */
export type SsrApiFetch = (path: string, init: RequestInit) => Promise<Response>

let ssrApiFetch: SsrApiFetch | undefined

/**
 * 由 render() 在每次渲染前设置。没有设置时（SSG 预渲染、线上还没配置 Service Binding）
 * 仍按 baseURL 请求公开端域名。
 * 同一运行环境里的所有渲染共用这个值，传入的方法不能带有单个访客的信息。
 */
export function setSsrApiFetch(apiFetch?: SsrApiFetch) {
  ssrApiFetch = apiFetch
}

function createSsrApiAdapter(apiFetch: SsrApiFetch) {
  return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const url = new URL(axiosInstance.getUri(config))
    const controller = new AbortController()
    const abort = () => controller.abort()
    let timedOut = false
    const timer = config.timeout
      ? setTimeout(() => {
          timedOut = true
          abort()
        }, config.timeout)
      : undefined
    if (config.signal?.aborted) abort()
    config.signal?.addEventListener?.('abort', abort)

    try {
      const response = await apiFetch(`${url.pathname}${url.search}`, {
        method: (config.method || 'get').toUpperCase(),
        headers: config.headers.toJSON() as Record<string, string>,
        body: config.data ?? undefined,
        signal: controller.signal,
      })
      const result: AxiosResponse = {
        data: await response.text(),
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries()),
        config,
      }
      if (!config.validateStatus || config.validateStatus(result.status)) return result

      throw new AxiosError(
        `Request failed with status code ${result.status}`,
        result.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        result,
      )
    } catch (error) {
      if (axios.isAxiosError(error)) throw error
      if (timedOut) {
        throw new AxiosError(
          `timeout of ${config.timeout}ms exceeded`,
          AxiosError.ECONNABORTED,
          config,
        )
      }
      if (config.signal?.aborted) throw new CanceledError()
      throw AxiosError.from(error as Error, AxiosError.ERR_NETWORK, config)
    } finally {
      clearTimeout(timer)
      config.signal?.removeEventListener?.('abort', abort)
    }
  }
}

axiosInstance.interceptors.request.use((config) => {
  if (import.meta.env.SSR && ssrApiFetch) config.adapter = createSsrApiAdapter(ssrApiFetch)

  const method = (config.method || '').toLowerCase()
  const shouldDedupReadRequest = !import.meta.env.SSR && (method === 'get' || method === 'head')
  if (!shouldDedupReadRequest) return config

  const dedupKey = buildReadDedupKey(config)
  const currentRequest = inflightReadRequests.get(dedupKey)
  if (currentRequest) {
    config.adapter = () => currentRequest.promise
    return config
  }

  const deferred = createDeferredResponse()
  inflightReadRequests.set(dedupKey, deferred)
  ;(config as any)._requestDedupKey = dedupKey
  return config
})

axiosInstance.interceptors.response.use(
  (response) => {
    const status = response.status
    if (status >= 200 && status < 300) {
      resolveDedupRequest(response.config, response)
      return response.data
    }

    const error = new Error(`HTTP status error: ${status}`)
    rejectDedupRequest(response.config, error)
    console.error(response)
    return Promise.reject(error)
  },
  (error) => {
    rejectDedupRequest(error?.config, error)
    console.error(error)
    return Promise.reject(error)
  },
)

export default axiosInstance
