<template>
  <footer ref="root" class="site-home-footer">
    <div class="mx-auto max-w-[1180px] px-5 sm:px-7 md:px-10 lg:px-8">
      <div class="footer-grid">
        <div>
          <p class="footer-logo">Echoes <i>of</i> milet</p>
          <p class="footer-kicker">UNOFFICIAL FAN ARCHIVE</p>
          <p class="footer-text">{{ copy.footer.disclaimer }}</p>
        </div>

        <nav :aria-label="`OFFICIAL · ${copy.footer.official}`">
          <h2 class="footer-heading">OFFICIAL · {{ copy.footer.official }}</h2>
          <!-- 与 /milet 的官方入口同一份数据：SSG 输出默认入口，滚动到附近时换成接口里的配置 -->
          <ul class="footer-links">
            <li v-for="link in officialLinks" :key="link.key">
              <a :href="link.href" target="_blank" rel="noopener noreferrer">
                <span>{{ link.label }}</span>
                <em>{{ link.meta }} <span aria-hidden="true">↗</span></em>
              </a>
            </li>
          </ul>
        </nav>

        <nav :aria-label="`SITE · ${copy.footer.site}`">
          <h2 class="footer-heading">SITE · {{ copy.footer.site }}</h2>
          <ul class="footer-links">
            <li>
              <a href="#tracklist" @click.prevent="scrollToTracklist">
                <span>{{ copy.footer.tracklist }}</span>
                <em>Tracklist</em>
              </a>
            </li>
            <li>
              <router-link :to="aboutLink">
                <span>{{ copy.footer.about }}</span>
                <em>Liner Notes</em>
              </router-link>
            </li>
            <li>
              <router-link :to="feedbackLink">
                <span>{{ copy.footer.feedback }}</span>
                <em>Feedback</em>
              </router-link>
            </li>
            <li>
              <!-- 首页顶栏没有语言菜单，这里提供切换；不执行脚本时也能直接打开另一种语言的首页 -->
              <a :href="`/${otherLang}`" :hreflang="otherLang" @click.prevent="switchLang">
                <span :lang="otherLang">{{ copy.footer.switchLang }}</span>
                <em>{{ copy.footer.switchLangHint }}</em>
              </a>
            </li>
          </ul>
        </nav>
      </div>

      <div class="footer-bottom">
        <span>EOM-0001 · ℗ miles-dml</span>
        <span>{{ copy.footer.bottom }}</span>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import axiosInstance from '@/AxiosUtil'
import type { MiletLang } from '@/components/milet/home/types'
import {
  buildMiletHomeV2Data,
  officialViewSection,
  resolveMiletHomePayload,
} from '@/composables/miletHomeV2'
import { useSiteInteraction } from '@/composables/site-interaction'
import { useAppState } from '@/composables/useAppState'
import { withLangParam } from '@/composables/useLangRoute'
import { usePageAnchorScroll } from '@/composables/usePageAnchorScroll'
import { apiRoutes } from '@/config/api'
import { siteHomeCopy } from '@/config/siteHome'

const props = defineProps<{ lang: MiletLang }>()

/** 与 /milet 页面相同的缓存时间：5 分钟内不重复请求 */
const HOME_DATA_TTL_MS = 5 * 60_000

const appState = useAppState()
const { scrollToPageAnchor } = usePageAnchorScroll()

const copy = computed(() => siteHomeCopy[props.lang])
const aboutLink = computed(() => withLangParam({ name: 'aboutMe' }, props.lang))
const feedbackLink = computed(() =>
  withLangParam({ name: 'aboutMe', hash: '#about-feedback' }, props.lang),
)

