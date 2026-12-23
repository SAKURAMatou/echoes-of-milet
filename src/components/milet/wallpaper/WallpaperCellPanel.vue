<template>
  <div class="grid gap-5">
    <fieldset>
      <legend class="mb-2 text-[0.86rem] font-bold">{{ text.cells.random }}</legend>
      <div class="grid grid-cols-3 gap-1.5">
        <WallpaperToolButton
          v-for="style in STYLES"
          :key="style"
          row
          :icon="style"
          :label="text.cells.styles[style]"
          :disabled="count < 2"
          @click="$emit('random', style)"
        />
      </div>
      <p class="mt-1.5 text-[0.78rem] leading-relaxed text-echo-muted">
        {{ count < 2 ? text.cells.randomNeed : text.cells.randomNote }}
      </p>
    </fieldset>
    <fieldset>
      <legend class="mb-2 text-[0.86rem] font-bold">
        {{ fillText(text.cells.cut, { index: active + 1 }) }}
      </legend>
      <div class="grid grid-cols-4 gap-1.5">
        <WallpaperToolButton
          icon="cutX"
          :label="text.cells.cutX"
          :disabled="!cuts.x"
          @click="apply(cuts.x)"
        />
        <WallpaperToolButton
          icon="cutY"
          :label="text.cells.cutY"
          :disabled="!cuts.y"
          @click="apply(cuts.y)"
        />
        <WallpaperToolButton
          icon="cutSlant"
          :label="text.cells.cutSlant"
          :disabled="!cuts.slant"
          @click="apply(cuts.slant)"
        />
        <WallpaperToolButton
          icon="remove"
          :label="text.cells.remove"
          :disabled="count < 2"
          @click="$emit('remove')"
        />
      </div>
      <p class="mt-1.5 text-[0.78rem] leading-relaxed text-echo-muted">
        {{ count >= max ? fillText(text.cells.full, { max }) : text.cells.note }}
      </p>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { countCells, cutCell, longAxis, type LineStyle } from '@/composables/wallpaper/cells'
import type { WallpaperLayout } from '@/composables/wallpaper/types'
import WallpaperToolButton from './WallpaperToolButton.vue'

const STYLES: LineStyle[] = ['line', 'slant', 'curve']

const props = defineProps<{
  layout: WallpaperLayout
  /** 选中的格子 */
  active: number
  max: number
  /** 画面宽高比 */
  ratio: number
}>()
const emit = defineEmits<{
  layout: [layout: WallpaperLayout]
  random: [style: LineStyle]
  remove: []
}>()

const text = useWallpaperText()
const count = computed(() => countCells(props.layout))

/** 先算好结果，切不开的按钮直接停用 */
const cuts = computed(() => {
  const { layout, active, ratio } = props
  if (count.value >= props.max) return { x: null, y: null, slant: null }
  return {
    x: cutCell(layout, active, 'x'),
    y: cutCell(layout, active, 'y'),
    slant: cutCell(layout, active, longAxis(layout, active, ratio), undefined, true),
  }
})

function apply(layout: WallpaperLayout | null) {
  if (layout !== null) emit('layout', layout)
}
</script>
