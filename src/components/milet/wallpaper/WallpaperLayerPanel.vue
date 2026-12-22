<template>
  <div class="grid gap-5">
    <div class="grid gap-2.5">
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          :class="chip()"
          :disabled="full || busy || !hasPhoto"
          @click="$emit('add-photo')"
        >
          {{ text.layer.addPhoto }}
        </button>
        <button
          type="button"
          :class="chip()"
          :disabled="full || busy || !hasPhoto"
          @click="$emit('add-subject')"
        >
          {{ text.layer.addSubject }}
        </button>
        <button type="button" :class="chip()" :disabled="full || busy" @click="$emit('add-text')">
          {{ text.sticker.addText }}
        </button>
        <button
          type="button"
          :class="chip()"
          :disabled="full || busy"
          @click="fileInputRef?.click()"
        >
          {{ text.layer.addImage }}
        </button>
        <input
          ref="fileInputRef"
          type="file"
          class="hidden"
          accept="image/png,image/webp,image/jpeg"
          @change="onFile"
        />
      </div>
      <p class="text-[0.8rem] leading-relaxed text-echo-muted" role="status">
        {{ busy ? status || text.layer.working : text.layer.addNote }}
      </p>
      <label
        v-if="hasPhoto"
        class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.86rem] font-bold"
      >
        <input
          v-model="fine"
          type="checkbox"
          class="h-5 w-5 shrink-0 accent-echo-teal"
          :disabled="busy"
        />
        <span>
          {{ text.fine.auto }}
          <span class="block text-[0.76rem] font-normal text-echo-muted">{{ text.fine.note }}</span>
        </span>
      </label>
    </div>

    <fieldset v-if="hasPhoto">
      <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.compositions }}</legend>
      <div class="grid grid-cols-2 gap-2.5">
        <button
          v-for="id in COMPOSITIONS"
          :key="id"
          type="button"
          class="cursor-pointer rounded-control border border-echo-line-soft bg-white p-3 text-left hover:border-echo-teal/50 disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="busy || (id === 'fusion' && photoCount < 2)"
          @click="$emit('compose', id)"
        >
          <strong class="block text-[0.9rem]">{{ text.layer.composition[id][0] }}</strong>
          <span class="mt-1 block text-[0.76rem] leading-snug text-echo-muted">
            {{ text.layer.composition[id][1] }}
          </span>
        </button>
      </div>
    </fieldset>

    <fieldset v-if="layers.length">
      <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.list }}</legend>
      <ul class="grid gap-1">
        <li
          v-for="layer in [...layers].reverse()"
          :key="layer.id"
          class="flex items-center gap-1 rounded-control border px-1.5 py-1"
          :class="
            layer.id === activeId
              ? 'border-echo-teal bg-echo-teal/8'
              : 'border-transparent hover:bg-echo-mist/60'
          "
        >
          <button
            type="button"
            class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
            :aria-pressed="layer.id === activeId"
            @click="activeId = layer.id === activeId ? null : layer.id"
          >
            <span
              class="block h-10 w-9 shrink-0 overflow-hidden rounded bg-echo-navy/25"
              :class="layer.visible ? '' : 'opacity-35'"
            >
              <WallpaperThumb :source="layer.source" contain />
            </span>
            <span class="min-w-0 text-[0.84rem]" :class="layer.visible ? '' : 'opacity-45'">
              <span class="block truncate">{{ layer.text || layer.name }}</span>
              <span class="block truncate text-[0.74rem] text-echo-muted">
                {{ text.layer.kinds[layer.kind] }}
                <template v-if="layer.blend !== 'source-over'">
                  · {{ text.layer.blends[layer.blend][0] }}
                </template>
              </span>
            </span>
          </button>
          <button
            type="button"
            :class="iconClass(!layer.visible)"
            :aria-pressed="!layer.visible"
            :aria-label="layer.visible ? text.layer.hide : text.layer.show"
            :title="layer.visible ? text.layer.hide : text.layer.show"
            @click="layer.visible = !layer.visible"
          >
            <svg v-bind="ICON" aria-hidden="true">
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
              <circle cx="12" cy="12" r="2.8" />
              <path v-if="!layer.visible" d="M4 20 20 4" />
            </svg>
          </button>
          <button
            type="button"
            :class="iconClass(layer.locked)"
            :aria-pressed="layer.locked"
            :aria-label="layer.locked ? text.layer.unlock : text.layer.lock"
            :title="layer.locked ? text.layer.unlock : text.layer.lock"
            @click="layer.locked = !layer.locked"
          >
            <svg v-bind="ICON" aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="1.5" />
              <path :d="layer.locked ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V7a4 4 0 0 1 7.6-1.7'" />
            </svg>
          </button>
          <button
            v-for="step in [1, -1]"
            :key="step"
            type="button"
            :class="iconClass()"
            :disabled="step > 0 ? layer === layers[layers.length - 1] : layer === layers[0]"
            :aria-label="step > 0 ? text.layer.up : text.layer.down"
            :title="step > 0 ? text.layer.up : text.layer.down"
            @click="$emit('reorder', step, layer.id)"
          >
            <svg v-bind="ICON" :class="step > 0 ? '' : 'rotate-180'" aria-hidden="true">
              <path d="m6 14 6-6 6 6" />
            </svg>
          </button>
        </li>
      </ul>
    </fieldset>

    <div v-if="active" class="grid gap-5 border-t border-echo-line-soft pt-5">
      <WallpaperTextFields v-if="active.kind === 'text'" :sticker="active" />

      <fieldset class="grid gap-3">
        <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.blend }}</legend>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="blend in BLENDS"
            :key="blend"
            type="button"
            :class="chip(active.blend === blend, true)"
            :aria-pressed="active.blend === blend"
            @click="active.blend = blend"
          >
            {{ text.layer.blends[blend][0] }}
          </button>
        </div>
        <p class="text-[0.8rem] text-echo-muted">{{ text.layer.blends[active.blend][1] }}</p>
        <WallpaperSlider
          v-model="active.opacity"
          :label="text.sticker.opacity"
          :min="5"
          suffix="%"
        />
      </fieldset>

      <fieldset class="grid gap-3">
        <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.fade }}</legend>
        <div class="grid grid-cols-2 gap-x-5 gap-y-2">
          <WallpaperSlider
            v-for="key in FADES"
            :key="key"
            v-model="active[key]"
            :label="text.layer.fades[key]"
            :class="key === 'fadeRound' ? 'col-span-2' : ''"
          />
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" :class="chip(false, true)" @click="setFades(30)">
            {{ text.layer.fadeAll }}
          </button>
          <button type="button" :class="chip(false, true)" @click="setFades(0)">
            {{ text.layer.fadeNone }}
          </button>
        </div>
      </fieldset>

      <fieldset class="grid gap-3">
        <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.color }}</legend>
        <div class="flex items-end gap-3">
          <WallpaperSlider v-model="active.tintAmount" class="flex-1" :label="text.layer.tint" />
          <input
            v-model="active.tint"
            type="color"
            class="h-11 w-14 cursor-pointer"
            :aria-label="text.layer.tintColor"
          />
        </div>
        <div class="grid grid-cols-2 gap-x-5 gap-y-2">
          <WallpaperSlider
            v-for="key in TONES"
            :key="key"
            v-model="active[key]"
            :label="text[key]"
            :min="-100"
          />
        </div>
      </fieldset>

      <fieldset class="grid gap-3">
        <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.shape }}</legend>
        <div class="grid grid-cols-2 gap-x-5 gap-y-2">
          <WallpaperSlider
            v-model="active.size"
            :label="text.sticker.size"
            :min="MIN_SIZE"
            :max="400"
            suffix="%"
          />
          <WallpaperSlider
            v-model="active.rotation"
            :label="text.sticker.rotation"
            :min="-180"
            :max="180"
            suffix="°"
          />
          <WallpaperOutlineFields class="col-span-2" :sticker="active" />
          <label class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.86rem]">
            <input v-model="active.shadow" type="checkbox" class="h-5 w-5 accent-echo-teal" />
            {{ text.sticker.shadow }}
          </label>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" :class="chip(false, true)" @click="$emit('fill')">
            {{ text.layer.fill }}
          </button>
          <button
            type="button"
            :class="chip(active.flip, true)"
            :aria-pressed="active.flip"
            @click="active.flip = !active.flip"
          >
            {{ text.flip }}
          </button>
          <button
            v-if="active.kind === 'subject'"
            type="button"
            :class="chip(false, true)"
            @click="$emit('edit-mask')"
          >
            {{ text.editMask }}
          </button>
          <button
            v-if="active.kind === 'subject'"
            type="button"
            :class="chip(false, true)"
            :disabled="busy"
            @click="$emit('refine-mask')"
          >
            {{ refined ? text.fine.redo : text.fine.action }}
          </button>
          <button
            type="button"
            :class="chip(false, true)"
            :disabled="full"
            @click="$emit('duplicate')"
          >
            {{ text.layer.duplicate }}
          </button>
          <button type="button" :class="chip(false, true)" @click="$emit('remove')">
            {{ text.layer.remove }}
          </button>
        </div>
      </fieldset>
      <p class="text-[0.8rem] leading-relaxed text-echo-muted">{{ text.layer.shortcuts }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import type { CompositionId } from '@/composables/wallpaper/compositions'
import { MIN_SIZE } from '@/composables/wallpaper/stickers'
import type { WallpaperBlend, WallpaperSticker } from '@/composables/wallpaper/types'
import WallpaperOutlineFields from './WallpaperOutlineFields.vue'
import WallpaperSlider from './WallpaperSlider.vue'
import WallpaperTextFields from './WallpaperTextFields.vue'
import WallpaperThumb from './WallpaperThumb.vue'

const COMPOSITIONS: CompositionId[] = ['fusion', 'ghost', 'moodboard']
const BLENDS: WallpaperBlend[] = [
  'source-over',
  'screen',
  'multiply',
  'soft-light',
  'overlay',
  'lighten',
  'darken',
  'luminosity',
  'color',
]
const FADES = ['fadeLeft', 'fadeRight', 'fadeTop', 'fadeBottom', 'fadeRound'] as const
const TONES = ['brightness', 'contrast', 'saturation', 'warmth'] as const
const ICON = {
  class: 'h-4 w-4',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 1.7,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
} as const

const props = defineProps<{
  /** 从下到上；面板直接修改图层属性 */
  layers: WallpaperSticker[]
  full: boolean
  busy: boolean
  hasPhoto: boolean
  photoCount: number
  /** 抠图进度，为空时显示通用的处理提示 */
  status: string
  /** 选中的人物已经是精细抠图 */
  refined: boolean
}>()
const emit = defineEmits<{
  'add-photo': []
  'add-subject': []
  'add-text': []
  'add-image': [file: File]
  compose: [id: CompositionId]
  reorder: [step: number, id: string]
  fill: []
  'edit-mask': []
  'refine-mask': []
  duplicate: []
  remove: []
}>()
const activeId = defineModel<string | null>('activeId', { required: true })
/** 之后抠人物都用精细模型 */
const fine = defineModel<boolean>('fine', { required: true })

const text = useWallpaperText()
const fileInputRef = ref<HTMLInputElement | null>(null)
const active = computed(() => props.layers.find((layer) => layer.id === activeId.value) || null)

function chip(selected = false, small = false) {
  return [
    'cursor-pointer rounded-full border font-bold disabled:cursor-not-allowed disabled:opacity-40',
    small ? 'min-h-9 px-3 text-[0.8rem]' : 'min-h-11 px-4 text-[0.86rem]',
    selected
      ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
      : 'border-echo-line bg-white hover:border-echo-teal',
  ]
}

function iconClass(on = false) {
  return [
    'grid h-9 w-8 shrink-0 cursor-pointer place-items-center rounded hover:bg-echo-mist disabled:cursor-default disabled:opacity-25',
    on ? 'text-echo-teal-deep' : 'text-echo-muted',
  ]
}

function setFades(amount: number) {
  const layer = active.value
  if (!layer) return
  for (const key of FADES) layer[key] = key === 'fadeRound' ? 0 : amount
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('add-image', file)
}
</script>
