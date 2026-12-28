<template>
  <div class="grid gap-4">
    <div>
      <div class="flex flex-wrap gap-2.5">
        <EchoButton track="sky" @click="$emit('choose')">{{ text.photo.upload }}</EchoButton>
        <EchoButton variant="outline" @click="$emit('album')">{{ text.photo.album }}</EchoButton>
      </div>
      <p class="mt-2 text-[0.8rem] leading-relaxed text-echo-muted">{{ text.photo.hint }}</p>
      <p v-if="photo.issue.value" role="alert" class="mt-1 text-[0.82rem] font-bold text-echo-rose">
        {{ text.photo.issues[photo.issue.value] }}
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2" role="group" :aria-label="text.photo.samples">
      <span class="text-[0.84rem] text-echo-muted">{{ text.photo.samples }}</span>
      <StickerChip
        v-for="id in SAMPLES"
        :key="id"
        :active="photo.sample.value === id"
        @click="photo.openSample(id)"
      >
        {{ text.photo.sampleNames[id] }}
      </StickerChip>
    </div>

    <div v-if="photo.picture.value && !photo.transparent.value" class="grid gap-1">
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <StickerChip :active="false" :disabled="busy" @click="$emit('repair')">
          {{ text.photo.repair }}
        </StickerChip>
        <label
          v-if="desktop"
          class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9rem] font-bold"
        >
          <input
            type="checkbox"
            class="h-5 w-5 accent-echo-teal"
            :checked="photo.fine.value"
            :disabled="busy"
            @change="photo.setFine(($event.target as HTMLInputElement).checked)"
          />
          {{ text.photo.fine }}
        </label>
      </div>
      <p v-if="desktop" class="text-[0.78rem] leading-relaxed text-echo-muted">
        {{ text.photo.fineNote }}
      </p>
    </div>

    <div
      v-if="adjustable"
      class="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-x-6 gap-y-3"
    >
      <WallpaperSlider v-model="scale" :label="text.photo.scale" :min="70" :max="150" suffix="%" />
      <WallpaperSlider v-model="adjust.x" :label="text.photo.x" :min="-1" :max="1" :step="0.02" />
      <WallpaperSlider v-model="adjust.y" :label="text.photo.y" :min="-1" :max="1" :step="0.02" />
      <div v-if="moved">
        <StickerChip :active="false" @click="Object.assign(adjust, createAdjust())">
          {{ text.photo.reset }}
        </StickerChip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import StickerChip from '@/components/milet/sticker/StickerChip.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { usePopCardText } from '@/composables/lang/popCard'
import { createAdjust, type PopAdjust } from '@/composables/popCard/types'
import type { PopPhoto, PopSample } from '@/composables/popCard/usePopPhoto'

const SAMPLES: PopSample[] = ['jean', 'milet-jean']

const props = defineProps<{
  photo: PopPhoto
  adjust: PopAdjust
  /** 立牌没有画框，不需要调位置 */
  adjustable: boolean
}>()
defineEmits<{ choose: []; album: []; repair: [] }>()

const text = usePopCardText()
/** 精细抠图占用内存大，手机上只提供快速抠图 */
const desktop = !window.matchMedia('(pointer: coarse)').matches
const busy = computed(() => props.photo.status.value !== 'idle')
const scale = computed({
  get: () => Math.round(props.adjust.scale * 100),
  set: (value) => {
    // eslint-disable-next-line vue/no-mutating-props -- 和表情包的位置一样，由页面传入同一个响应式对象
    props.adjust.scale = value / 100
  },
})
const moved = computed(
  () => props.adjust.scale !== 1 || props.adjust.x !== 0 || props.adjust.y !== 0,
)
</script>
