<template>
  <section
    id="liner-notes"
    class="scroll-mt-24 pt-16 md:pt-[88px]"
    aria-labelledby="site-home-notes-title"
  >
    <div class="mx-auto max-w-[1180px] px-5 sm:px-7 md:px-10 lg:px-8">
      <SiteHomeSectionHead part="PART 2 · BOOKLET" />

      <!-- 小册子：横线纸面，左上角贴一条和纸胶带 -->
      <div class="notes-paper">
        <span class="notes-tape" aria-hidden="true"></span>

        <div>
          <h2
            id="site-home-notes-title"
            class="m-0 font-display text-[clamp(2.4rem,4.2vw,3.4rem)] font-normal leading-none text-echo-navy"
          >
            Liner Notes
            <span class="mt-3.5 block font-serif text-[17px] tracking-[0.16em] text-echo-muted">
              {{ copy.notes.title }}
            </span>
          </h2>
          <p class="notes-quote">{{ copy.notes.quote }}</p>
          <p class="notes-sign">{{ copy.notes.sign }}</p>
          <div class="mt-[26px] flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <router-link
              v-echo-press
              :to="aboutLink"
              class="echo-obi inline-flex min-h-11 items-center gap-2.5 rounded-control bg-echo-navy px-[22px] font-accent text-[12.5px] font-semibold tracking-[0.14em] text-white transition duration-300 [--obi-track:var(--color-echo-track-sage)] hover:-translate-y-0.5 hover:bg-echo-blue-strong focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-echo-blue-strong"
            >
              {{ copy.notes.read }}
              <span class="echo-cta-arrow" aria-hidden="true">→</span>
            </router-link>
            <router-link
              v-echo-press
              :to="feedbackLink"
              class="echo-text-link inline-flex min-h-11 items-center gap-2.5 font-accent text-[12.5px] font-semibold tracking-[0.14em] text-echo-ink [--obi-track:var(--color-echo-track-sage)] hover:text-echo-blue-strong focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-echo-blue"
            >
              {{ copy.notes.feedback }}
              <span class="echo-cta-arrow" aria-hidden="true">→</span>
            </router-link>
          </div>
        </div>

        <ol class="notes-list">
          <li v-for="note in copy.notes.items" :key="note.en">
            <span class="notes-no" aria-hidden="true">{{ note.no }}</span>
            <div>
              <h3 class="notes-head">
                {{ note.title }}<span>{{ note.en }}</span>
              </h3>
              <p class="notes-body">{{ note.body }}</p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import SiteHomeSectionHead from './SiteHomeSectionHead.vue'
import { withLangParam } from '@/composables/useLangRoute'
import type { MiletLang } from '@/components/milet/home/types'
import { siteHomeCopy } from '@/config/siteHome'

const props = defineProps<{ lang: MiletLang }>()

const copy = computed(() => siteHomeCopy[props.lang])
const aboutLink = computed(() => withLangParam({ name: 'aboutMe' }, props.lang))
const feedbackLink = computed(() =>
  withLangParam({ name: 'aboutMe', hash: '#about-feedback' }, props.lang),
)
</script>

<style scoped>
.notes-paper {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.35fr);
  gap: 52px;
  margin-top: 30px;
  padding: 44px 48px;
  background-color: var(--color-echo-cream);
  background-image: repeating-linear-gradient(
    180deg,
    transparent 0 33px,
    color-mix(in srgb, var(--color-echo-gold-deep) 13%, transparent) 33px 34px
  );
  border: 1px solid var(--color-echo-paper);
  border-radius: 4px;
  box-shadow: 0 40px 70px -58px color-mix(in srgb, var(--color-echo-gold-deep) 70%, transparent);
}

.notes-tape {
  position: absolute;
  top: -12px;
  left: 56px;
  width: 112px;
  height: 26px;
  transform: rotate(-3deg);
  background: color-mix(in srgb, var(--color-echo-track-sage) 26%, rgb(255 255 255 / 0.55));
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
}

.notes-quote {
  margin: 26px 0 0;
  font-family: var(--font-hand);
  font-size: 18px;
  line-height: 2;
  color: var(--color-echo-body);
}

.notes-sign {
  margin: 8px 0 0;
  text-align: right;
  font-family: var(--font-display);
  font-size: 17px;
  font-style: italic;
  color: var(--color-echo-muted);
}

.notes-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.notes-list li {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  padding: 20px 0;
}

.notes-list li:first-child {
  padding-top: 4px;
}

.notes-list li + li {
  border-top: 1px solid color-mix(in srgb, var(--color-echo-gold-deep) 22%, transparent);
}

.notes-no {
  font: italic 400 20px/1.2 var(--font-display);
  color: var(--color-echo-gold-deep);
}

.notes-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin: 0;
  font: 600 18px/1.3 var(--font-serif);
  color: var(--color-echo-navy);
}

.notes-head span {
  font: 600 10px/1 var(--font-accent);
  letter-spacing: 0.26em;
  color: color-mix(in srgb, var(--color-echo-gold-deep) 70%, var(--color-echo-muted));
}

.notes-body {
  margin: 8px 0 0;
  font: 400 14px/1.85 var(--font-sans);
  color: var(--color-echo-muted);
}

@media (max-width: 767px) {
  .notes-paper {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
    padding: 32px 22px 18px;
  }

  .notes-tape {
    left: 26px;
  }

  .notes-quote {
    font-size: 16.5px;
  }
}
</style>
