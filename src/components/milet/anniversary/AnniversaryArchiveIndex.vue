<template>
  <section class="relative z-10 min-h-dvh py-24 sm:py-28" data-page-scroll-anchor="anniversary-archive">
    <div class="mx-auto w-full max-w-6xl px-5 sm:px-8">
      <div class="max-w-3xl">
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

      <!-- 每一年是一张特典碟：CD 盒并排立在架子上，碟片从盒子侧面露出一半 -->
      <ol class="archive-shelf mt-12 sm:mt-16" :aria-label="lang === 'ja' ? '記念ディスク' : '周年特典碟'">
        <li v-for="disc in discs" :key="disc.year">
          <RouterLink
            :to="{ name: 'miletAnniversaryYear', params: { lang: routeLang, year: disc.year } }"
            class="archive-disc"
            :data-page-scroll-anchor="`anniversary-${disc.year}`"
          >
            <span class="cd-stage" aria-hidden="true">
              <span class="cd-disc">
                <span class="cd-disc-label"></span>
              </span>
              <span class="cd-case">
                <span class="cd-cover">
                  <span class="cd-cover-head">
                    <span>BONUS DISC</span>
                    <span>{{ disc.year }}</span>
                  </span>
                  <span v-if="disc.anniversaryNo" class="cd-cover-no" :class="{ 'is-long': String(disc.anniversaryNo).length > 1 }">
                    {{ disc.anniversaryNo }}<span class="cd-cover-ord">{{ ordinalSuffix(disc.anniversaryNo) }}</span>
                  </span>
                  <span class="cd-cover-foot">
                    <span class="cd-cover-name">milet</span>
                    <span class="cd-cover-meta">
                      <span>ANNIVERSARY</span>
                      <span>EOM-0001</span>
                    </span>
                  </span>
                </span>
                <span class="cd-case-hinge"></span>
                <span class="cd-case-gloss"></span>
              </span>
              <span v-if="disc.year === newestYear" class="cd-sticker">NEW</span>
            </span>
            <span class="archive-disc-copy">
              <strong>{{ lang === 'ja' ? `${disc.year}年の記念ページ` : `${disc.year} 周年记录` }}</strong>
              <em>{{ lang === 'ja' ? 'この年の記念ページへ' : '进入当年的周年页面' }}&nbsp;<span aria-hidden="true">→</span></em>
            </span>
          </RouterLink>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { AnniversaryLang, AnniversaryRecordContent } from '@/composables/miletAnniversary'
import { ordinalSuffix } from './anniversaryDisplay'

const props = defineProps<{
  content: AnniversaryRecordContent
  /** 每一年的特典碟；anniversaryNo 算不出来时为 null，封面上不显示数字 */
  discs: Array<{ year: number; anniversaryNo: number | null }>
  routeLang: string
  lang: AnniversaryLang
}>()

const newestYear = computed(() => (props.discs.length ? Math.max(...props.discs.map((disc) => disc.year)) : null))
</script>

<style scoped>
/* 归档页：黎明前的天色（底色见 MiletAnniversaryView 的 .is-archive），每一年是一张特典碟 */
.section-eyebrow {
  color: var(--color-echo-lavender-deep);
  font-family: var(--font-accent);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.26em;
}

.archive-title { text-wrap: balance; word-break: auto-phrase; }

.archive-lead {
  color: color-mix(in srgb, var(--color-echo-navy) 80%, white);
  font-size: 1rem;
  line-height: 1.95;
}

/* ---------- 架子：每一格 = 盒子 + 露出的碟片，格子之间不留缝，隔板连成一条 ---------- */
.archive-shelf {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13.5rem, 17rem));
  row-gap: 3rem;
  margin-bottom: 0;
  padding: 0;
  list-style: none;
}

.archive-disc {
  display: block;
  padding-right: 1.75rem;
  border-radius: 0.75rem;
  color: inherit;
}

.archive-disc:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--color-echo-track-lavender) 60%, transparent);
  outline-offset: 6px;
}

.cd-stage {
  position: relative;
  display: block;
  aspect-ratio: 1.3 / 1;
}

