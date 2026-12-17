<template>
  <section :id="sectionId || undefined" class="mt-16 grid gap-3 sm:grid-cols-2 lg:hidden">
    <RouterLink
      v-for="entry in entries"
      :key="entry.id"
      :to="entry.to"
      class="rounded-lg border border-white/70 bg-white/75 p-5"
    >
      <h3 class="font-serif text-2xl text-echo-text">{{ entry.title }}</h3>
      <p class="mt-2 text-sm text-echo-muted">{{ entry.body }}</p>
    </RouterLink>
  </section>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { MiletHomeEntryViewItem } from './types'

withDefaults(
  defineProps<{
    entries: MiletHomeEntryViewItem[]
    sectionId?: string | null
  }>(),
  {
    sectionId: 'entry',
  },
)
</script>
