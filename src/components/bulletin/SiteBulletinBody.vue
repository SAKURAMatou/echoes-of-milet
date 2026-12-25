<template>
  <div class="bulletin-body">
    <ul v-if="notices.length" class="bulletin-notices" :aria-label="text.noticesLabel">
      <li v-for="notice in notices" :key="notice.id" :data-category="notice.category">
        <component
          :is="notice.external ? 'a' : notice.link ? RouterLink : 'div'"
          v-bind="noticeAttrs(notice)"
          class="bulletin-notice"
          @click="notice.link && !notice.external && emit('navigate')"
        >
          <span class="bulletin-notice__tag">{{ text.categories[notice.category] }}</span>
          <span class="bulletin-notice__title">
            {{ notice.title
            }}<span v-if="notice.link" class="bulletin-notice__arrow" aria-hidden="true">
              {{ notice.external ? '↗' : '→' }}</span
            >
          </span>
          <span v-if="notice.external" class="sr-only">{{ text.external }}</span>
        </component>
      </li>
    </ul>

    <template v-if="next">
      <router-link
        :to="bulletinEventRoute(next, lang)"
        class="bulletin-next"
        @click="emit('navigate')"
      >
        <span class="bulletin-next__date">
          <small>NEXT</small>
          <time
            :datetime="next.date"
            :class="{ 'is-long': dateLabel(next.date, today).length > 5 }"
          >
            {{ dateLabel(next.date, today) }}
          </time>
        </span>
        <span class="bulletin-next__title">
          {{ next.title }}
          <small v-if="next.place">{{ next.place }}</small>
          <em>{{ next.inDays === 0 ? text.today : text.daysLater(next.inDays) }}</em>
        </span>
      </router-link>
      <ol v-if="later.length" class="bulletin-later" :aria-label="text.laterLabel">
        <li v-for="event in later" :key="event.id">
          <router-link
            :to="bulletinEventRoute(event, lang)"
            class="bulletin-later__link"
            @click="emit('navigate')"
          >
            <time :datetime="event.date">{{ dateLabel(event.date, today) }}</time>
            <span>
              {{ event.title }}
              <small v-if="event.place">{{ event.place }}</small>
            </span>
          </router-link>
        </li>
      </ol>
    </template>

    <template v-if="news.length">
      <p class="bulletin-label" aria-hidden="true">NEWS</p>
      <ol class="bulletin-news" :aria-label="text.newsLabel">
        <li v-for="item in news" :key="item.id">
          <a :href="item.url" target="_blank" rel="noopener noreferrer" class="bulletin-news__link">
            <span class="bulletin-news__meta">
              <time v-if="item.publishDate" :datetime="item.publishDate">{{
                item.publishDate.replace(/-/g, '.')
              }}</time>
              <span v-if="item.sourceHost">{{ item.sourceHost }}</span>
            </span>
            <span class="bulletin-news__title" :lang="item.lang">{{ item.title }}</span>
            <span class="sr-only">{{ text.external }}</span>
          </a>
        </li>
      </ol>
    </template>

    <router-link :to="newsRoute" class="bulletin-more" @click="emit('navigate')">
      {{ text.more }}<span aria-hidden="true"> →</span>
    </router-link>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import {
  dateLabel,
  type BulletinEvent,
  type BulletinLang,
  type BulletinNews,
  type BulletinNotice,
} from '@/composables/bulletinContent'
import { withLangParam } from '@/composables/useLangRoute'
import { bulletinEventRoute } from '@/composables/useMiletBulletin'

const props = defineProps<{
  lang: BulletinLang
  /** 访客当地今天的日期 YYYY-MM-DD */
  today: string
  notices: BulletinNotice[]
  upcoming: BulletinEvent[]
  news: BulletinNews[]
}>()

const emit = defineEmits<{ navigate: [] }>()

const text = computed(() =>
  props.lang === 'ja'
    ? {
        noticesLabel: 'サイトからのお知らせ',
        categories: { update: '更新', event: '募集', maintenance: 'メンテ' },
        today: '今日',
        daysLater: (days: number) => `${days} 日後`,
        laterLabel: 'その後の予定',
        newsLabel: '最新ニュース',
        more: 'ニュース一覧',
        external: '（新しいタブで開く）',
      }
    : {
        noticesLabel: '本站公告',
        categories: { update: '更新', event: '活动', maintenance: '维护' },
        today: '今天',
        daysLater: (days: number) => `${days} 天后`,
        laterLabel: '之后的日程',
        newsLabel: '最新新闻',
        more: '全部新闻',
        external: '（在新标签页打开）',
      },
)

const next = computed(() => props.upcoming[0] ?? null)
const later = computed(() => props.upcoming.slice(1))
const newsRoute = computed(() => withLangParam({ name: 'miletNews' }, props.lang))

function noticeAttrs(notice: BulletinNotice) {
  if (!notice.link) return {}
  return notice.external
    ? { href: notice.link, target: '_blank', rel: 'noopener noreferrer' }
    : { to: notice.link }
}
</script>

