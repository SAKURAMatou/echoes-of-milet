<template>
  <div class="grid grid-cols-1 gap-5">
    <div class="grid gap-2.5">
      <div class="grid grid-cols-5 gap-1.5">
        <WallpaperToolButton
          icon="photo"
          :label="text.layer.addPhoto"
          :disabled="full || busy || !hasPhoto"
          @click="$emit('add-photo')"
        />
        <WallpaperToolButton
          icon="person"
          :label="text.layer.addSubject"
          :disabled="full || busy || !hasPhoto"
          @click="$emit('add-subject')"
        />
        <WallpaperToolButton
          icon="ghost"
          :label="text.layer.addGhost"
          :title="text.layer.effects.ghost[1]"
          :disabled="full || busy || !hasPhoto"
          @click="$emit('add-ghost')"
        />
        <WallpaperToolButton
          icon="text"
          :label="text.sticker.addText"
          :disabled="full || busy"
          @click="$emit('add-text')"
        />
        <WallpaperToolButton
          icon="image"
          :label="text.layer.addImage"
          :disabled="full || busy"
          @click="fileInputRef?.click()"
        />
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
      <p class="mb-2 text-[0.78rem] leading-relaxed text-echo-muted">
        {{ fillText(text.layer.compositionNote, { count: photoCount }) }}
      </p>
      <!-- 画面上还没有内容时展示说明；有了内容就收成一排，把位置让给图层 -->
      <div class="grid gap-1.5" :class="layers.length ? 'grid-cols-4' : 'grid-cols-2'">
        <button
          v-for="id in COMPOSITIONS"
          :key="id"
          type="button"
          class="cursor-pointer rounded-control border border-echo-line-soft bg-white hover:border-echo-teal/50 disabled:cursor-not-allowed disabled:opacity-40"
          :class="layers.length ? 'p-1.5 text-center' : 'p-2.5 text-left'"
          :disabled="busy || (id === 'fusion' && photoCount < 2)"
          :title="text.layer.composition[id][1]"
          @click="$emit('compose', id)"
        >
          <svg
            class="block w-full rounded-[3px] bg-echo-mist text-echo-teal-deep"
            viewBox="0 0 64 36"
            fill="currentColor"
            aria-hidden="true"
          >
            <path v-for="shape in SKETCHES[id]" :key="shape[0]" :d="shape[0]" :opacity="shape[1]" />
          </svg>
          <strong
            class="mt-1.5 block leading-tight"
            :class="layers.length ? 'text-[0.74rem]' : 'text-[0.88rem]'"
          >
            {{ text.layer.composition[id][0] }}
          </strong>
          <span
            v-if="!layers.length"
            class="mt-1 block text-[0.76rem] leading-snug text-echo-muted"
          >
            {{ text.layer.composition[id][1] }}
          </span>
        </button>
      </div>
    </fieldset>

    <fieldset v-if="layers.length">
      <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.list }}</legend>
      <ul ref="listRef" class="relative grid max-h-[17rem] grid-cols-1 gap-1 overflow-y-auto">
        <li
          v-for="(layer, row) in [...layers].reverse()"
          :key="layer.id"
          data-sort
          class="flex items-center gap-1 rounded-control border px-1.5 py-1"
          :class="[
            layer.id === activeId
              ? 'border-echo-teal bg-echo-teal/8'
              : 'border-transparent hover:bg-echo-mist/60',
            dragging === row ? 'bg-white shadow-md' : '',
          ]"
        >
          <button
            type="button"
            class="flex min-w-0 flex-1 cursor-grab select-none items-center gap-2.5 text-left"
            :class="dragging === row ? 'cursor-grabbing' : ''"
            data-row
            @pointerdown="onPointerDown($event, row)"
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
              <span class="block truncate" :title="layer.text || layer.name">{{
                layer.text || fileLabel(layer.name)
              }}</span>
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

    <div v-if="active" class="grid grid-cols-1 gap-4 border-t border-echo-line-soft pt-4">
      <div class="grid grid-cols-4 gap-1.5">
        <WallpaperToolButton icon="fill" :label="text.layer.fill" @click="$emit('fill')" />
        <WallpaperToolButton icon="center" :label="text.layer.center" @click="$emit('center')" />
        <WallpaperToolButton
          icon="flip"
          :label="text.flip"
          :active="active.flip"
          :aria-pressed="active.flip"
          @click="active.flip = !active.flip"
        />
        <WallpaperToolButton
          icon="copy"
          :label="text.layer.duplicate"
          :disabled="full"
          @click="$emit('duplicate')"
        />
        <template v-if="active.kind === 'subject'">
          <WallpaperToolButton
            icon="brush"
            :label="text.editMask"
            :disabled="busy"
            @click="$emit('edit-mask')"
          />
          <WallpaperToolButton
            icon="fine"
            :label="refined ? text.fine.redo : text.fine.action"
            :disabled="busy"
            @click="$emit('refine-mask')"
          />
        </template>
        <WallpaperToolButton icon="remove" :label="text.layer.remove" @click="$emit('remove')" />
      </div>

      <WallpaperTextFields v-if="active.kind === 'text'" :sticker="active" />
      <fieldset v-else>
        <legend class="mb-2 text-[0.86rem] font-bold">{{ text.layer.effect }}</legend>
        <div class="grid grid-cols-5 gap-1.5">
          <button
            v-for="id in LAYER_EFFECTS"
            :key="id"
            type="button"
            class="cursor-pointer rounded-control border p-1 text-[0.74rem] font-bold leading-tight"
            :class="
              effect === id
                ? 'border-echo-teal-deep bg-echo-teal/8 text-echo-teal-deep'
                : 'border-echo-line-soft bg-white hover:border-echo-teal'
            "
            :aria-pressed="effect === id"
            :title="text.layer.effects[id][1]"
            @click="applyEffect(id)"
          >
            <span class="block h-12 overflow-hidden rounded-[3px] bg-echo-paper">
              <WallpaperThumb
                :source="active.source"
                :contain="active.kind !== 'photo'"
                :class="EFFECT_PREVIEW[id]"
              />
            </span>
            <span class="mt-1 block pb-0.5">{{ text.layer.effects[id][0] }}</span>
          </button>
        </div>
        <p class="mt-1.5 text-[0.78rem] leading-relaxed text-echo-muted">
          {{ effect ? text.layer.effects[effect][1] : text.layer.effectCustom }}
        </p>
      </fieldset>

      <WallpaperSegmented v-model="section" :items="sections" :label="text.layer.adjust" />

      <div v-if="section === 'look'" class="grid gap-3">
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
          <WallpaperSlider
            v-model="active.opacity"
            class="col-span-2"
            :label="text.sticker.opacity"
            :min="5"
            suffix="%"
          />
          <WallpaperOutlineFields class="col-span-2" :sticker="active" />
          <label class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.86rem]">
            <input v-model="active.shadow" type="checkbox" class="h-5 w-5 accent-echo-teal" />
            {{ text.sticker.shadow }}
          </label>
        </div>
      </div>

      <div v-else-if="section === 'blend'" class="grid gap-3">
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="blend in BLENDS"
            :key="blend"
            type="button"
            :class="chip(active.blend === blend)"
            :aria-pressed="active.blend === blend"
            @click="active.blend = blend"
          >
            {{ text.layer.blends[blend][0] }}
          </button>
        </div>
        <p class="text-[0.8rem] text-echo-muted">{{ text.layer.blends[active.blend][1] }}</p>
      </div>

      <div v-else-if="section === 'fade'" class="grid gap-3">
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
          <button type="button" :class="chip()" @click="setFades(30)">
            {{ text.layer.fadeAll }}
          </button>
          <button type="button" :class="chip()" @click="setFades(0)">
            {{ text.layer.fadeNone }}
          </button>
        </div>
      </div>

      <div v-else class="grid gap-3">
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
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import type { CompositionId } from '@/composables/wallpaper/compositions'
import { fileLabel } from '@/composables/wallpaper/fileLabel'
import {
  effectLook,
  effectOf,
  LAYER_EFFECTS,
  type LayerEffectId,
} from '@/composables/wallpaper/layerEffects'
import { MIN_SIZE } from '@/composables/wallpaper/stickers'
import type { WallpaperBlend, WallpaperSticker } from '@/composables/wallpaper/types'
import { useSortable } from '@/composables/wallpaper/useSortable'
import WallpaperOutlineFields from './WallpaperOutlineFields.vue'
import WallpaperSegmented from './WallpaperSegmented.vue'
import WallpaperSlider from './WallpaperSlider.vue'
import WallpaperTextFields from './WallpaperTextFields.vue'
import WallpaperThumb from './WallpaperThumb.vue'
import WallpaperToolButton from './WallpaperToolButton.vue'

