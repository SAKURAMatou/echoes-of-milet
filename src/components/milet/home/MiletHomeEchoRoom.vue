<template>
  <section
    :id="sectionId || undefined"
    class="mt-4 grid grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] items-start gap-6 border-t border-echo-teal/15 pt-[30px] max-md:grid-cols-1"
  >
    <div>
      <div class="text-[0.78rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
        with miles
      </div>
      <h2 class="mt-2 font-serif text-[clamp(2.2rem,5vw,3.35rem)] leading-none text-echo-text">
        {{ text.title }}
      </h2>
      <p class="mt-3.5 max-w-[560px] text-[0.95rem] leading-[1.8] text-echo-muted">
        {{ text.lead }}
      </p>
    </div>
    <ul class="grid gap-3.5">
      <li v-for="entry in text.entries" :key="entry.key">
        <RouterLink
          :to="{ name: entry.routeName, params: { lang: route.params.lang || 'zh' } }"
          class="grid grid-cols-[minmax(0,1fr)_8.5rem] items-center gap-4 overflow-hidden rounded-[18px] border border-echo-teal/15 bg-white/75 text-echo-text no-underline transition hover:-translate-y-0.5 hover:border-echo-teal/35 hover:shadow-[0_24px_60px_-42px_rgba(15,23,42,0.42)] max-sm:grid-cols-[minmax(0,1fr)_6rem]"
        >
          <span class="grid gap-1 py-4 pl-[18px]">
            <strong class="text-[1.05rem]">{{ entry.title }}</strong>
            <span class="text-[0.84rem] leading-[1.7] text-echo-muted">
              {{ entry.description }}
            </span>
            <small class="text-[0.72rem] font-extrabold text-echo-teal-deep">
              {{ entry.meta }}
            </small>
          </span>
          <EchoRoomArt :kind="entry.key" class="h-full min-h-28 w-full bg-echo-mist p-2" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'

import EchoRoomArt from '@/components/milet/interactive/EchoRoomArt.vue'
import { useEchoRoomText } from '@/composables/lang/echoRoom'

withDefaults(
  defineProps<{
    sectionId?: string | null
  }>(),
  {
    sectionId: 'echo-room',
  },
)

const route = useRoute()
const text = useEchoRoomText()
</script>
