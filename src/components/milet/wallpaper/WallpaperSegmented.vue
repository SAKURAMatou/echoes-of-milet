<template>
  <div class="flex gap-0.5 rounded-full bg-echo-mist p-1" role="group" :aria-label="label">
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      class="min-h-9 min-w-0 flex-1 cursor-pointer whitespace-nowrap rounded-full px-2.5 text-[0.82rem] font-bold"
      :class="model === item.id ? 'bg-white text-echo-teal-deep shadow-sm' : 'text-echo-muted'"
      :aria-pressed="model === item.id"
      @click="model = item.id"
    >
      {{ item.label }}
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string">
defineProps<{ items: { id: T; label: string }[]; label: string }>()
const model = defineModel<T>({ required: true })
</script>
