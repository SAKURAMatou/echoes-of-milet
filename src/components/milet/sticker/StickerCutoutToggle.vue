<template>
  <div>
    <label class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9rem] font-bold">
      <input
        type="checkbox"
        class="h-5 w-5 accent-echo-teal"
        :checked="on"
        :disabled="disabled"
        @change="$emit('change', ($event.target as HTMLInputElement).checked)"
      />
      {{ text.cutout.label }}
      <span v-if="working" class="font-normal text-echo-muted">{{ text.cutout.working }}</span>
    </label>
    <p v-if="issue" role="alert" class="text-[0.8rem] font-bold text-echo-rose">
      {{ text.cutout[issue] }}
    </p>
    <p v-else class="text-[0.78rem] leading-relaxed text-echo-muted">{{ text.cutout.note }}</p>
  </div>
</template>

<script setup lang="ts">
import { useStickerText } from '@/composables/lang/sticker'

defineProps<{
  on: boolean
  working?: boolean
  disabled?: boolean
  issue: 'no-person' | 'cutout' | null
}>()
defineEmits<{ change: [on: boolean] }>()

const text = useStickerText()
</script>
