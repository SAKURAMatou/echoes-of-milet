<template>
  <div class="grid gap-1.5">
    <p class="text-[0.86rem]">{{ text.cutout.label }}</p>
    <WallpaperSegmented
      :model-value="choice"
      :label="text.cutout.label"
      :items="choices.map((id) => ({ id, label: text.cutout.choices[id] }))"
      @update:model-value="$emit('change', $event)"
    />
    <p v-if="issue" role="alert" class="text-[0.8rem] font-bold text-echo-rose">
      {{ text.cutout[issue] }}
    </p>
    <p
      v-else
      class="text-[0.78rem] leading-relaxed text-echo-muted"
      :role="status === 'idle' ? undefined : 'status'"
    >
      {{ note }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import {
  FINE_SECONDS,
  type CutoutChoice,
  type CutoutIssue,
  type CutoutMethod,
} from '@/composables/sticker/cutoutMethods'

const props = withDefaults(
  defineProps<{
    on: boolean
    method: CutoutMethod
    issue: CutoutIssue | null
    /** 视频的进度显示在预览那里，这里不用传 */
    status?: 'idle' | 'cutting' | 'downloading'
    percent?: number
    /** 视频要抠多少帧；图片不传 */
    frames?: number
  }>(),
  { status: 'idle', percent: 0, frames: 0 },
)
defineEmits<{ change: [choice: CutoutChoice] }>()

const text = useStickerText()
/** 精细抠图要几百 MB 内存，手机上不提供，和壁纸制作、立体卡一致 */
const desktop = !window.matchMedia('(pointer: coarse)').matches
const choices: CutoutChoice[] = desktop ? ['off', 'fast', 'fine'] : ['off', 'fast']
const choice = computed<CutoutChoice>(() => (props.on ? props.method : 'off'))

const note = computed(() => {
  const { cutout } = text.value
  if (props.status === 'downloading')
    return fillText(cutout.downloading, { percent: props.percent })
  if (props.status === 'cutting') return cutout.working[props.method]
  if (choice.value !== 'fine') return desktop ? cutout.note : cutout.noteMobile
  if (!props.frames) return cutout.fineNote
  const minutes = Math.ceil((props.frames * FINE_SECONDS) / 60)
  return fillText(cutout.fineVideoNote, { frames: props.frames, minutes })
})
</script>
