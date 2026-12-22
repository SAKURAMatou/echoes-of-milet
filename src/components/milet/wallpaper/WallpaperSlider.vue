<template>
  <label class="grid gap-1.5 text-[0.86rem] text-echo-text">
    <span class="flex items-baseline justify-between gap-3">
      <span>{{ label }}</span>
      <output class="font-accent text-[0.76rem] tabular-nums text-echo-muted">{{ display }}</output>
    </span>
    <input
      type="range"
      class="h-8 w-full cursor-pointer accent-echo-teal"
      :min="min"
      :max="max"
      :step="step"
      :value="model"
      @input="model = Number(($event.target as HTMLInputElement).value)"
    />
  </label>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{ label: string; min?: number; max?: number; step?: number; suffix?: string }>(),
  { min: 0, max: 100, step: 1, suffix: '' },
)
const model = defineModel<number>({ required: true })
const display = computed(() => `${Number(model.value.toFixed(2))}${props.suffix}`)
</script>
