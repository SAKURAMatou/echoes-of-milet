<template>
  <div class="grid gap-4">
    <div>
      <div v-if="images.length" class="flex flex-wrap items-center gap-2">
        <button
          v-for="(image, index) in images"
          :key="image.id"
          type="button"
          class="relative h-16 w-14 cursor-pointer overflow-hidden rounded-control"
          :class="
            image.id === selected?.id ? 'ring-3 ring-echo-teal' : 'opacity-75 hover:opacity-100'
          "
          :aria-label="fillText(text.image.select, { no: index + 1 })"
          :aria-pressed="image.id === selected?.id"
          @click="source.selectedId.value = image.id"
        >
          <WallpaperThumb :source="image.patched ?? image.preview" />
          <span
            v-if="image.status !== 'idle'"
            class="absolute inset-0 animate-pulse bg-white/60"
          ></span>
        </button>
        <button
          v-if="images.length < MAX_IMAGES"
          type="button"
          class="grid h-16 w-14 cursor-pointer place-items-center rounded-control border border-dashed border-echo-line text-2xl text-echo-teal-deep hover:border-echo-teal"
          :aria-label="text.image.addMore"
          :title="text.image.addMore"
          @click="$emit('choose')"
        >
          +
        </button>
      </div>
      <EchoButton v-else variant="outline" @click="$emit('choose')">{{
        text.image.add
      }}</EchoButton>
      <p class="mt-2 text-[0.8rem] text-echo-muted">
        <template v-if="source.loading.value">{{ text.image.loading }}</template>
        <template v-else>
          <template v-if="images.length">
            {{ fillText(text.image.count, { count: images.length, max: MAX_IMAGES }) }} ·
          </template>
          {{ text.image.hint }}
        </template>
      </p>
      <p
        v-if="source.issue.value"
        role="alert"
        class="mt-1 text-[0.82rem] font-bold text-echo-rose"
      >
        {{ fillText(text.image.issues[source.issue.value], { max: MAX_IMAGES }) }}
      </p>
    </div>

    <template v-if="selected">
      <div class="flex flex-wrap gap-2">
        <template v-if="images.length > 1">
          <StickerChip
            :active="false"
            :disabled="images[0].id === selected.id"
            @click="source.move(selected.id, -1)"
          >
            {{ text.image.earlier }}
          </StickerChip>
          <StickerChip
            :active="false"
            :disabled="images[images.length - 1].id === selected.id"
            @click="source.move(selected.id, 1)"
          >
            {{ text.image.later }}
          </StickerChip>
        </template>
        <StickerChip :active="false" @click="source.remove(selected.id)">
          {{ text.image.remove }}
        </StickerChip>
        <StickerChip
          :active="false"
          :disabled="selected.status !== 'idle'"
          @click="$emit('repair')"
        >
          {{ text.image.repair }}
        </StickerChip>
      </div>

      <div>
        <EchoButton variant="outline" @click="$emit('rewrite')">{{
          text.image.rewrite
        }}</EchoButton>
        <p class="mt-1.5 text-[0.78rem] leading-relaxed text-echo-muted">
          {{ text.image.rewriteNote }}
        </p>
      </div>

      <StickerCutoutPicker
        :on="selected.cutout"
        :method="selected.method"
        :status="selected.status"
        :percent="selected.percent"
        :issue="selected.issue"
        @change="source.setCutout(selected, $event)"
      />

      <WallpaperSlider
        v-if="images.length > 1"
        v-model="source.interval.value"
        :label="text.image.interval"
        :min="0.1"
        :max="1.5"
        :step="0.1"
        :suffix="text.video.seconds"
      />
      <div v-else>
        <p class="text-[0.86rem]">{{ text.image.motion }}</p>
        <div class="mt-2 flex flex-wrap gap-2" role="group" :aria-label="text.image.motion">
          <StickerChip
            v-for="item in STICKER_MOTIONS"
            :key="item"
            :active="source.motion.value === item"
            @click="source.motion.value = item"
          >
            {{ text.image.motions[item] }}
          </StickerChip>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import WallpaperThumb from '@/components/milet/wallpaper/WallpaperThumb.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { STICKER_MOTIONS } from '@/composables/sticker/timeline'
import { MAX_IMAGES } from '@/composables/sticker/types'
import type { StickerImages } from '@/composables/sticker/useStickerImages'
import StickerChip from './StickerChip.vue'
import StickerCutoutPicker from './StickerCutoutPicker.vue'

const props = defineProps<{ source: StickerImages }>()
defineEmits<{ choose: []; repair: []; rewrite: [] }>()

const text = useStickerText()
const images = computed(() => props.source.images.value)
const selected = computed(() => props.source.selected.value)
</script>
