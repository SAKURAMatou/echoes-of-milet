<template>
  <section ref="root" :id="sectionId || undefined" class="mt-16 scroll-mt-24">
    <div class="flex flex-wrap gap-x-4 gap-y-2 items-baseline">
      <div class="section-kicker">official</div>
      <h2 class="font-serif text-3xl text-echo-text">{{ official.title }}</h2>
      <!-- <p class="max-w-[360px] text-sm leading-6 text-echo-muted sm:text-right">
        {{ official.body }}
      </p> -->
    </div>

    <div class="mt-7 space-y-8">
      <section
        class="overflow-hidden rounded-lg border border-white/70 bg-white/58 p-4 shadow-[0_18px_54px_-44px_rgba(31,41,55,0.8)] sm:p-5"
      >
        <div class="flex items-center justify-between gap-4">
          <div class="text-sm font-semibold uppercase text-echo-rose">official sns</div>
          <div
            class="h-px flex-1 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-rose)_28%,transparent),transparent)]"
          ></div>
        </div>
        <div class="mt-5 grid gap-5 md:grid-cols-2">
          <div
            class="min-w-0 overflow-hidden rounded-lg border border-white/70 bg-white/62 p-3 sm:p-4"
          >
            <a
              :href="official.instagramProfileUrl"
              target="_blank"
              rel="noreferrer"
              class="mb-3 flex min-w-0 flex-wrap items-center gap-3 text-base font-semibold text-echo-text"
            >
              <img :src="instagramIcon" alt="" class="h-8 w-8 object-contain" />
              Instagram
              <span class="text-xs font-normal text-echo-muted">@milet_music</span>
            </a>
            <div
              ref="instagramContainer"
              class="official-embed min-h-[280px] max-w-full overflow-hidden rounded-lg"
            ></div>
          </div>

          <div
            class="min-w-0 overflow-hidden rounded-lg border border-white/70 bg-white/62 p-3 sm:p-4"
          >
            <a
              :href="official.twitterProfileUrl"
              target="_blank"
              rel="noreferrer"
              class="mb-3 flex min-w-0 flex-wrap items-center gap-3 text-base font-semibold text-echo-text"
            >
              <img :src="twitterIcon" alt="" class="h-8 w-8 object-contain" />
              X / Twitter
              <span class="text-xs font-normal text-echo-muted">@milet_music</span>
            </a>
            <div
              ref="twitterContainer"
              class="official-embed min-h-[280px] max-w-full overflow-hidden rounded-lg"
            ></div>
          </div>
        </div>
      </section>

      <section
        class="overflow-hidden rounded-lg border border-white/70 bg-white/58 p-4 shadow-[0_18px_54px_-44px_rgba(31,41,55,0.8)] sm:p-5"
      >
        <div class="flex items-center justify-between gap-4">
          <div class="text-sm font-semibold uppercase text-echo-teal">official website</div>
          <div
            class="h-px flex-1 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-echo-teal)_28%,transparent),transparent)]"
          ></div>
        </div>
        <div class="mt-5 grid gap-4 md:grid-cols-2">
          <a
            v-for="site in official.sites"
            :key="site.id"
            :href="site.href"
            target="_blank"
            rel="noreferrer"
            class="group overflow-hidden rounded-lg border border-white/70 bg-white/68 shadow-[0_18px_54px_-44px_rgba(31,41,55,0.82)] transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
          >
            <div class="aspect-[1.91/1] overflow-hidden bg-[#eef8fa]">
              <img
                :src="site.image"
                :alt="site.imageAlt"
                loading="lazy"
                decoding="async"
                class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
              />
            </div>
            <div class="px-4 py-4">
              <div class="text-sm font-semibold uppercase text-echo-teal">{{ site.type }}</div>
              <h3 class="mt-1 text-base font-semibold text-echo-text">{{ site.label }}</h3>
              <p class="mt-2 text-sm leading-6 text-echo-muted">{{ site.description }}</p>
            </div>
          </a>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import instagramIcon from '@/assets/nav-instagram-4.png'
import twitterIcon from '@/assets/nav-twitter-4.png'
import { loadInstagramEmbed, loadTwitterEmbed } from '@/composables/useOfficialEmbeds'
import type { MiletHomeOfficialViewSection } from './types'

const props = withDefaults(
  defineProps<{
    official: MiletHomeOfficialViewSection
    sectionId?: string | null
  }>(),
  {
    sectionId: 'links',
  },
)

const instagramContainer = ref<HTMLElement | null>(null)
const twitterContainer = ref<HTMLElement | null>(null)
const root = ref<HTMLElement | null>(null)
let embedObserver: IntersectionObserver | null = null
let embedsInitialized = false

async function renderEmbeds() {
  await Promise.all([
    loadInstagramEmbed(instagramContainer.value, props.official.insPost),
    loadTwitterEmbed(twitterContainer.value, props.official.twitterPost),
  ])
}

function initializeEmbeds() {
  if (embedsInitialized) return

  embedsInitialized = true
  embedObserver?.disconnect()
  embedObserver = null
  void renderEmbeds()
}

onMounted(() => {
  if (!('IntersectionObserver' in window)) {
    initializeEmbeds()
    return
  }

  embedObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        initializeEmbeds()
      }
    },
    {
      rootMargin: '600px 0px',
    },
  )

  if (root.value) {
    embedObserver.observe(root.value)
  }
})

watch(
  () => [props.official.insPost, props.official.twitterPost],
  () => {
    if (embedsInitialized) {
      void renderEmbeds()
    }
  },
)

onBeforeUnmount(() => {
  embedObserver?.disconnect()
  embedObserver = null
})
</script>

<style scoped>
.section-kicker {
  color: var(--color-echo-teal);
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

.official-embed :deep(.instagram-media),
.official-embed :deep(.twitter-tweet),
.official-embed :deep(iframe) {
  max-width: 100% !important;
  min-width: 0 !important;
  width: 100% !important;
}
</style>