function hostOf(href: string) {
  try {
    return new URL(href).host.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** 社交账号显示成 @账号名，取链接路径的第一段 */
function handleOf(href: string) {
  try {
    const name = new URL(href).pathname.split('/').find(Boolean)
    return name ? `@${name}` : hostOf(href)
  } catch {
    return ''
  }
}

const officialLinks = computed(() => {
  const view = officialViewSection(
    buildMiletHomeV2Data(appState.miletHomeData || {}, props.lang),
    props.lang,
  )
  const links = view.sites
    .filter((site) => /^https?:\/\//i.test(site.href))
    .map((site) => ({ key: site.id, label: site.label, meta: hostOf(site.href), href: site.href }))

  if (view.instagramProfileUrl) {
    links.push({
      key: 'instagram',
      label: 'Instagram',
      meta: handleOf(view.instagramProfileUrl),
      href: view.instagramProfileUrl,
    })
  }
  if (view.twitterProfileUrl) {
    links.push({
      key: 'x',
      label: 'X / Twitter',
      meta: handleOf(view.twitterProfileUrl),
      href: view.twitterProfileUrl,
    })
  }
  return links
})

const global = getCurrentInstance()?.appContext.config.globalProperties
const router = useRouter()
const interaction = useSiteInteraction()
const otherLang = computed<MiletLang>(() => (props.lang === 'ja' ? 'zh' : 'ja'))

/** 与 LanguageSelect 相同：先切换全局语言，再替换路由里的语言参数 */
async function switchLang() {
  const next = otherLang.value === 'ja' ? 'jp' : 'zh'
  global?.$toggleLang(next)
  await router.replace(withLangParam({ name: 'home' }, otherLang.value))
  interaction.announce(next === 'jp' ? '表示言語を日本語に切り替えました' : '显示语言已切换为中文')
}

function scrollToTracklist() {
  scrollToPageAnchor('#tracklist', { behavior: 'smooth', history: 'none' })
}

/** 取到的数据放进 appState，之后进入 /milet 时可以直接使用 */
async function loadOfficialLinks() {
  if (appState.miletHomeData && Date.now() - appState.miletHomeDataFetchedAt < HOME_DATA_TTL_MS) {
    return
  }

  try {
    const payload = resolveMiletHomePayload(await axiosInstance.post(apiRoutes.miletHome))
    if (payload) {
      appState.miletHomeData = payload
      appState.miletHomeDataFetchedAt = Date.now()
    }
  } catch {
    // 读取失败时保留默认的官方入口
  }
}

const root = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || !root.value) {
    void loadOfficialLinks()
    return
  }

  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer?.disconnect()
      observer = null
      void loadOfficialLinks()
    },
    { rootMargin: '300px 0px' },
  )
  observer.observe(root.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
</script>

<style scoped>
.site-home-footer {
  padding: 60px 0 30px;
  background: var(--color-echo-navy);
  color: color-mix(in srgb, white 80%, var(--color-echo-navy));
}

.footer-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(0, 0.8fr);
  gap: 52px;
}

.footer-logo {
  margin: 0;
  font: 400 32px/1 var(--font-display);
  color: white;
}

.footer-logo i {
  color: var(--color-echo-sky);
}

.footer-kicker,
.footer-heading {
  font: 600 10.5px/1 var(--font-accent);
  letter-spacing: 0.32em;
  color: color-mix(in srgb, var(--color-echo-sky) 85%, white);
}

.footer-kicker {
  margin: 12px 0 0;
}

.footer-heading {
  margin: 4px 0 0;
  letter-spacing: 0.3em;
}

.footer-text {
  max-width: 420px;
  margin: 18px 0 0;
  font: 400 13px/1.85 var(--font-sans);
  color: color-mix(in srgb, white 70%, var(--color-echo-navy));
}

.footer-links {
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.footer-links a {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid rgb(255 255 255 / 0.09);
  font: 500 13.5px/1.4 var(--font-accent);
  letter-spacing: 0.04em;
  color: color-mix(in srgb, white 94%, var(--color-echo-sky));
  transition: color 0.2s;
}

.footer-links a:hover,
.footer-links a:focus-visible {
  color: var(--color-echo-sky);
}

.footer-links em {
  font: 500 11.5px/1 var(--font-accent);
  font-style: normal;
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: color-mix(in srgb, white 58%, var(--color-echo-navy));
}

.footer-bottom {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  margin-top: 48px;
  padding-top: 18px;
  border-top: 1px solid rgb(255 255 255 / 0.1);
  font: 600 10.5px/1 var(--font-accent);
  letter-spacing: 0.24em;
  color: color-mix(in srgb, white 52%, var(--color-echo-navy));
}

@media (max-width: 767px) {
  .site-home-footer {
    padding: 48px 0 26px;
  }

  .footer-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 34px;
  }

  /* 手机端给右下角的 Jean 留出位置 */
  .footer-bottom {
    margin-bottom: 72px;
  }
}
</style>
