<template>
  <dialog
    ref="dialogRef"
    class="m-auto h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden bg-white p-0 text-echo-text open:flex sm:h-[min(860px,92dvh)] sm:w-[min(960px,94vw)] sm:rounded-lg"
    :aria-label="title"
    @cancel.prevent="$emit('close')"
  >
    <header
      class="flex shrink-0 items-center justify-between gap-4 border-b border-echo-line-soft px-4 py-3 sm:px-5"
    >
      <h2 class="font-serif text-xl text-echo-text-strong">{{ title }}</h2>
      <button
        type="button"
        class="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-2xl text-echo-muted hover:bg-echo-mist"
        :aria-label="closeLabel"
        @click="$emit('close')"
      >
        ×
      </button>
    </header>
    <slot />
  </dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps<{ title: string; closeLabel: string }>()
defineEmits<{ close: [] }>()
const dialogRef = ref<HTMLDialogElement | null>(null)

onMounted(() => dialogRef.value?.showModal())
onBeforeUnmount(() => dialogRef.value?.close())
</script>
