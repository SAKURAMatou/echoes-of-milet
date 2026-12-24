import type { RouteLocationRaw } from 'vue-router'

type UrlLang = 'zh' | 'ja'

function normalizeUrlLang(value?: string | null): UrlLang | null {
  if (!value) {
    return null
  }

  const lowerValue = value.toLowerCase()

  if (lowerValue === 'zh' || lowerValue.startsWith('zh-')) {
    return 'zh'
  }

  if (lowerValue === 'ja' || lowerValue === 'jp' || lowerValue.startsWith('ja-') || lowerValue.includes('jp')) {
    return 'ja'
  }

  return null
}

export function toSupportedLang(value?: string | null): SupportedLang {
  return normalizeUrlLang(value) === 'ja' ? 'jp' : 'zh'
}

export function resolveSupportedLang(value?: string | null): SupportedLang | null {
  const urlLang = normalizeUrlLang(value)
  if (!urlLang) {
    return null
  }

  return urlLang === 'ja' ? 'jp' : 'zh'
}

export function toUrlLang(value?: string | null): UrlLang {
  return toSupportedLang(value) === 'jp' ? 'ja' : 'zh'
}

export function resolveUrlLangFromPath(pathname: string): UrlLang | null {
  const matched = pathname.match(/^\/(zh|ja)(?:\/|$)/i)
  return normalizeUrlLang(matched?.[1] ?? null)
}

function headerValue(value?: string | string[] | null) {
  return Array.isArray(value) ? value.join(',') : value
}

export function parseCookieLang(cookieHeader?: string | string[] | null) {
  const source = headerValue(cookieHeader)
  if (!source) {
    return null
  }

  const matched = source.match(/(?:^|;\s*)lang=([^;]+)/i)
  if (!matched?.[1]) {
    return null
  }

  try {
    return normalizeUrlLang(decodeURIComponent(matched[1]))
  } catch {
    // 损坏的 cookie 当作没有设置，不能让整页报错
    return null
  }
}

/**
 * 从 Accept-Language 里取访客最想要的受支持语言。
 * 例如 `ja,en-US;q=0.9` 是日文；`en-US,en;q=0.9,ja;q=0.8` 不支持英文，也取日文。
 */
export function parseAcceptLanguage(value?: string | string[] | null): UrlLang | null {
  const preferred = (headerValue(value) || '')
    .split(',')
    .map((item) => {
      const [tag, ...params] = item.split(';').map((part) => part.trim())
      const quality = params.find((param) => /^q=/i.test(param))
      return { lang: normalizeUrlLang(tag), quality: quality ? Number(quality.slice(2)) : 1 }
    })
    .filter((item) => item.lang && item.quality > 0)
    // sort 是稳定排序，权重相同时保持原来的先后顺序
    .sort((a, b) => b.quality - a.quality)

  return preferred[0]?.lang ?? null
}

/** 传入请求头时只按请求头判断；浏览器里不传，改用 cookie 和浏览器语言 */
export function resolvePreferredUrlLang(
  headers?: Record<string, string | string[] | undefined>,
): UrlLang {
  if (headers) {
    return parseCookieLang(headers.cookie) ?? parseAcceptLanguage(headers['accept-language']) ?? 'zh'
  }

  if (typeof document !== 'undefined') {
    const cookieLang = parseCookieLang(document.cookie)
    if (cookieLang) {
      return cookieLang
    }
  }

  if (typeof navigator !== 'undefined') {
    const browserLang = normalizeUrlLang(navigator.language)
    if (browserLang) {
      return browserLang
    }
  }

  return 'zh'
}

export function stripLangPrefix(pathname: string) {
  const urlLang = resolveUrlLangFromPath(pathname)

  if (!urlLang) {
    return pathname || '/'
  }

  const stripped = pathname.replace(/^\/(?:zh|ja)(?=\/|$)/i, '')
  return stripped || '/'
}

export function withLangParam(to: RouteLocationRaw, currentLang?: string | null): RouteLocationRaw {
  const urlLang = toUrlLang(currentLang)

  if (typeof to === 'string') {
    const normalizedPath = to.startsWith('/') ? to : `/${to}`
    return `/${urlLang}${stripLangPrefix(normalizedPath)}`
  }

  const nextParams = 'params' in to ? to.params : undefined
  const nextLang = nextParams && typeof nextParams.lang === 'string' ? normalizeUrlLang(nextParams.lang) : null

  if (nextLang) {
    return to
  }

  return {
    ...to,
    params: {
      ...(nextParams ?? {}),
      lang: urlLang,
    },
  } as RouteLocationRaw
}
