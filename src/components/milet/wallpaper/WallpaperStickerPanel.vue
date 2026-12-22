<template>
  <div class="grid gap-5">
    <div class="flex flex-wrap gap-2.5">
      <EchoButton
        variant="outline"
        :disabled="full || busy || !hasPhoto"
        @click="$emit('add-subject')"
      >
        {{ text.sticker.addSubject }}
      </EchoButton>
      <EchoButton variant="outline" :disabled="full || busy" @click="fileInputRef?.click()">
        {{ text.sticker.addImage }}
      </EchoButton>
      <EchoButton variant="outline" :disabled="full || busy" @click="$emit('add-text')">
        {{ text.sticker.addText }}
      </EchoButton>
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
      <div class="flex flex-wrap gap-x-5 gap-y-2">
        <EchoButton variant="link" @click="sticker.flip = !sticker.flip">{{
          text.flip
        }}</EchoButton>
        <EchoButton variant="link" @click="$emit('front')">{{ text.sticker.front }}</EchoButton>
        <EchoButton variant="link" @click="$emit('remove')">{{ text.sticker.remove }}</EchoButton>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { MAX_STICKERS } from '@/composables/wallpaper/stickers'
import type { WallpaperSticker } from '@/composables/wallpaper/types'
import WallpaperOutlineFields from './WallpaperOutlineFields.vue'
import WallpaperSlider from './WallpaperSlider.vue'
import WallpaperTextFields from './WallpaperTextFields.vue'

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
