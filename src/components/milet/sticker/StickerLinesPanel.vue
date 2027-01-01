<template>
  <div class="grid gap-4">
    <div>
      <div v-if="shots.length" class="mb-3 flex flex-wrap items-center gap-2">
        <button
          v-for="(shot, index) in shots"
          :key="shot.id"
          type="button"
          class="relative h-14 w-20 cursor-pointer overflow-hidden rounded-control"
          :class="
            shot.id === selected?.id ? 'ring-3 ring-echo-teal' : 'opacity-75 hover:opacity-100'
          "
          :aria-label="fillText(text.lines.select, { no: index + 1 })"
          :aria-pressed="shot.id === selected?.id"
          @click="source.selectedId.value = shot.id"
        >
          <WallpaperThumb :source="shot.source" :width="160" :height="112" />
        </button>
      </div>
      <div class="flex flex-wrap gap-2">
        <EchoButton v-if="hasVideo" :disabled="full" @click="$emit('pick')">
          {{ text.lines.fromVideo }}
        </EchoButton>
        <EchoButton
          :variant="hasVideo ? 'outline' : 'primary'"
          :disabled="full"
          @click="$emit('chooseVideo')"
        >
          {{ hasVideo ? text.lines.changeVideo : text.lines.fromVideo }}
        </EchoButton>
        <EchoButton variant="outline" :disabled="full" @click="$emit('chooseImages')">
          {{ text.lines.addImages }}
        </EchoButton>
      </div>
      <p class="mt-2 text-[0.8rem] leading-relaxed text-echo-muted">
        <template v-if="source.loading.value">{{ text.image.loading }}</template>
        <template v-else>
          <template v-if="shots.length">
            {{ fillText(text.lines.count, { count: shots.length, max: MAX_SHOTS }) }} ·
          </template>
          {{ text.lines.hint }}
        </template>
      </p>
      <p
        v-if="source.issue.value"
        role="alert"
        class="mt-1 text-[0.82rem] font-bold text-echo-rose"
      >
        {{ fillText(text.image.issues[source.issue.value], { max: MAX_SHOTS }) }}
      </p>
    </div>

    <template v-if="selected">
      <div class="flex flex-wrap gap-2">
        <template v-if="shots.length > 1">
          <StickerChip
            :active="false"
            :disabled="shots[0].id === selected.id"
            @click="source.move(selected.id, -1)"
          >
            {{ text.image.earlier }}
          </StickerChip>
          <StickerChip
            :active="false"
            :disabled="shots[shots.length - 1].id === selected.id"
            @click="source.move(selected.id, 1)"
          >
            {{ text.image.later }}
          </StickerChip>
        </template>
        <StickerChip :active="false" @click="source.remove(selected.id)">
          {{ text.image.remove }}
        </StickerChip>
      </div>
      <div>
        <p class="text-[0.86rem]">{{ text.lines.band }}</p>
        <p class="mb-2 mt-1 text-[0.78rem] leading-relaxed text-echo-muted">
          {{ text.lines.bandHint }}
        </p>
        <StickerBandEditor v-model="source.band.value" :source="selected.source" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperThumb from '@/components/milet/wallpaper/WallpaperThumb.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { MAX_SHOTS, type StickerLines } from '@/composables/sticker/useStickerLines'
import StickerBandEditor from './StickerBandEditor.vue'
import StickerChip from './StickerChip.vue'

const props = defineProps<{ source: StickerLines; hasVideo: boolean }>()
defineEmits<{ pick: []; chooseVideo: []; chooseImages: [] }>()

const text = useStickerText()
const shots = computed(() => props.source.shots.value)
const selected = computed(() => props.source.selected.value)
const full = computed(() => props.source.room.value <= 0)
</script>
