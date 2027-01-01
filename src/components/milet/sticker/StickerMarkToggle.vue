<template>
  <div>
    <label class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.86rem]">
      <input v-model="on" type="checkbox" class="h-5 w-5 accent-echo-teal" />
      {{ text.look.mark }}
    </label>
    <p class="text-[0.78rem] leading-relaxed text-echo-muted">{{ text.look.markNote }}</p>
  </div>
</template>

<script setup lang="ts">
import { useStickerText } from '@/composables/lang/sticker'

const on = defineModel<boolean>({ required: true })
const text = useStickerText()
</script>
