<template>
  <section
    class="mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-5xl flex-col justify-center rounded-lg bg-[linear-gradient(to_bottom_right,white,#ebf8ff,#bee3f8)] px-4 py-10 sm:px-8 sm:py-14"
  >
    <p class="font-accent text-[12px] font-semibold uppercase tracking-[.18em] text-echo-teal">
      CURRENT: 404
    </p>
    <h1
      class="milet-page-title-font mt-5 text-5xl leading-none text-echo-ink sm:text-6xl md:text-7xl"
    >
      Lost Track
    </h1>

    <!-- 装饰：渐弱的声波，表示没有找到这首曲目 -->
    <div class="mt-8 flex h-10 items-center gap-1.5" aria-hidden="true">
      <span
        v-for="(height, index) in WAVE_HEIGHTS"
        :key="index"
        class="w-px bg-echo-teal/45"
        :style="{ height: `${height}%` }"
      ></span>
      <span
        class="ml-1 h-px max-w-xs flex-1 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-teal)_45%,transparent),transparent)]"
      ></span>
    </div>

    <p class="mt-8 text-lg font-semibold text-echo-ink">{{ pageText.title }}</p>
    <p class="mt-3 max-w-2xl text-sm font-medium leading-7 text-slate-600">
      {{ pageText.description }}
    </p>
    <div class="mt-8 flex flex-wrap items-center gap-3">
      <EchoButton :to="{ name: 'home', params: { lang } }">{{ pageText.home }}</EchoButton>
      <EchoButton variant="outline" :to="{ name: 'milet', params: { lang } }">
        {{ pageText.milet }}
      </EchoButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { toUrlLang } from '@/composables/useLangRoute'

const WAVE_HEIGHTS = [38, 72, 100, 64, 88, 46, 70, 34, 52, 26, 38, 18, 26, 12, 16, 8]

const TEXT = {
  zh: {
    title: '没有找到这个页面',
    description: '链接可能有误，或者内容已经移动。可以回到首页，或从菜单里继续浏览。',
    home: '回到首页',
    milet: '看看 milet',
  },
  ja: {
    title: 'ページが見つかりません',
    description:
      'リンクが間違っているか、内容が移動した可能性があります。ホームに戻るか、メニューから続けてご覧ください。',
    home: 'ホームに戻る',
    milet: 'milet について',
  },
}

const route = useRoute()
const lang = computed(() => toUrlLang(String(route.params.lang || 'zh')))
const pageText = computed(() => TEXT[lang.value])
</script>
