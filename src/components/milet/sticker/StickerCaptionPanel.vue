<template>
  <div class="grid gap-4">
    <div>
      <div class="flex flex-wrap gap-2" role="group" :aria-label="text.caption.list">
        <StickerChip
          v-for="(item, index) in captions"
          :key="item.id"
          class="max-w-44 truncate"
          :active="item.id === caption?.id"
          :aria-label="`${nameOf(index)} ${item.text}`"
          @click="source.selectedId.value = item.id"
        >
          {{ item.text.replace(/\n/g, ' ') || text.caption.empty }}
        </StickerChip>
        <StickerChip :active="false" :disabled="source.full.value" @click="source.add()">
          + {{ text.caption.add }}
        </StickerChip>
      </div>
    </div>

    <template v-if="caption">
      <div class="grid gap-1.5 text-[0.86rem]">
        <div class="flex items-center justify-between gap-3">
          <label :for="inputId">
            {{ caption.imageId === null ? text.caption.label : text.caption.onImage }}
          </label>
          <button
            type="button"
            class="min-h-9 cursor-pointer text-[0.8rem] text-echo-muted underline underline-offset-4 hover:text-echo-teal-deep"
            @click="source.remove(caption.id)"
          >
            {{ text.caption.remove }}
          </button>
        </div>
        <textarea
          :id="inputId"
          :value="caption.text"
          rows="2"
          :maxlength="MAX_CAPTION_LENGTH"
          :placeholder="text.caption.placeholder"
          class="resize-none rounded-control border border-echo-line bg-white px-3 py-2 text-base"
          @input="onInput"
        ></textarea>
      </div>
      <div
        v-if="caption.imageId === null"
        class="flex flex-wrap gap-2"
        role="group"
        :aria-label="text.caption.phrasesLabel"
      >
        <StickerChip
          v-for="phrase in text.caption.phrases"
          :key="phrase"
          :active="caption.text === phrase"
          @click="caption.text = caption.text === phrase ? '' : phrase"
        >
          {{ phrase }}
        </StickerChip>
      </div>
      <div class="grid gap-1.5">
        <p class="text-[0.86rem]">{{ text.caption.font }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <WallpaperSegmented
            v-model="caption.font"
            class="min-w-52 flex-1"
            :label="text.caption.font"
            :items="itemsOf(FONTS, text.caption.fonts)"
          />
          <StickerChip :active="caption.bold" @click="caption.bold = !caption.bold">
            {{ text.caption.bold }}
          </StickerChip>
        </div>
      </div>
      <div>
        <p class="text-[0.86rem]">{{ text.caption.styles }}</p>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <StickerSwatch
            v-for="([color, stroke], index) in CAPTION_COLORS"
            :key="index"
            :fill="stroke"
            :ink="color"
            :label="fillText(text.caption.styleNo, { no: index + 1 })"
            :active="caption.color === color && caption.stroke === stroke"
            @click="Object.assign(caption, { color, stroke })"
          />
          <span class="flex gap-2">
            <input
              v-model="caption.color"
              type="color"
              class="h-11 w-12 cursor-pointer"
              :aria-label="text.caption.color"
              :title="text.caption.color"
            />
            <input
              v-model="caption.stroke"
              type="color"
              class="h-11 w-12 cursor-pointer"
              :aria-label="text.caption.stroke"
              :title="text.caption.stroke"
            />
          </span>
        </div>
      </div>
      <WallpaperSlider
        v-model="caption.size"
        :label="text.caption.size"
        :min="caption.imageId === null ? 5 : 1"
        :max="40"
        :step="caption.imageId === null ? 1 : 0.1"
      />
      <WallpaperSlider v-model="caption.strokeWidth" :label="text.caption.strokeWidth" :max="40" />
      <div>
        <p class="text-[0.86rem]">{{ text.caption.motion }}</p>
        <div class="mt-2 flex flex-wrap gap-2" role="group" :aria-label="text.caption.motion">
          <StickerChip
            v-for="item in TEXT_MOTIONS"
            :key="item"
            :active="caption.motion === item"
            @click="caption.motion = item"
          >
            {{ text.caption.motions[item] }}
          </StickerChip>
        </div>
        <p v-if="caption.motion !== 'none'" class="mt-2 text-[0.78rem] text-echo-muted">
          {{ text.caption.motionNote }}
        </p>
      </div>
      <details class="group rounded-control border border-echo-line-soft">
        <summary
          class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-[0.86rem] font-bold [&::-webkit-details-marker]:hidden"
        >
          {{ text.caption.more }}
          <svg
            viewBox="0 0 24 24"
            class="h-4 w-4 fill-none stroke-current transition-transform group-open:rotate-180"
            stroke-width="2"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <div class="grid gap-4 border-t border-echo-line-soft p-3">
          <div>
            <p class="text-[0.86rem]">{{ text.caption.plate }}</p>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <StickerChip
                v-for="item in PLATES"
                :key="item"
                :active="caption.plate === item"
                @click="setPlate(caption, item)"
              >
                {{ text.caption.plates[item] }}
              </StickerChip>
              <input
                v-if="caption.plate !== 'none'"
                v-model="caption.plateColor"
                type="color"
                class="h-11 w-12 cursor-pointer"
                :aria-label="text.caption.plateColor"
                :title="text.caption.plateColor"
              />
            </div>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="grid content-start gap-1.5">
              <p class="text-[0.86rem]">{{ text.caption.direction }}</p>
              <WallpaperSegmented
                :model-value="caption.vertical ? 'down' : 'across'"
                :label="text.caption.direction"
                :items="itemsOf(DIRECTIONS, text.caption.directions)"
                @update:model-value="$emit('arrange', caption, { vertical: $event === 'down' })"
              />
            </div>
            <div v-if="!caption.vertical" class="grid content-start gap-1.5">
              <p class="text-[0.86rem]">{{ text.caption.align }}</p>
              <WallpaperSegmented
                :model-value="caption.align"
                :label="text.caption.align"
                :items="itemsOf(ALIGNS, text.caption.aligns)"
                @update:model-value="$emit('arrange', caption, { align: $event })"
              />
            </div>
          </div>
          <WallpaperSlider
            v-model="caption.rotate"
            :label="text.caption.rotate"
            :min="-180"
            :max="180"
            suffix="°"
          />
        </div>
      </details>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'

import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { CAPTION_COLORS } from '@/composables/sticker/palette'
import { TEXT_MOTIONS } from '@/composables/sticker/textMotion'
import {
  MAX_CAPTION_LENGTH,
  type CaptionAlign,
  type CaptionPlate,
  type StickerCaption,
  type StickerFont,
} from '@/composables/sticker/types'
import type { StickerCaptions } from '@/composables/sticker/useStickerCaptions'
import { limitLines } from '@/composables/sticker/wrapCaption'
import StickerChip from './StickerChip.vue'
import StickerSwatch from './StickerSwatch.vue'

const FONTS: StickerFont[] = ['sans', 'hand', 'display']
const PLATES: CaptionPlate[] = ['none', 'bar', 'bubble-left', 'bubble-right']
const DIRECTIONS: ('across' | 'down')[] = ['across', 'down']
const ALIGNS: CaptionAlign[] = ['left', 'center', 'right']

/** 直接修改传入的文字设置；captions 是当前素材上看得到的几段 */
const props = defineProps<{ source: StickerCaptions; captions: StickerCaption[] }>()
/** 换对齐或方向时文字不能跳走，位置由页面换算 */
defineEmits<{
  arrange: [caption: StickerCaption, change: Partial<Pick<StickerCaption, 'align' | 'vertical'>>]
}>()

const text = useStickerText()
const inputId = useId()
const caption = computed(
  () => props.captions.find(({ id }) => id === props.source.selectedId.value) ?? props.captions[0],
)
const nameOf = (index: number) => fillText(text.value.caption.item, { no: index + 1 })
const itemsOf = <T extends string>(ids: T[], labels: Record<T, string>) =>
  ids.map((id) => ({ id, label: labels[id] }))

function onInput(event: Event) {
  const field = event.target as HTMLTextAreaElement
  const next = limitLines(field.value)
  if (next !== field.value) field.value = next
  caption.value.text = next
}

/** 底框和文字颜色太接近时看不清，换成描边的颜色 */
function setPlate(item: StickerCaption, plate: CaptionPlate) {
  if (item.plate === 'none' && plate !== 'none') {
    item.plateColor = item.stroke === item.color ? '#ffffff' : item.stroke
    item.strokeWidth = 0
  }
  item.plate = plate
}
</script>
