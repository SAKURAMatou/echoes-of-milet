<template>
  <div>
    <TransitionGroup
      ref="listRef"
      tag="div"
      class="relative flex flex-wrap items-center gap-2"
      move-class="transition-transform duration-200 motion-reduce:transition-none"
    >
      <button
        v-for="(photo, index) in photos"
        :key="photo.id"
        type="button"
        data-sort
        class="relative h-16 w-14 touch-pan-y select-none overflow-hidden rounded-control"
        :class="[
          index === active ? 'ring-3 ring-echo-teal' : 'opacity-75 hover:opacity-100',
          dragging === index
            ? 'z-10 scale-105 cursor-grabbing opacity-100 shadow-lg'
            : photos.length > 1
              ? 'cursor-grab'
              : 'cursor-pointer',
        ]"
        :aria-label="`${index + 1}. ${photo.name}`"
        :aria-pressed="index === active"
        @pointerdown="onPointerDown($event, index)"
        @click="active = index"
        @keydown="onKey($event, index)"
        @dragstart.prevent
      >
        <WallpaperThumb :source="photo.preview" />
        <span
          v-if="photos.length > 1"
          class="absolute left-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-echo-navy/75 px-1 text-[0.62rem] font-bold leading-none text-white"
          aria-hidden="true"
          >{{ index + 1 }}</span
        >
        <span
          v-if="photo.maskStatus === 'loading'"
          class="absolute inset-0 animate-pulse bg-white/60"
        ></span>
      </button>
      <button
        v-if="canAdd"
        key="add"
        type="button"
        class="grid h-16 w-14 cursor-pointer place-items-center rounded-control border border-dashed border-echo-line text-echo-teal-deep hover:border-echo-teal hover:bg-echo-mist/60 disabled:opacity-40"
        :disabled="loading"
        :aria-label="text.addMore"
        :title="text.addMore"
        @click="$emit('add')"
      >
        <WallpaperIcon name="plus" class="h-5 w-5" />
      </button>
    </TransitionGroup>
    <p v-if="photos.length > 1" class="mt-1.5 text-[0.76rem] text-echo-muted">
      {{ note }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, type ComponentPublicInstance } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import type { WallpaperPhoto } from '@/composables/wallpaper/types'
import { useSortable } from '@/composables/wallpaper/useSortable'
import WallpaperIcon from './WallpaperIcon.vue'
import WallpaperThumb from './WallpaperThumb.vue'

const props = defineProps<{
  photos: WallpaperPhoto[]
  canAdd: boolean
  loading: boolean
  note: string
}>()
const emit = defineEmits<{
  add: []
  move: [from: number, to: number]
  dragging: [active: boolean]
}>()
const active = defineModel<number>('active', { required: true })

const text = useWallpaperText()
const listRef = ref<ComponentPublicInstance | null>(null)
const { dragging, onPointerDown } = useSortable({
  container: computed(() => (listRef.value?.$el as HTMLElement) ?? null),
  move: (from, to) => emit('move', from, to),
  onDragging: (value, index) => {
    if (value) active.value = index
    emit('dragging', value)
  },
})

/** 键盘上用 Shift + 方向键换位 */
function onKey(event: KeyboardEvent, index: number) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (!step || !event.shiftKey) return
  event.preventDefault()
  event.stopPropagation()
  if (props.photos[index + step]) emit('move', index, index + step)
}
</script>
