<template>
  <article
    class="@container overflow-hidden rounded-lg bg-[linear-gradient(to_bottom_right,white,#ebf8ff,#bee3f8)] text-echo-text"
  >
    <header class="echo-room-hero relative isolate overflow-hidden px-4 py-8 sm:px-7 md:py-9">
      <div class="echo-room-hero-photo pointer-events-none absolute inset-0 -z-10"></div>
      <p class="font-accent text-xs font-semibold uppercase tracking-[0.18em] text-echo-teal">
        CURRENT: {{ text.title }}
      </p>
      <h1 class="milet-page-title-font mt-5 text-6xl leading-none text-echo-ink md:text-7xl">
        {{ text.title }}
      </h1>
      <p class="mt-5 max-w-[21.5rem] text-sm font-medium leading-7 text-slate-600">
        {{ text.lead }}
      </p>
    </header>

    <ul class="grid gap-5 px-4 py-6 sm:px-7 sm:py-7">
      <li v-for="entry in text.entries" :key="entry.key">
        <RouterLink
          :to="{ name: entry.routeName, params: { lang: route.params.lang || 'zh' } }"
          class="group grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] overflow-hidden rounded-[18px] border border-echo-teal/20 bg-white/75 text-echo-text no-underline transition hover:-translate-y-0.5 hover:border-echo-teal/45 hover:shadow-[0_24px_60px_-42px_rgba(15,23,42,0.42)] max-md:grid-cols-1"
        >
          <EchoRoomArt
            :kind="entry.key"
            class="h-full max-h-56 min-h-40 w-full bg-echo-mist max-md:max-h-40"
          />
          <div class="p-6 max-sm:p-5">
            <h2 class="font-serif text-[1.8rem] leading-tight text-echo-text-strong">
              {{ entry.title }}
            </h2>
            <p class="mt-2.5 text-[0.95rem] leading-[1.8] text-echo-muted">
              {{ entry.description }}
            </p>
            <p class="mt-2.5 text-[0.8rem] font-bold text-echo-teal-deep">{{ entry.meta }}</p>
            <span class="mt-4 inline-block font-bold group-hover:underline">
              {{ entry.cta }} <span aria-hidden="true">→</span>
            </span>
          </div>
        </RouterLink>
      </li>
    </ul>
  </article>
</template>

<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'

import EchoRoomArt from '@/components/milet/interactive/EchoRoomArt.vue'
import { useEchoRoomText } from '@/composables/lang/echoRoom'

const route = useRoute()
const text = useEchoRoomText()
</script>

<style scoped>
/* 与 Timeline、Live Archive 等页的 hero 同一套写法 */
.echo-room-hero {
  min-height: 18rem;
}

.echo-room-hero-photo {
  background:
    linear-gradient(
      90deg,
      rgba(255, 255, 255, 0.9),
      rgba(240, 249, 255, 0.08) 40%,
      rgba(255, 255, 255, 0.02)
    ),
    url('/background/echo-room-hero-bg.webp') center right / cover no-repeat;
  opacity: 0.94;
}

.echo-room-hero::after {
  content: '';
  pointer-events: none;
  position: absolute;
  inset: auto 2rem 1.35rem 2rem;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    color-mix(in srgb, var(--color-echo-gold-deep) 58%, transparent),
    color-mix(in srgb, var(--color-echo-gold-deep) 16%, transparent),
    transparent
  );
}

/* 平板和窄窗口：图案会伸到文字下面，把文字这一侧盖淡 */
@media (min-width: 768px) {
  @container (max-width: 47rem) {
    .echo-room-hero-photo {
      background:
        linear-gradient(90deg, rgba(255, 255, 255, 0.93) 18rem, rgba(240, 249, 255, 0.06) 29rem),
        url('/background/echo-room-hero-bg.webp') center right / cover no-repeat;
    }
  }
}

@media (max-width: 767px) {
  .echo-room-hero {
    min-height: 15rem;
  }

  .echo-room-hero-photo {
    background-position: 78% center;
    opacity: 0.3;
  }
}
</style>