/* 隔板：半透明的玻璃层板 */
.cd-stage::after {
  content: '';
  position: absolute;
  left: 0;
  right: -1.75rem;
  bottom: -0.75rem;
  height: 0.75rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), color-mix(in srgb, var(--color-echo-lavender-pale) 70%, white) 45%, color-mix(in srgb, var(--color-echo-lavender-soft) 55%, white));
  box-shadow: 0 14px 22px -12px color-mix(in srgb, var(--color-echo-lavender-deep) 55%, transparent), inset 0 -1px 0 rgba(255, 255, 255, 0.6);
}

/* ---------- 盒子 ---------- */
.cd-case {
  position: absolute;
  left: 0;
  bottom: 0;
  z-index: 2;
  width: 76.9%;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.5);
  padding: 2.5%;
  box-shadow: 0 30px 46px -30px color-mix(in srgb, var(--color-echo-lavender-deep) 80%, black), 0 0 0 1px rgba(255, 255, 255, 0.85);
  container-type: inline-size;
  transition: translate 220ms var(--anniversary-ease-out, ease-out), box-shadow 220ms ease;
}

.cd-case-hinge {
  position: absolute;
  inset: 0 auto 0 0;
  width: 7%;
  border-right: 1px solid rgba(255, 255, 255, 0.55);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.16) 40%, rgba(0, 0, 0, 0.16) 62%, rgba(255, 255, 255, 0.3));
}

.cd-case-gloss {
  position: absolute;
  inset: 0;
  background: linear-gradient(125deg, rgba(255, 255, 255, 0.42) 0, rgba(255, 255, 255, 0) 32%, rgba(255, 255, 255, 0) 70%, rgba(255, 255, 255, 0.16) 100%);
  pointer-events: none;
}

/* 封面：从清晨到夜晚的四段天色，对应周年页的四章 */
.cd-cover {
  position: relative;
  display: flex;
  height: 100%;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  border-radius: 2px;
  padding: 7% 7% 6% 12%;
  background:
    linear-gradient(
      180deg,
      var(--color-echo-dawn-light) 0,
      var(--color-echo-dawn-horizon) 21%,
      var(--color-echo-day-sky-mid) 27%,
      var(--color-echo-day-sky-top) 46%,
      var(--color-echo-dusk-sky-mid) 52%,
      var(--color-echo-dusk-coral) 70%,
      var(--color-echo-night-glow) 76%,
      var(--color-echo-night-sky-mid) 100%
    );
}

.cd-cover-head {
  display: flex;
  justify-content: space-between;
  color: color-mix(in srgb, var(--color-echo-navy) 78%, transparent);
  gap: 0.5em;
  font: 600 0.5rem/1 var(--font-accent);
  font-size: max(0.4rem, 5.2cqw);
  letter-spacing: 0.2em;
  white-space: nowrap;
}

.cd-cover-no {
  display: flex;
  align-items: flex-start;
  align-self: flex-start;
  margin-top: -4%;
  color: #fff;
  font-family: var(--font-display);
  font-size: 5rem;
  font-size: 58cqw;
  font-weight: 600;
  font-variant-numeric: lining-nums;
  line-height: 0.8;
  text-shadow: 0 6px 22px color-mix(in srgb, var(--color-echo-lavender-deep) 45%, transparent);
}

.cd-cover-no.is-long { font-size: 3.6rem; font-size: 42cqw; }

.cd-cover-ord {
  margin: 0.62em 0 0 0.12em;
  font-family: var(--font-accent);
  font-size: 0.17em;
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1;
}

.cd-cover-foot { display: block; color: #fff; }

.cd-cover-name {
  display: block;
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-size: 15cqw;
  font-style: italic;
  font-weight: 600;
  line-height: 1;
}

.cd-cover-meta {
  display: flex;
  justify-content: space-between;
  gap: 0.5em;
  margin-top: 3%;
  color: color-mix(in srgb, var(--color-echo-night-ink) 78%, transparent);
  font: 600 0.45rem/1 var(--font-accent);
  font-size: max(0.375rem, 4.4cqw);
  letter-spacing: 0.22em;
  white-space: nowrap;
}

/* 盒子很小（手机两列）时只留 ANNIVERSARY，编号放不下 */
@container (max-width: 10rem) {
  .cd-cover-head { letter-spacing: 0.14em; }
  .cd-cover-meta { letter-spacing: 0.16em; }
  .cd-cover-meta span:last-child { display: none; }
}

/* ---------- 碟片：从盒子后面露出，悬停时再滑出一点并转动 ---------- */
.cd-disc {
  position: absolute;
  left: 29%;
  bottom: 3.5%;
  z-index: 1;
  width: 70%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--anniv-disc-sheen);
  box-shadow: 0 22px 40px -26px color-mix(in srgb, var(--color-echo-lavender-deep) 80%, black), inset 0 0 0 1px rgba(255, 255, 255, 0.9);
  rotate: -18deg;
  transition: translate 420ms var(--anniversary-ease-out, ease-out), rotate 620ms var(--anniversary-ease-out, ease-out);
}

