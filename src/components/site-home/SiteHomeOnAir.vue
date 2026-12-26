<template>
  <section
    id="on-air"
    ref="root"
    class="scroll-mt-24 pt-16 md:pt-[88px]"
    aria-labelledby="site-home-onair-title"
  >
    <div class="mx-auto max-w-[1180px] px-5 sm:px-7 md:px-10 lg:px-8">
      <SiteHomeSectionHead
        part="PART 3 · RADIO"
        title="On Air"
        :subtitle="copy.onAir.title"
        :lede="copy.onAir.lede"
        heading-id="site-home-onair-title"
      />

      <!-- 客户端区块：SSG 只输出卡片外框和去时间线 / 新闻页的链接，滚动到附近时才请求数据 -->
      <div class="onair-grid" :aria-busy="!ready && status !== 'error'">
        <article class="onair-card" style="--track: var(--color-echo-track-amber)">
          <p class="onair-kicker">
            <span>NEXT</span>{{ copy.onAir.next }}
            <em v-if="nextBadge">{{ nextBadge }}</em>
          </p>

          <template v-if="ready && next">
            <p class="onair-date">
              <small>{{ next.date.slice(0, 4) }}</small>
              <time :datetime="next.date">{{ monthDay(next.date) }}</time>
            </p>
            <p class="onair-title">
              <router-link :to="bulletinEventRoute(next, lang)">{{ next.title }}</router-link>
              <small v-if="next.place">{{ next.place }}</small>
            </p>
            <ol v-if="later.length" class="onair-then">
              <li v-for="event in later" :key="event.id">
                <time :datetime="event.date">{{ dateLabel(event.date, today) }}</time>
                <span>
                  <router-link :to="bulletinEventRoute(event, lang)">{{ event.title }}</router-link>
                  <small v-if="event.place">{{ event.place }}</small>
                </span>
              </li>
            </ol>
          </template>
          <p v-else class="onair-note">{{ ready ? copy.onAir.noUpcoming : stateNote }}</p>

          <router-link :to="timelineLink" class="onair-more">
            {{ copy.onAir.timeline }} <span aria-hidden="true">→</span>
          </router-link>
        </article>

        <article class="onair-card" style="--track: var(--color-echo-track-sage)">
          <p class="onair-kicker"><span>NEWS</span>{{ copy.onAir.news }}</p>

          <ol v-if="ready && news.length" class="onair-news">
            <li v-for="item in news" :key="item.id">
              <a :href="item.url" target="_blank" rel="noopener noreferrer">
                <time v-if="item.publishDate" :datetime="item.publishDate">
                  {{ item.publishDate.replace(/-/g, '.') }}
                </time>
                <span class="onair-news-title">{{ item.title }}</span>
                <span v-if="item.sourceHost" class="onair-news-host">
                  {{ item.sourceHost }} <span aria-hidden="true">↗</span>
                </span>
              </a>
            </li>
          </ol>
          <p v-else class="onair-note">{{ ready ? copy.onAir.noNews : stateNote }}</p>

          <router-link :to="newsLink" class="onair-more">
            {{ copy.onAir.allNews }} <span aria-hidden="true">→</span>
          </router-link>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import SiteHomeSectionHead from './SiteHomeSectionHead.vue'
import { withLangParam } from '@/composables/useLangRoute'
import { dateLabel } from '@/composables/bulletinContent'
import { bulletinEventRoute, useMiletBulletin } from '@/composables/useMiletBulletin'
import type { MiletLang } from '@/components/milet/home/types'
import { siteHomeCopy } from '@/config/siteHome'

const props = defineProps<{ lang: MiletLang }>()

const copy = computed(() => siteHomeCopy[props.lang])
const timelineLink = computed(() => withLangParam({ name: 'miletTimeLine' }, props.lang))
const newsLink = computed(() => withLangParam({ name: 'miletNews' }, props.lang))

// 与右侧公告栏共用数据和缓存；「今天 / N 天后」依赖访问时的日期，只在浏览器端计算
const { today, news, upcoming, status, load } = useMiletBulletin(computed(() => props.lang))
const next = computed(() => upcoming.value[0] ?? null)

/** 挂载前（含 SSG 输出和水合）一律按未加载渲染，保证服务端与客户端首帧一致 */
const mounted = ref(false)
const ready = computed(() => mounted.value && status.value === 'ready')
const later = computed(() => upcoming.value.slice(1))
const stateNote = computed(() =>
  mounted.value && status.value === 'error' ? copy.value.onAir.fallback : copy.value.onAir.loading,
)
const nextBadge = computed(() => {
  if (!ready.value || !next.value) return ''
  return next.value.inDays === 0
    ? copy.value.onAir.today
    : copy.value.onAir.daysLater(next.value.inDays)
})

