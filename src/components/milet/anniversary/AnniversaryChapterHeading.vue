<template>
  <h2 class="anniv-heading" data-anniversary-heading tabindex="-1">
    <span v-if="parts.kind === 'years'" class="anniv-years">{{ parts.head }}</span>
    <span v-else-if="parts.kind === 'kicker'" class="anniv-kicker">{{ parts.head }}</span>
    <span v-if="parts.kind !== 'plain'" class="sr-only">{{ parts.separator }}</span>
    <span class="anniv-heading-title">{{ parts.title }}</span>
  </h2>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { splitChapterTitle } from './anniversaryDisplay'

const props = defineProps<{
  title: string
}>()

const parts = computed(() => splitChapterTitle(props.title))
</script>
