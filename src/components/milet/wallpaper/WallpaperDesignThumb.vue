<template>
  <svg :viewBox="`0 0 ${design.width} ${design.height}`" aria-hidden="true">
    <defs v-if="design.settings.backdropMode === 'gradient'">
      <linearGradient :id="gradientId" :gradientTransform="gradientTransform">
        <stop offset="0" :stop-color="design.settings.backdrop" />
        <stop offset="1" :stop-color="design.settings.backdrop2" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" :fill="backdrop" />
    <g v-for="cell in cells" :key="cell.path">
      <path
        :d="cell.path"
        :fill="cell.fill || 'none'"
        :stroke="cell.fill ? 'none' : '#8fa3b1'"
        :stroke-width="unit * 0.6"
        :stroke-dasharray="unit * 2.5"
      />
      <text
        v-if="cell.fill"
        :x="cell.x"
        :y="cell.y"
        :font-size="unit * 11"
        class="fill-white font-accent font-bold [paint-order:stroke] stroke-black/35"
        :stroke-width="unit * 1.2"
        text-anchor="middle"
        dominant-baseline="central"
      >
        {{ cell.label }}
      </text>
    </g>
    <g
      v-for="(layer, index) in layers"
      :key="index"
      :transform="layer.transform"
      :opacity="layer.opacity"
    >
      <text
        v-if="layer.text"
        :font-size="layer.fontSize"
        :fill="layer.fill"
        text-anchor="middle"
        class="font-serif"
      >
        <tspan
          v-for="(line, row) in layer.text"
          :key="row"
          x="0"
          :y="(row - (layer.text.length - 1) / 2) * layer.fontSize * 1.25 + layer.fontSize * 0.33"
        >
          {{ line }}
        </tspan>
      </text>
      <path v-else :d="layer.path" :fill="layer.fill" :stroke-width="unit * 0.5" stroke="#ffffff" />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'

import type { DesignLayer, WallpaperDesign } from '@/composables/wallpaper/design'
import { cellSpan, resolveCells } from '@/composables/wallpaper/dividers'

/** 只凭设计数据画出的示意图：照片位置用平均颜色代替，不含任何图片 */
const props = defineProps<{ design: WallpaperDesign }>()

const FALLBACK = ['#9fb6c5', '#b3c2ae', '#c7b4a8', '#b0b0cb']
const gradientId = useId()
const unit = computed(() => Math.min(props.design.width, props.design.height) / 100)
const gradientTransform = computed(
  () => `rotate(${props.design.settings.backdropAngle - 90} 0.5 0.5)`,
)

function colorOf(index: number) {
  const slot = props.design.slots[index]
  const mean = slot?.print?.mean ?? slot?.tone
  return mean
    ? `rgb(${mean.map((value) => Math.round(value * 255)).join(' ')})`
    : FALLBACK[Math.max(0, index) % FALLBACK.length]
}

const backdrop = computed(() => {
  const { settings, slots } = props.design
  if (settings.backdropMode === 'gradient') return `url(#${gradientId})`
  if (settings.backdropMode === 'photo') return colorOf(slots.findIndex((slot) => slot.backdrop))
  return settings.backdropMode === 'tiles' ? '#76828f' : settings.backdrop
})

const cells = computed(() => {
  const { design } = props
  if (design.mode !== 'grid') return []
  return resolveCells(design.layout, design.width, design.height, design.settings).map(
    (cell, index) => {
      const y = cell.y + cell.height / 2
      const [left, right] = cellSpan(cell, 'x', y)
      return {
        path: cell.path,
        x: (left + right) / 2,
        y,
        label: index + 1,
        fill: design.slots[index]?.required ? colorOf(index) : '',
      }
    },
  )
})

function shape(kind: DesignLayer['kind'], w: number, h: number) {
  if (kind !== 'subject') return `M${-w / 2} ${-h / 2}h${w}v${h}h${-w}z`
  const r = Math.min(w * 0.26, h * 0.17)
  const top = -h / 2
  return (
    `M${-r * 0.86} ${top + r}a${r * 0.86} ${r} 0 1 0 ${r * 1.72} 0a${r * 0.86} ${r} 0 1 0 ${-r * 1.72} 0z` +
    `M${-w / 2} ${h / 2}C${-w * 0.48} ${top + r * 2.4} ${-w * 0.3} ${top + r * 2.2} 0 ${top + r * 2.15}` +
    `C${w * 0.3} ${top + r * 2.2} ${w * 0.48} ${top + r * 2.4} ${w / 2} ${h / 2}z`
  )
}

const layers = computed(() => {
  const { design } = props
  return design.layers
    .filter(({ visible }) => visible)
    .map((layer) => {
      const long = layer.size * unit.value
      const w = layer.aspect > 1 ? long : long * layer.aspect
      const h = layer.aspect > 1 ? long / layer.aspect : long
      const text = layer.kind === 'text' ? layer.text.trim().split('\n') : null
      return {
        text,
        fontSize: text ? h / (1 + (text.length - 1) * 1.25) : 0,
        path: shape(layer.kind, w, h),
        fill: text ? layer.color : colorOf(design.slots.findIndex(({ id }) => id === layer.slot)),
        opacity: layer.opacity / 100,
        transform: `translate(${layer.x * design.width} ${layer.y * design.height}) rotate(${layer.rotation})`,
      }
    })
})
</script>