function monthDay(date: string) {
  return date.slice(5, 10).replace('-', '.')
}

const root = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

onMounted(() => {
  mounted.value = true

  if (typeof IntersectionObserver === 'undefined' || !root.value) {
    void load()
    return
  }

  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer?.disconnect()
      observer = null
      void load()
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
.onair-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.25fr);
  gap: 20px;
  margin-top: 30px;
}

.onair-card {
  /* 小字使用的曲目色：与海军蓝调和，保证对比度 */
  --track-text: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 22rem;
  padding: 26px 28px 22px;
  border: 1px solid var(--color-echo-line-soft);
  border-radius: 6px;
  background: rgb(255 255 255 / 0.78);
  box-shadow: 0 30px 60px -52px color-mix(in srgb, var(--color-echo-navy) 55%, transparent);
}

.onair-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 28px;
  width: 36px;
  height: 3px;
  border-radius: 0 0 2px 2px;
  background: var(--track);
}

.onair-kicker {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font: 500 12.5px/1 var(--font-accent);
  letter-spacing: 0.08em;
  color: var(--color-echo-muted);
}

.onair-kicker span {
  font: 700 11px/1 var(--font-accent);
  letter-spacing: 0.28em;
  color: var(--track-text);
}

.onair-kicker em {
  margin-left: auto;
  padding: 4px 9px;
  border-radius: 999px;
  font: 600 11px/1 var(--font-accent);
  font-style: normal;
  letter-spacing: 0.12em;
  color: var(--track-text);
  background: color-mix(in srgb, var(--track) 12%, transparent);
}

.onair-date {
  margin: 22px 0 0;
  font: 400 58px/1 var(--font-display);
  letter-spacing: 0.02em;
  color: var(--color-echo-navy);
}

.onair-date small {
  display: block;
  margin-bottom: 6px;
  font: 600 12px/1 var(--font-accent);
  letter-spacing: 0.3em;
  color: var(--color-echo-muted);
}

.onair-title {
  margin: 12px 0 0;
  font: 500 16px/1.6 var(--font-sans);
  color: var(--color-echo-body);
}

.onair-title small,
.onair-then small {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  color: var(--color-echo-muted);
}

.onair-then small {
  margin-top: 0;
  font-size: 12px;
}

.onair-title a:hover,
.onair-title a:focus-visible,
.onair-then a:hover,
.onair-then a:focus-visible {
  color: var(--color-echo-blue-deep);
}

.onair-then {
  margin: 20px 0 0;
  padding: 14px 0 0;
  list-style: none;
  border-top: 1px dashed var(--color-echo-line-soft);
}

.onair-then li {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  gap: 12px;
  padding: 5px 0;
  font: 400 13px/1.55 var(--font-sans);
  color: var(--color-echo-muted);
}

.onair-then time,
.onair-news time {
  font: 600 12px/1.6 var(--font-accent);
  letter-spacing: 0.08em;
  color: var(--color-echo-muted);
}

.onair-news {
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.onair-news li + li a {
  border-top: 1px dashed var(--color-echo-line-soft);
}

.onair-news a {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr);
  column-gap: 14px;
  padding: 15px 0;
  color: inherit;
}

.onair-news time {
  grid-row: 1 / 3;
  line-height: 1.7;
}

.onair-news-title {
  grid-column: 2;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font: 500 14.5px/1.65 var(--font-sans);
  color: var(--color-echo-body);
  transition: color 0.2s;
}

.onair-news a:hover .onair-news-title,
.onair-news a:focus-visible .onair-news-title {
  color: var(--color-echo-blue-deep);
}

.onair-news-host {
  grid-column: 2;
  margin-top: 4px;
  font: 500 11.5px/1 var(--font-accent);
  letter-spacing: 0.06em;
  color: var(--track-text);
}

.onair-note {
  margin: 22px 0 0;
  font: 400 14px/1.85 var(--font-sans);
  color: var(--color-echo-muted);
}

/* 两张卡片的底部链接对齐 */
.onair-more {
  align-self: flex-start;
  margin-top: auto;
  padding-top: 18px;
  font: 600 12px/1 var(--font-accent);
  letter-spacing: 0.16em;
  color: var(--color-echo-blue-deep);
}

.onair-more:hover,
.onair-more:focus-visible {
  color: var(--color-echo-navy);
}

@media (max-width: 767px) {
  .onair-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .onair-card {
    min-height: 15rem;
    padding: 24px 20px 20px;
  }

  .onair-card::before {
    left: 20px;
  }

  .onair-date {
    font-size: 48px;
  }

  .onair-news a {
    grid-template-columns: minmax(0, 1fr);
  }

  .onair-news time {
    grid-row: auto;
    margin-bottom: 4px;
  }

  .onair-news-title,
  .onair-news-host {
    grid-column: 1;
  }
}
</style>