const COMPOSITIONS: CompositionId[] = ['ghost', 'fusion', 'moodboard', 'lineup']
/** 构图示意：每个形状是路径和不透明度 */
const person = (x: number, top: number, width: number) =>
  `M${x} ${top}a${width * 0.28} ${width * 0.28} 0 1 0 .01 0ZM${x - width / 2} 36V${top + width * 0.9}q0-${width * 0.26} ${width * 0.26}-${width * 0.26}h${width * 0.48}q${width * 0.26} 0 ${width * 0.26} ${width * 0.26}V36Z`
const SKETCHES: Record<CompositionId, [path: string, opacity: number][]> = {
  fusion: [
    ['M0 0h30v36H0z', 0.55],
    ['M22 0h22v36H22z', 0.35],
    ['M38 0h26v36H38z', 0.55],
  ],
  ghost: [
    [person(32, 2, 30), 0.22],
    [person(11, 13, 14), 0.9],
    [person(53, 13, 14), 0.9],
  ],
  moodboard: [
    [
      'M1 1h14v10H1zM17 1h18v10H17zM37 1h11v10H37zM50 1h13v10H50zM1 13h9v10H1zM12 13h15v10H12zM29 13h10v10H29zM41 13h22v10H41zM1 25h18v10H1zM21 25h12v10H21zM35 25h16v10H35zM53 25h10v10H53z',
      0.25,
    ],
    [person(20, 11, 14), 0.9],
    [person(43, 8, 16), 0.9],
  ],
  lineup: [
    [person(51, 2, 28), 0.22],
    [person(8, 14, 10), 0.8],
    [person(20, 10, 11), 0.95],
    [person(32, 14, 10), 0.8],
  ],
}
/** 用图层自己的画面做示意，只求看得出区别 */
const EFFECT_PREVIEW: Record<LayerEffectId, string> = {
  none: '',
  ghost:
    'opacity-55 grayscale [mask-image:linear-gradient(to_right,transparent,#000_35%,#000_65%,transparent)]',
  pale: 'opacity-75 brightness-125 saturate-[0.35]',
  glow: 'scale-[0.8] [filter:drop-shadow(0_0_2px_#fff)_drop-shadow(0_0_3px_#7f8a99)]',
  melt: '[mask-image:radial-gradient(closest-side,#000_35%,transparent)]',
}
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
  'add-ghost': []
  'add-text': []
  'add-image': [file: File]
  compose: [id: CompositionId]
  reorder: [step: number, id: string]
  fill: []
  center: []
  'edit-mask': []
  'refine-mask': []
  duplicate: []
  remove: []
  dragging: [active: boolean]
}>()
const activeId = defineModel<string | null>('activeId', { required: true })
/** 之后抠人物都用精细模型 */
const fine = defineModel<boolean>('fine', { required: true })

