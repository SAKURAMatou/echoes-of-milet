<template>
  <WallpaperDialog :title="guide.title" :close-label="text.close" @close="$emit('close')">
    <div class="min-h-0 flex-1 md:grid md:grid-cols-[190px_minmax(0,1fr)] max-md:overflow-y-auto">
      <nav class="border-echo-line-soft p-4 max-md:hidden md:border-r" :aria-label="guide.contents">
        <button
          v-for="section in guide.sections"
          :key="section.id"
          type="button"
          class="block min-h-11 w-full cursor-pointer rounded-control px-3 text-left text-[0.86rem] font-bold text-echo-muted hover:bg-echo-mist hover:text-echo-text"
          @click="jump(section.id)"
        >
          {{ section.title }}
        </button>
      </nav>
      <div ref="bodyRef" class="grid content-start gap-8 p-5 sm:p-7 md:overflow-y-auto">
        <section
          v-for="section in guide.sections"
          :key="section.id"
          :data-section="section.id"
          :class="section.desktop ? 'max-md:hidden' : ''"
        >
          <h3 class="font-serif text-[1.35rem] leading-tight text-echo-text-strong">
            {{ section.title }}
          </h3>
          <p v-if="section.intro" class="mt-2 text-[0.9rem] leading-[1.8] text-echo-muted">
            {{ section.intro }}
          </p>
          <WallpaperFeedback
            v-if="section.id === 'feedback'"
            class="mt-2 text-[0.9rem] leading-[1.8]"
          />
          <ol v-if="section.steps" class="mt-3 grid gap-3">
            <li v-for="(step, index) in section.steps" :key="step" class="flex gap-3">
              <span
                class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-echo-teal-deep font-accent text-[0.8rem] font-bold text-white"
                aria-hidden="true"
              >
                {{ index + 1 }}
              </span>
              <span class="pt-0.5 text-[0.92rem] leading-[1.75]">{{ step }}</span>
            </li>
          </ol>
          <dl v-if="section.items" class="mt-3 grid gap-3">
            <div
              v-for="[term, detail] in section.items"
              :key="term"
              class="grid gap-x-5 gap-y-0.5 sm:grid-cols-[9.5rem_minmax(0,1fr)]"
            >
              <dt class="text-[0.9rem] font-bold leading-[1.75]">{{ term }}</dt>
              <dd class="text-[0.9rem] leading-[1.75] text-echo-muted">{{ detail }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { useWallpaperGuide } from '@/composables/lang/wallpaperGuide'
import WallpaperDialog from './WallpaperDialog.vue'
import WallpaperFeedback from './WallpaperFeedback.vue'

defineEmits<{ close: [] }>()
const text = useWallpaperText()
const guide = useWallpaperGuide()
const bodyRef = ref<HTMLElement | null>(null)

function jump(id: string) {
  const body = bodyRef.value
  const target = body?.querySelector<HTMLElement>(`[data-section="${id}"]`)
  if (!body || !target) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const top = target.getBoundingClientRect().top - body.getBoundingClientRect().top - 24
  body.scrollBy({ top, behavior: reduced ? 'auto' : 'smooth' })
}
</script>
