<template>
  <div class="flex items-center gap-3">
    <a
      :href="router.resolve(target).href"
      class="group grid h-9 w-9 shrink-0 place-items-center rounded-full border border-echo-teal/25 bg-white/85 text-echo-teal-deep transition-colors hover:border-echo-teal/60 hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200/70 max-lg:h-11 max-lg:w-11"
      :title="text.back[to]"
      :aria-label="text.back[to]"
      @click="returnTo($event, target)"
    >
      <svg
        class="h-[1.15rem] w-[1.15rem] transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </a>
    <span class="text-[0.76rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
      {{ section }}
    </span>
  </div>
</template>

<script setup lang="ts">
/** Echo Room 里每个模块页顶部的返回按钮和模块名；按钮只有符号，去向写在悬停提示和读屏文字里 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useEchoRoomText } from '@/composables/lang/echoRoom'
import { useReturnTo } from '@/composables/useReturnTo'

const props = withDefaults(
  defineProps<{ section: string; to?: 'miletEchoRoom' | 'miletSongGuess' }>(),
  { to: 'miletEchoRoom' },
)

const route = useRoute()
const router = useRouter()
const returnTo = useReturnTo()
const text = useEchoRoomText()
const target = computed(() => ({
  name: props.to,
  params: { lang: String(route.params.lang || 'zh') },
}))
</script>