<style scoped>
.bulletin-notices,
.bulletin-later,
.bulletin-news {
  margin: 0;
  padding: 0;
  list-style: none;
}

.bulletin-notices {
  display: grid;
  gap: 0.45rem;
  margin-bottom: 0.9rem;
}

/* 类型用颜色和文字区分：更新青、活动金、维护红褐 */
.bulletin-notices li {
  --notice: var(--color-echo-teal-deep);
}

.bulletin-notices li[data-category='event'] {
  --notice: var(--color-echo-gold-deep);
}

.bulletin-notices li[data-category='maintenance'] {
  --notice: #a8472f;
}

.bulletin-notice {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  gap: 0.6rem;
  padding: 0.55rem 0.7rem;
  border-left: 2px solid var(--notice);
  border-radius: 0 0.35rem 0.35rem 0;
  background: color-mix(in srgb, var(--notice) 7%, rgb(255 255 255 / 0.6));
  color: var(--color-echo-navy);
}

a.bulletin-notice:hover {
  background: color-mix(in srgb, var(--notice) 13%, rgb(255 255 255 / 0.6));
}

.bulletin-notice__tag {
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--notice);
}

.bulletin-notice__title {
  font-size: 0.8rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.bulletin-notice__arrow {
  margin-left: 0.3em;
  color: var(--notice);
}

.bulletin-next {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.85rem;
  padding: 0.75rem 0.85rem;
  border-radius: 0.4rem;
  background: linear-gradient(
    100deg,
    color-mix(in srgb, var(--color-echo-sky) 16%, white),
    rgb(255 255 255 / 0.4)
  );
  color: var(--color-echo-navy);
  transition:
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.bulletin-next:hover {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-echo-sky) 55%, white);
}

.bulletin-next__date {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.bulletin-next__date small {
  font-family: var(--font-accent);
  font-size: 0.55rem;
  font-weight: 500;
  letter-spacing: 0.28em;
  color: var(--color-echo-teal);
}

.bulletin-next__date time {
  font-family: var(--font-display);
  font-size: 1.65rem;
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: lining-nums;
}

.bulletin-next__date time.is-long {
  font-size: 1.15rem;
}

.bulletin-next__title {
  font-size: 0.8rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.bulletin-next__title small,
.bulletin-later__link small {
  display: block;
  font-size: 0.7rem;
  color: color-mix(in srgb, var(--color-echo-navy) 68%, transparent);
}

.bulletin-next__title em {
  display: block;
  margin-top: 0.1rem;
  font-size: 0.7rem;
  font-style: normal;
  font-weight: 500;
  color: var(--color-echo-teal-deep);
}

.bulletin-later {
  margin-top: 0.25rem;
}

.bulletin-later li + li {
  border-top: 1px dashed color-mix(in srgb, var(--color-echo-navy) 14%, transparent);
}

.bulletin-later__link {
  display: grid;
  grid-template-columns: 5.1rem 1fr;
  align-items: baseline;
  gap: 0.6rem;
  padding: 0.5rem 0.85rem;
  font-size: 0.76rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  color: var(--color-echo-navy);
}

.bulletin-later__link time {
  font-family: var(--font-display);
  font-size: 0.95rem;
  font-weight: 500;
  font-variant-numeric: lining-nums;
}

.bulletin-later__link:hover {
  color: var(--color-echo-teal-deep);
}

.bulletin-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 1rem 0 0.45rem;
  font-family: var(--font-accent);
  font-size: 0.6rem;
  font-weight: 500;
  letter-spacing: 0.3em;
  color: color-mix(in srgb, var(--color-echo-navy) 62%, transparent);
}

.bulletin-label:first-child {
  margin-top: 0.2rem;
}

.bulletin-label::after {
  content: '';
  flex: 1;
  border-top: 1px dotted color-mix(in srgb, var(--color-echo-navy) 25%, transparent);
}

.bulletin-news li {
  border-bottom: 1px dashed color-mix(in srgb, var(--color-echo-navy) 14%, transparent);
}

.bulletin-news__link {
  display: block;
  padding: 0.55rem 0;
  color: var(--color-echo-navy);
}

.bulletin-news__meta {
  display: flex;
  gap: 0.5rem;
  font-family: var(--font-accent);
  font-size: 0.62rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--color-echo-navy) 62%, transparent);
}

.bulletin-news__meta time {
  color: var(--color-echo-teal);
}

.bulletin-news__title {
  display: -webkit-box;
  margin-top: 0.3rem;
  overflow: hidden;
  font-size: 0.78rem;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.bulletin-news__link:hover .bulletin-news__title {
  color: var(--color-echo-teal-deep);
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, var(--color-echo-teal) 40%, transparent);
  text-underline-offset: 0.2em;
}

.bulletin-more {
  display: block;
  margin-top: 0.75rem;
  text-align: right;
  font-family: var(--font-accent);
  font-size: 0.66rem;
  font-weight: 500;
  letter-spacing: 0.2em;
  color: var(--color-echo-teal);
}

.bulletin-more:hover {
  color: var(--color-echo-teal-deep);
}
</style>
