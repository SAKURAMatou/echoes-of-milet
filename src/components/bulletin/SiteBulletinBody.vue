<template>
  <div class="bulletin-body">
    <router-link v-if="next" :to="timelineRoute" class="bulletin-next" @click="emit('navigate')">
      <span class="bulletin-next__date">
        <small>NEXT</small>
        <time :datetime="next.date" :class="{ 'is-long': !nextInThisYear }">{{
          nextDateLabel
        }}</time>
      </span>
      <span class="bulletin-next__title">{{ next.title }}</span>
    </router-link>

    <template v-if="news.length">
      <p class="bulletin-label" aria-hidden="true">NEWS</p>
      <ol class="bulletin-news" :aria-label="text.newsLabel">
        <li v-for="item in news" :key="item.id">
          <a :href="item.url" target="_blank" rel="noopener noreferrer" class="bulletin-news__link">
            <span class="bulletin-news__meta">
              <time v-if="item.publishDate" :datetime="item.publishDate">{{
                dotDate(item.publishDate)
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

import type { BulletinEvent, BulletinNews } from '@/composables/useMiletBulletin'
import { withLangParam } from '@/composables/useLangRoute'

const props = defineProps<{
  lang: string
  next: BulletinEvent | null
  nextInThisYear: boolean
  news: BulletinNews[]
}>()

const emit = defineEmits<{ navigate: [] }>()

const text = computed(() =>
  props.lang === 'ja'
    ? { newsLabel: '最新ニュース', more: 'ニュース一覧', external: '（新しいタブで開く）' }
    : { newsLabel: '最新新闻', more: '全部新闻', external: '（在新标签页打开）' },
)

const timelineRoute = computed(() => withLangParam({ name: 'miletTimeLine' }, props.lang))
const newsRoute = computed(() => withLangParam({ name: 'miletNews' }, props.lang))

function dotDate(date: string) {
  return date.replace(/-/g, '.')
}

const nextDateLabel = computed(() => {
  if (!props.next) return ''
  return props.nextInThisYear ? dotDate(props.next.date.slice(5)) : dotDate(props.next.date)
})
</script>

<style scoped>
.bulletin-next {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.85rem;
  margin-bottom: 0.9rem;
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
}

.bulletin-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.2rem 0 0.45rem;
  font-family: var(--font-accent);
  font-size: 0.6rem;
  font-weight: 500;
  letter-spacing: 0.3em;
  color: color-mix(in srgb, var(--color-echo-navy) 62%, transparent);
}

.bulletin-label::after {
  content: '';
  flex: 1;
  border-top: 1px dotted color-mix(in srgb, var(--color-echo-navy) 25%, transparent);
}

.bulletin-news {
  margin: 0;
  padding: 0;
  list-style: none;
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
