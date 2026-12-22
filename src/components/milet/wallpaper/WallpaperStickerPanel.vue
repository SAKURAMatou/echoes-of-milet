<template>
  <div class="grid gap-5">
    <div class="grid grid-cols-3 gap-1.5">
      <WallpaperToolButton
        icon="person"
        :label="text.sticker.addSubject"
        :disabled="full || busy || !hasPhoto"
        @click="$emit('add-subject')"
      />
      <WallpaperToolButton
        icon="image"
        :label="text.sticker.addImage"
        :disabled="full || busy"
        @click="fileInputRef?.click()"
      />
      <WallpaperToolButton
        icon="text"
        :label="text.sticker.addText"
        :disabled="full || busy"
        @click="$emit('add-text')"
      />
      <input
        ref="fileInputRef"
        type="file"
        class="hidden"
        accept="image/png,image/webp,image/jpeg"
        @change="onFile"
      />
    </div>
    <p class="text-[0.82rem] leading-relaxed text-echo-muted">
      {{ sticker ? text.sticker.note : fillText(text.sticker.hint, { max: MAX_STICKERS }) }}
    </p>

    <template v-if="sticker">
      <div class="grid grid-cols-3 gap-1.5">
        <WallpaperToolButton
          row
          icon="flip"
          :label="text.flip"
          :active="sticker.flip"
          :aria-pressed="sticker.flip"
          @click="sticker.flip = !sticker.flip"
        />
        <WallpaperToolButton row icon="front" :label="text.sticker.front" @click="$emit('front')" />
        <WallpaperToolButton
          row
          icon="remove"
          :label="text.sticker.remove"
          @click="$emit('remove')"
        />
      </div>
      <WallpaperTextFields v-if="sticker.kind === 'text'" :sticker="sticker" />
      <WallpaperSlider
        v-model="sticker.size"
        :label="text.sticker.size"
        :min="6"
        :max="200"
        suffix="%"
      />
      <WallpaperSlider
        v-model="sticker.rotation"
        :label="text.sticker.rotation"
        :min="-180"
        :max="180"
        suffix="°"
      />
      <WallpaperOutlineFields :sticker="sticker" />
      <WallpaperSlider
        v-model="sticker.opacity"
        :label="text.sticker.opacity"
        :min="10"
        suffix="%"
      />
      <label class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9rem]">
        <input v-model="sticker.shadow" type="checkbox" class="h-5 w-5 accent-echo-teal" />
        {{ text.sticker.shadow }}
      </label>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { MAX_STICKERS } from '@/composables/wallpaper/stickers'
import type { WallpaperSticker } from '@/composables/wallpaper/types'
import WallpaperOutlineFields from './WallpaperOutlineFields.vue'
import WallpaperSlider from './WallpaperSlider.vue'
import WallpaperTextFields from './WallpaperTextFields.vue'
import WallpaperToolButton from './WallpaperToolButton.vue'

defineProps<{ full: boolean; busy: boolean; hasPhoto: boolean }>()
const emit = defineEmits<{
  'add-subject': []
  'add-image': [file: File]
  'add-text': []
  front: []
  remove: []
}>()
/** 当前选中的贴图；面板直接修改它的属性 */
const sticker = defineModel<WallpaperSticker | null>('sticker', { required: true })

const text = useWallpaperText()
const fileInputRef = ref<HTMLInputElement | null>(null)

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('add-image', file)
}
</script>
