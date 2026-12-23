<template>
  <article class="px-6 py-10 text-echo-text max-sm:px-[18px] max-sm:py-[30px]">
    <header>
      <div class="text-[0.78rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
        with miles
      </div>
      <h1
        class="milet-page-title-font mt-3 text-[clamp(3rem,8vw,5rem)] leading-none text-echo-text-strong"
      >
        {{ text.title }}
      </h1>
      <p class="mt-[22px] max-w-[560px] text-[1.02rem] leading-[1.9] text-echo-muted">
        {{ text.lead }}
      </p>
    </header>

    <ul class="mt-9 grid gap-5">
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