.cd-disc::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, transparent 0 3px, color-mix(in srgb, var(--color-echo-track-lavender) 9%, transparent) 3px 4px);
  -webkit-mask: radial-gradient(circle, transparent 0 37%, #000 37.5% 96%, transparent 96.5%);
  mask: radial-gradient(circle, transparent 0 37%, #000 37.5% 96%, transparent 96.5%);
}

.cd-disc::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(from 18deg, transparent 0 7%, rgba(255, 255, 255, 0.8) 11%, transparent 17% 50%, rgba(255, 255, 255, 0.6) 61%, transparent 67%);
  opacity: 0.75;
}

/* 碟面标签：和封面同一套四段天色，中心是孔 */
.cd-disc-label {
  position: absolute;
  inset: 28%;
  z-index: 1;
  border-radius: 50%;
  background:
    radial-gradient(circle, var(--color-echo-dawn-sky-mid) 0 15%, rgba(255, 255, 255, 0.85) 15.5% 19%, transparent 19.5%),
    linear-gradient(180deg, var(--color-echo-dawn-light), var(--color-echo-day-sky-top) 35%, var(--color-echo-dusk-coral) 66%, var(--color-echo-night-sky-mid));
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);
}

/* 最新一年的盒子上贴一张圆贴纸 */
.cd-sticker {
  position: absolute;
  left: 62%;
  bottom: 44%;
  z-index: 3;
  display: grid;
  width: 2.6rem;
  aspect-ratio: 1;
  place-items: center;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, var(--color-echo-gold-soft), var(--color-echo-gold) 75%);
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--color-echo-gold-deep) 80%, black), inset 0 0 0 2px rgba(255, 255, 255, 0.55);
  color: var(--color-echo-navy);
  font: 700 0.56rem/1 var(--font-accent);
  letter-spacing: 0.12em;
  rotate: -12deg;
}

.archive-disc:hover .cd-case,
.archive-disc:focus-visible .cd-case {
  translate: 0 -4px;
  box-shadow: 0 36px 50px -30px color-mix(in srgb, var(--color-echo-lavender-deep) 85%, black), 0 0 0 1px rgba(255, 255, 255, 0.95);
}

.archive-disc:hover .cd-disc,
.archive-disc:focus-visible .cd-disc {
  translate: 9% -4px;
  rotate: 70deg;
}

/* ---------- 说明 ---------- */
.archive-disc-copy {
  display: block;
  margin-top: 1.6rem;
}

.archive-disc-copy strong {
  display: block;
  color: var(--color-echo-navy);
  font-size: 1.05rem;
  font-weight: 700;
}

.archive-disc-copy em {
  display: block;
  margin-top: 0.35rem;
  color: var(--color-echo-lavender-deep);
  font-size: 0.85rem;
  font-style: normal;
}

.archive-disc-copy em span {
  display: inline-block;
  transition: translate 180ms ease;
}

.archive-disc:hover .archive-disc-copy em span { translate: 3px 0; }

@media (max-width: 639px) {
  .archive-shelf { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 2.5rem; }
  .archive-disc { padding-right: 1rem; }
  .cd-stage::after { right: -1rem; height: 0.6rem; bottom: -0.6rem; }
  .cd-sticker { width: 2.1rem; font-size: 0.5rem; }
  .archive-disc-copy { margin-top: 1.3rem; }
  .archive-disc-copy strong { font-size: 0.94rem; }
  .archive-disc-copy em { font-size: 0.78rem; }
}

@media (prefers-reduced-motion: reduce) {
  .cd-case,
  .cd-disc,
  .archive-disc-copy em span { transition: none; }
}
</style>
