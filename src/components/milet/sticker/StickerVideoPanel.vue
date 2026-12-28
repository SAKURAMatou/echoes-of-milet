<template>
  <div class="grid gap-4">
    <div>
      <!-- 截取画面用的就是这个播放器，必须一直在页面上，iPhone 才肯解码 -->
      <video
        :ref="bindVideo"
        muted
        playsinline
        preload="auto"
        class="max-h-44 w-full rounded-control bg-echo-night-water-deep object-contain"
        :class="opened ? '' : 'sr-only'"
        aria-hidden="true"
        tabindex="-1"
      ></video>
      <EchoButton variant="outline" :class="opened && 'mt-3'" @click="$emit('choose')">
        {{ opened ? text.video.replace : text.video.add }}
      </EchoButton>
      <p class="mt-2 text-[0.8rem] text-echo-muted">{{ text.video.hint }}</p>
      <p v-if="videoIssue" role="alert" class="mt-1 text-[0.82rem] font-bold text-echo-rose">
        {{ text.video.issues[videoIssue] }}
      </p>
    </div>

    <template v-if="opened">
      <WallpaperSlider
        v-if="source.maxStart.value > 0.05"
        :model-value="source.start.value"
        :label="text.video.start"
        :max="Math.floor(source.maxStart.value * 10) / 10"
        :step="0.1"
        :suffix="text.video.seconds"
        @update:model-value="setRange('start', $event)"
      />
      <WallpaperSlider
        v-if="source.maxLength.value > source.minLength.value"
        :model-value="source.length.value"
        :label="text.video.length"
        :min="source.minLength.value"
        :max="Math.floor(source.maxLength.value * 10) / 10"
        :step="0.1"
        :suffix="text.video.seconds"
        @update:model-value="setRange('length', $event)"
      />
      <StickerCutoutToggle
        :on="source.cutout.value"
        :issue="cutoutIssue"
        @change="source.setCutout($event)"
      />
      <div class="grid gap-1.5">
        <p class="text-[0.86rem]">{{ text.video.play }}</p>
        <WallpaperSegmented
          :model-value="source.boomerang.value ? 'boomerang' : 'once'"
          :label="text.video.play"
          :items="[
            { id: 'once', label: text.video.once },
            { id: 'boomerang', label: text.video.boomerang },
          ]"
          @update:model-value="source.boomerang.value = $event === 'boomerang'"
        />
      </div>
      <div class="grid gap-1.5">
        <p class="text-[0.86rem]">{{ text.video.speed }}</p>
        <WallpaperSegmented
          v-model="source.speed.value"
          :label="text.video.speed"
          :items="[
            { id: '1', label: '1×' },
            { id: '1.5', label: '1.5×' },
            { id: '2', label: '2×' },
          ]"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, type ComponentPublicInstance } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { useStickerText } from '@/composables/lang/sticker'
import type { StickerVideo } from '@/composables/sticker/useStickerVideo'
import StickerCutoutToggle from './StickerCutoutToggle.vue'

const props = defineProps<{ source: StickerVideo }>()
defineEmits<{ choose: [] }>()

const text = useStickerText()
const opened = computed(() => props.source.duration.value > 0)
const cutoutIssue = computed(() => {
  const issue = props.source.issue.value
  return issue === 'no-person' || issue === 'cutout' ? issue : null
})
const videoIssue = computed(() => {
  const issue = props.source.issue.value
  return issue && issue !== 'no-person' && issue !== 'cutout' ? issue : null
})

function bindVideo(element: Element | ComponentPublicInstance | null) {
  props.source.element.value = element as HTMLVideoElement | null
}

function setRange(key: 'start' | 'length', value: number) {
  props.source[key].value = value
  props.source.changeRange()
}
</script>
