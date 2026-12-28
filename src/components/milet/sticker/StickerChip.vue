<template>
  <button
    type="button"
    class="min-h-11 cursor-pointer rounded-full border px-3.5 text-[0.84rem] font-bold disabled:cursor-not-allowed disabled:opacity-40"
    :class="
      active
        ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
        : 'border-echo-line-soft bg-white text-echo-text enabled:hover:border-echo-teal'
    "
    :aria-pressed="active"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
defineProps<{ active: boolean }>()
</script>
