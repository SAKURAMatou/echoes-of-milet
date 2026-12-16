<template>
  <section class="relative z-10 min-h-dvh py-24 sm:py-28" data-page-scroll-anchor="anniversary-archive">
    <div class="mx-auto w-full max-w-6xl px-5 sm:px-8">
      <div class="grid gap-10 md:grid-cols-[0.82fr_1.18fr] md:items-start">
        <div>
          <p class="section-eyebrow">anniversary archive</p>
          <h1
            class="milet-page-title-font archive-title mt-4 text-5xl leading-[1.05] text-echo-navy sm:text-6xl md:text-7xl"
          >
            {{ content.archiveTitle }}
          </h1>
          <p class="archive-lead mt-6 max-w-xl">
            {{ content.archiveLead }}
          </p>
        </div>

        <div class="archive-list">
          <RouterLink
            v-for="year in availableYears"
            :key="year"
            :to="{ name: 'miletAnniversaryYear', params: { lang: routeLang, year } }"
            class="archive-year-link"
            :data-page-scroll-anchor="`anniversary-${year}`"
          >
            <span class="archive-year-number">{{ year }}</span>
            <span class="archive-year-copy">
              <strong>{{
                lang === 'ja' ? `${year}年の記念ページ` : `${year} 周年记录`
              }}</strong>
              <em>{{ lang === 'ja' ? 'この年の記念ページへ' : '进入当年的周年页面' }}</em>
            </span>
          </RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { AnniversaryLang, AnniversaryRecordContent } from '@/composables/miletAnniversary'

defineProps<{
  content: AnniversaryRecordContent
  availableYears: number[]
  routeLang: string
  lang: AnniversaryLang
}>()
</script>

<style scoped>
/* 归档页：黎明前的天色（底色见 MiletAnniversaryView 的 .is-archive），年份卡片像一排待放的碟 */
.section-eyebrow {
  color: var(--color-echo-lavender-deep);
  font-family: var(--font-accent);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.26em;
}

.archive-title { text-wrap: balance; }

.archive-lead {
  color: color-mix(in srgb, var(--color-echo-navy) 80%, white);
  font-size: 1rem;
  line-height: 1.95;
}

.archive-list {
  display: grid;
  gap: 1rem;
}

.archive-year-link {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 1.4rem;
  background: rgba(255, 255, 255, 0.66);
  padding: 1.05rem 1.25rem;
  box-shadow: 0 24px 50px -36px color-mix(in srgb, var(--color-echo-navy) 70%, transparent);
  backdrop-filter: blur(10px);
  transition:
    transform 180ms ease,
    background 180ms ease,
    box-shadow 180ms ease;
}

.archive-year-link:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, 0.86);
}

.archive-year-link:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--color-echo-track-lavender) 60%, transparent);
  outline-offset: 4px;
}

.archive-year-number {
  display: inline-flex;
  min-width: 5.4rem;
  min-height: 5.4rem;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: radial-gradient(circle at 34% 28%, var(--color-echo-lavender-light), var(--color-echo-lavender-button) 72%);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35), 0 10px 24px -14px var(--color-echo-lavender-deep);
  color: #fff;
  font-family: var(--font-display);
  font-size: 1.7rem;
  font-weight: 600;
  font-variant-numeric: lining-nums;
  line-height: 1;
}

.archive-year-copy strong {
  display: block;
  color: var(--color-echo-navy);
  font-size: 1.05rem;
  font-weight: 700;
}

.archive-year-copy em {
  display: block;
  margin-top: 0.35rem;
  color: var(--color-echo-lavender-deep);
  font-size: 0.85rem;
  font-style: normal;
}

@media (max-width: 767px) {
  .archive-year-number {
    min-width: 4.4rem;
    min-height: 4.4rem;
    font-size: 1.45rem;
  }
}
</style>
