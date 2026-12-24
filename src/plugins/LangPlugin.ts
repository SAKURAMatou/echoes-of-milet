import { reactive } from 'vue'

import {
  parseAcceptLanguage,
  parseCookieLang,
  resolveSupportedLang,
  resolveUrlLangFromPath,
  toSupportedLang,
} from '@/composables/useLangRoute'

interface LangState {
  lang: SupportedLang
}

interface CreateLangPluginOptions {
  state: LangState
  requestHeaders?: Record<string, string | string[] | undefined>
  currentPath?: string
}

declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $lang: LangState
    $toggleLang: (key: SupportedLang) => void
  }
}

const selectedList = ['zh', 'jp'] as SupportedLang[]

function toHtmlLang(lang: SupportedLang) {
  return lang === 'jp' ? 'ja-JP' : 'zh-CN'
}

function normalizeLang(value?: string | null): SupportedLang | null {
  if (!value) {
    return null
  }

  const lowerValue = value.toLowerCase()

  if (selectedList.includes(lowerValue as SupportedLang)) {
    return lowerValue as SupportedLang
  }

  if (lowerValue.includes('ja') || lowerValue.includes('jp')) {
    return 'jp'
  }

  if (lowerValue.includes('zh')) {
    return 'zh'
  }

  return null
}

function resolveInitialLang(options: CreateLangPluginOptions) {
  const routeLang = resolveSupportedLang(resolveUrlLangFromPath(options.currentPath || '/'))
  if (routeLang) {
    return routeLang
  }

  if (typeof window !== 'undefined') {
    const pathLang = resolveUrlLangFromPath(window.location.pathname)
    if (pathLang) {
      return toSupportedLang(pathLang)
    }

    const localLang = normalizeLang(window.localStorage.getItem('lang'))
    if (localLang) {
      return localLang
    }

    const cookieLang = parseCookieLang(document.cookie)
    if (cookieLang) {
      return toSupportedLang(cookieLang)
    }

    return normalizeLang(window.navigator.language) ?? 'zh'
  }

  const stateLang = normalizeLang(options.state.lang)
  if (stateLang) {
    return stateLang
  }

  return toSupportedLang(
    parseCookieLang(options.requestHeaders?.cookie) ??
      parseAcceptLanguage(options.requestHeaders?.['accept-language']),
  )
}

export function createLangPlugin(options: CreateLangPluginOptions) {
  return {
    install(app: import('vue').App) {
      const langState = reactive<LangState>({
        lang: resolveInitialLang(options),
      })

      options.state.lang = langState.lang

      function setLang(lang: SupportedLang) {
        if (!selectedList.includes(lang)) {
          return
        }

        langState.lang = lang
        options.state.lang = lang

        if (typeof document !== 'undefined') {
          document.cookie = `lang=${lang}; Path=/; Max-Age=31536000; SameSite=Lax`
          window.localStorage.setItem('lang', lang)
          document.documentElement.lang = toHtmlLang(lang)
        }
      }

      function toggleLang(key: SupportedLang) {
        setLang(key)
      }

      app.config.globalProperties.$lang = langState
      app.config.globalProperties.$toggleLang = toggleLang
    },
  }
}
