import { useRoute, useRouter } from 'vue-router'

import { useSiteInteraction } from '@/composables/site-interaction'
import { toUrlLang } from '@/composables/useLangRoute'

/** 记住访客主动选的语言，下次打开不带语言的网址（如 `/`）时使用 */
function rememberLang(lang: SupportedLang) {
  document.cookie = `lang=${lang}; Path=/; Max-Age=31536000; SameSite=Lax`
  window.localStorage.setItem('lang', lang)
}

/** 切换语言就是把网址里的语言换掉，页面和按钮会跟着网址变（见 LangPlugin） */
export function useSwitchLang() {
  const route = useRoute()
  const router = useRouter()
  const interaction = useSiteInteraction()

  return async (lang: SupportedLang) => {
    rememberLang(lang)
    const urlLang = toUrlLang(lang)
    await router.replace(
      route.name
        ? {
            name: route.name,
            params: { ...route.params, lang: urlLang },
            query: route.query,
            hash: route.hash,
          }
        : `/${urlLang}`,
    )
    interaction.announce(
      lang === 'jp' ? '表示言語を日本語に切り替えました' : '显示语言已切换为中文',
    )
  }
}
