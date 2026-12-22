<template>
  <fieldset
    v-if="split"
    class="grid gap-4 rounded-control border border-echo-teal/40 bg-echo-mist/40 p-4"
  >
    <legend class="px-1.5 text-[0.86rem] font-bold">{{ text.dividerPanel.title }}</legend>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="curve in CURVES"
        :key="curve"
        type="button"
        class="min-h-11 cursor-pointer rounded-full border px-4 text-[0.86rem] font-bold"
        :class="
          split.curve === curve
            ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
            : 'border-echo-line bg-white hover:border-echo-teal'
        "
        :aria-pressed="split.curve === curve"
        @click="layout = setCurve(layout, selected!, curve)"
      >
        {{ text.dividerPanel.curves[curve] }}
      </button>
    </div>
    <WallpaperSlider
      :model-value="percent(split.slant)"
      :label="text.dividerPanel.slant"
      :min="limits.slant[0]"
      :max="limits.slant[1]"
      :step="0.5"
      @update:model-value="change({ slant: $event / 100 })"
    />
    <WallpaperSlider
      v-if="split.curve !== 'line'"
      :model-value="percent(split.bend)"
      :label="text.dividerPanel[split.curve]"
      :min="limits.bend[0]"
      :max="limits.bend[1]"
      :step="0.5"
      @update:model-value="change({ bend: $event / 100 })"
    />
    <WallpaperSlider
      v-if="split.curve === 'wave'"
      :model-value="split.waves"
      :label="text.dividerPanel.waves"
      :min="1"
      :max="6"
      @update:model-value="change({ waves: $event })"
    />
    <p class="text-[0.8rem] leading-relaxed text-echo-muted">{{ text.dividerPanel.note }}</p>
    <div class="flex flex-wrap gap-x-5 gap-y-2">
      <EchoButton variant="link" @click="change({ slant: 0, bend: 0, curve: 'line' })">
        {{ text.dividerPanel.reset }}
      </EchoButton>
      <EchoButton variant="link" @click="selected = null">{{ text.dividerPanel.done }}</EchoButton>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { useWallpaperText } from '@/composables/lang/wallpaper'
import {
  dividerLimits,
  findDividers,
  setCurve,
  updateDivider,
} from '@/composables/wallpaper/dividers'
import type { WallpaperCurve, WallpaperLayout } from '@/composables/wallpaper/types'
import WallpaperSlider from './WallpaperSlider.vue'

const CURVES: WallpaperCurve[] = ['line', 'arc', 'wave']

const layout = defineModel<WallpaperLayout>('layout', { required: true })
const selected = defineModel<string | null>('selected', { required: true })

const text = useWallpaperText()
const split = computed(
  () => findDividers(layout.value).find((line) => line.id === selected.value)?.split,
)

const percent = (value: number) => Math.round(value * 1000) / 10

/** 滑块两端就是能调到的极限，不会出现滑块动了画面不动的情况 */
const limits = computed(() => {
  const range = (key: 'slant' | 'bend') => {
    const [low, high] = dividerLimits(layout.value, selected.value ?? '', key)
    return [Math.ceil(low * 200) / 2, Math.floor(high * 200) / 2]
  }
  return { slant: range('slant'), bend: range('bend') }
})

function change(patch: Parameters<typeof updateDivider>[2]) {
  if (selected.value) layout.value = updateDivider(layout.value, selected.value, patch)
}
</script>
