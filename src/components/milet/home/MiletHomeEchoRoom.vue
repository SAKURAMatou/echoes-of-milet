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
      <EchoButton variant="link" class="mt-4" :to="{ name: 'miletEchoRoom', params: { lang } }">
        {{ text.all }}
      </EchoButton>
    </div>
    <!-- 每屏上下两个，其余左右滑动；高度不随模块数量变化，也不会截住页面的上下滚动 -->
    <HorizontalScrollHint
      class="[--scroll-hint-edge-bg:rgb(252_253_253/0.55)]"
      content-class="snap-x snap-mandatory overscroll-x-contain py-1"
      :scroll-ratio="0.9"
      :left-aria-label="text.previous"
      :right-aria-label="text.next"
    >
      <ul class="grid auto-cols-[calc(100%-2.75rem)] grid-flow-col grid-rows-2 gap-3.5">
        <li v-for="entry in text.entries" :key="entry.key" class="snap-start">
          <RouterLink
            :to="{ name: entry.routeName, params: { lang } }"
            class="grid h-full grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-4 overflow-hidden rounded-[18px] border border-echo-teal/15 bg-white/75 text-echo-text no-underline transition hover:-translate-y-0.5 hover:border-echo-teal/35 hover:shadow-[0_24px_60px_-42px_rgba(15,23,42,0.42)] max-xl:grid-cols-[minmax(0,1fr)_5.5rem] max-xl:gap-3"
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
    </HorizontalScrollHint>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import HorizontalScrollHint from '@/components/common/HorizontalScrollHint.vue'
import EchoButton from '@/components/interaction/EchoButton.vue'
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
const lang = computed(() => String(route.params.lang || 'zh'))
const text = useEchoRoomText()
</script>
