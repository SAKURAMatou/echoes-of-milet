<template>
  <div class="grid gap-4">
    <div>
      <!-- 截取画面用的就是这个播放器，必须一直在页面上，iPhone 才肯解码 -->
      <div
        :class="
          opened
            ? 'grid justify-items-center overflow-hidden rounded-control bg-echo-night-water-deep'
            : 'sr-only'
        "
      >
        <div class="relative overflow-hidden" :style="videoStyle">
          <video
            :ref="bindVideo"
            muted
            playsinline
            preload="auto"
            class="h-full w-full"
            aria-hidden="true"
            tabindex="-1"
          ></video>
          <div
            v-if="cropStyle"
            class="absolute border-2 border-white shadow-[0_0_0_4000px_rgb(5_12_28/0.6)]"
            :style="cropStyle"
          ></div>
        </div>
      </div>
      <div class="flex flex-wrap gap-2" :class="opened && 'mt-3'">
        <template v-if="opened">
          <EchoButton :disabled="source.status.value === 'opening'" @click="$emit('clip')">
            {{ text.clip.title }}
          </EchoButton>
          <EchoButton :disabled="source.status.value === 'opening'" @click="$emit('crop')">
            {{ text.crop.title }}
          </EchoButton>
        </template>
        <EchoButton variant="outline" @click="$emit('choose')">
          {{ opened ? text.video.replace : text.video.add }}
        </EchoButton>
        <StickerChip v-if="opened && cropStyle" :active="false" @click="source.setCrop(null)">
          {{ text.crop.clear }}
        </StickerChip>
      </div>
      <p class="mt-2 text-[0.8rem] text-echo-muted">{{ text.video.hint }}</p>
      <p v-if="videoIssue" role="alert" class="mt-1 text-[0.82rem] font-bold text-echo-rose">
        {{ text.video.issues[videoIssue] }}
      </p>
    </div>

    <template v-if="opened">
      <p class="text-[0.86rem] tabular-nums">{{ range }}</p>
      <WallpaperSlider
        v-if="source.maxStart.value > 0.05 && source.maxStart.value <= SLIDER_SECONDS"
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
      <StickerCutoutPicker
        :on="source.cutout.value"
        :method="source.method.value"
        :frames="source.pictures.value.length"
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
import { fillText } from '@/composables/lang/wallpaper'
import { formatTime } from '@/composables/sticker/clipRange'
import type { CutoutIssue } from '@/composables/sticker/cutoutMethods'
import type { StickerVideo, VideoIssue } from '@/composables/sticker/useStickerVideo'
import StickerChip from './StickerChip.vue'
import StickerCutoutPicker from './StickerCutoutPicker.vue'

const props = defineProps<{ source: StickerVideo }>()
defineEmits<{ choose: []; clip: []; crop: [] }>()

/** 视频比这更长时滑杆对不准，只用选片段窗口 */
const SLIDER_SECONDS = 30

const text = useStickerText()
const range = computed(() =>
  fillText(text.value.clip.range, {
    start: formatTime(props.source.start.value),
    end: formatTime(props.source.start.value + props.source.length.value),
  }),
)
const opened = computed(() => props.source.duration.value > 0)
/** 播放器按画面比例定大小，框的百分比位置才能对上；最高 11rem */
const videoStyle = computed(() => {
  const { width, height } = props.source.frame.value
  const aspect = width / height
  return { width: `min(100%, ${(11 * aspect).toFixed(3)}rem)`, aspectRatio: aspect }
})
const cropStyle = computed(() => {
  const crop = props.source.crop.value
  if (!crop) return null
  const percent = (value: number) => `${value * 100}%`
  return {
    left: percent(crop.x),
    top: percent(crop.y),
    width: percent(crop.width),
    height: percent(crop.height),
  }
})
const isCutoutIssue = (issue: VideoIssue | null): issue is CutoutIssue =>
  issue === 'no-person' || issue === 'cutout' || issue === 'fine'
const cutoutIssue = computed(() => {
  const issue = props.source.issue.value
  return isCutoutIssue(issue) ? issue : null
})
const videoIssue = computed(() => {
  const issue = props.source.issue.value
  return isCutoutIssue(issue) ? null : issue
})

function bindVideo(element: Element | ComponentPublicInstance | null) {
  props.source.element.value = element as HTMLVideoElement | null
}

function setRange(key: 'start' | 'length', value: number) {
  props.source[key].value = value
  props.source.changeRange()
}
</script>
