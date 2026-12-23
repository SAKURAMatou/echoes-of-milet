<template>
  <li class="flex min-w-0 flex-col rounded-control border border-echo-line-soft bg-white">
    <div class="grid h-36 place-items-center rounded-t-control bg-echo-mist p-2.5">
      <WallpaperDesignThumb
        :design="design"
        class="h-full max-w-full rounded-[3px] shadow-md"
        :style="{ aspectRatio: `${design.width} / ${design.height}` }"
      />
    </div>
    <div class="grid gap-2 p-3">
      <slot :summary="summary" />
      <div class="flex items-center gap-1.5">
        <EchoButton class="flex-1" @click="$emit('use')">{{ text.designs.use }}</EchoButton>
        <slot name="actions" />
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { imageSlots, requiredSlots, type WallpaperDesign } from '@/composables/wallpaper/design'
import WallpaperDesignThumb from './WallpaperDesignThumb.vue'

const props = defineProps<{ design: WallpaperDesign }>()
defineEmits<{ use: [] }>()

const text = useWallpaperText()
const summary = computed(() => {
  const { design } = props
  const count = requiredSlots(design.slots) + imageSlots(design)
  return `${text.value.mode[design.mode]} · ${fillText(text.value.designs.count, { count })}`
})
</script>