const text = useWallpaperText()
const fileInputRef = ref<HTMLInputElement | null>(null)
const active = computed(() => props.layers.find((layer) => layer.id === activeId.value) || null)
const effect = computed(() => active.value && effectOf(active.value))
function applyEffect(id: LayerEffectId) {
  if (active.value) Object.assign(active.value, effectLook(id, active.value.kind))
}
/** 图层属性分组显示；换选其他图层时停在同一组，方便连续调整 */
const section = ref<'look' | 'blend' | 'fade' | 'color'>('look')
const sections = computed(() => [
  { id: 'look' as const, label: text.value.layer.look },
  { id: 'blend' as const, label: text.value.layer.blend },
  { id: 'fade' as const, label: text.value.layer.fade },
  { id: 'color' as const, label: text.value.layer.color },
])

// 在画面上点选图层后，列表里对应的一行也要看得到
const listRef = ref<HTMLElement | null>(null)
/** 列表最上面一行是最上层，和图层数组的顺序相反 */
const { dragging, onPointerDown } = useSortable({
  container: listRef,
  move: (from, to) => emit('reorder', from - to, props.layers[props.layers.length - 1 - from].id),
  onDragging: (value) => emit('dragging', value),
})
watch(activeId, async () => {
  await nextTick()
  const row = listRef.value?.querySelector<HTMLElement>('[aria-pressed="true"][data-row]')
  const list = listRef.value
  if (!row || !list) return
  const [box, frame] = [row.getBoundingClientRect(), list.getBoundingClientRect()]
  if (box.top < frame.top) list.scrollTop -= frame.top - box.top
  else if (box.bottom > frame.bottom) list.scrollTop += box.bottom - frame.bottom
})

function chip(selected = false) {
  return [
    'min-h-9 cursor-pointer rounded-full border px-3 text-[0.8rem] font-bold',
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
