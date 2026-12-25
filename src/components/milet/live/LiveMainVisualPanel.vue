<template>
  <figure
    class="relative overflow-hidden rounded-lg border border-[#d9b77c]/40 bg-[#061a2a] shadow-[0_28px_90px_-54px_rgba(64,126,170,0.92)]"
  >
    <img
      :src="imageUrl || pendingMainVisualUrl(lang)"
      :alt="imageAlt"
      class="h-full min-h-[18rem] w-full object-cover"
      :class="{ 'object-contain p-3': imageUrl && fitMode === 'contain' }"
    />
    <figcaption
      v-if="credit"
      class="absolute bottom-3 right-3 rounded bg-[#031322]/72 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-[#d8e8f3] backdrop-blur"
    >
      {{ credit }}
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import {
  pendingMainVisualAlt,
  pendingMainVisualUrl,
  resolveLiveImageUrl,
  type LiveEventDetail,
  type LiveImage,
} from '@/composables/liveArchive'
import { toUrlLang } from '@/composables/useLangRoute'

const props = defineProps<{
  event: LiveEventDetail
}>()

const route = useRoute()
const lang = computed(() => toUrlLang(String(route.params.lang || '')))
const imageUrl = computed(() => resolveLiveImageUrl(props.event.mainVisual))
const visual = computed(() =>
  props.event.mainVisual && typeof props.event.mainVisual === 'object'
    ? (props.event.mainVisual as LiveImage)
    : null,
)
const imageAlt = computed(() =>
  imageUrl.value
    ? visual.value?.alt || props.event.mainVisualAlt || props.event.title || 'Live visual'
    : pendingMainVisualAlt(lang.value),
)
const credit = computed(() => visual.value?.credit || props.event.mainVisualCredit || '')
const fitMode = computed(() => visual.value?.fitMode || props.event.mainVisualFitMode || 'cover')
</script>
