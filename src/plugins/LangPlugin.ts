import { reactive } from 'vue'
import type { Router } from 'vue-router'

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
  router: Router
  requestHeaders?: Record<string, string | string[] | undefined>
  currentPath?: string
}

declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $lang: LangState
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

      // 语言只由网址决定：点链接、切换语言、浏览器前进后退，都在这里跟上。
      // 不要在别处改 $lang，否则按钮显示的语言会和网址不一致
      options.router.afterEach((to, _from, failure) => {
        if (failure) return
        const lang = resolveSupportedLang(String(to.params.lang || ''))
        if (!lang) return

        langState.lang = lang
        options.state.lang = lang
        if (typeof document !== 'undefined') {
          document.documentElement.lang = toHtmlLang(lang)
        }
      })

      app.config.globalProperties.$lang = langState
    },
  }
}
