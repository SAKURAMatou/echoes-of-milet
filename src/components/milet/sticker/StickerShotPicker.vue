<template>
  <WallpaperDialog :title="text.picker.title" :close-label="text.crop.cancel" @close="cancel">
    <p class="shrink-0 px-4 py-2 text-[0.82rem] text-echo-muted sm:px-5">{{ text.picker.hint }}</p>
    <div class="relative min-h-0 flex-1 bg-echo-night-water-deep">
      <video
        ref="element"
        muted
        playsinline
        preload="auto"
        class="h-full w-full object-contain"
        aria-hidden="true"
        tabindex="-1"
        @ended="onEnded"
      ></video>
      <p
        v-if="note"
        role="status"
        class="absolute inset-0 grid place-items-center p-6 text-center text-[0.9rem] font-bold text-white"
      >
        {{ note }}
      </p>
    </div>
    <footer class="grid shrink-0 gap-2.5 border-t border-echo-line-soft px-4 py-3 sm:px-5">
      <div class="flex items-center gap-3">
        <StickerPlayButton
          :playing="mode === 'free'"
          :disabled="!ready"
          :aria-label="mode === 'free' ? text.picker.pause : text.picker.play"
          @click="mode === 'free' ? show(time) : play('free')"
        />
        <input
          type="range"
          class="h-11 min-w-0 flex-1 cursor-pointer accent-echo-teal"
          min="0"
          :max="last"
          step="0.01"
          :value="time"
          :disabled="!ready"
          :aria-label="text.clip.position"
          :aria-valuetext="formatTime(time)"
          @input="show(Number(($event.target as HTMLInputElement).value))"
        />
        <output class="shrink-0 font-accent text-[0.76rem] tabular-nums text-echo-muted">
          {{ formatTime(time, false) }} / {{ formatTime(duration, false) }}
        </output>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="step in STEPS"
          :key="step"
          type="button"
          class="min-h-11 min-w-16 flex-1 cursor-pointer rounded-control border border-echo-line-soft bg-white px-1 text-[0.82rem] font-bold tabular-nums hover:border-echo-teal disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
          :disabled="!ready"
          @click="nudge(step)"
        >
          {{ text.clip.steps[step] }}
        </button>
        <EchoButton
          track="sky"
          class="max-sm:w-full sm:ml-auto"
          :disabled="!ready || left <= 0"
          @click="take"
        >
          {{ text.picker.take }}
        </EchoButton>
      </div>
      <div class="flex min-h-14 items-center gap-3">
        <div class="flex min-w-0 flex-1 gap-2 overflow-x-auto py-1">
          <button
            v-for="(shot, index) in shots"
            :key="shot.time"
            type="button"
            class="group relative h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-control"
            :aria-label="fillText(text.picker.drop, { no: index + 1 })"
            :title="fillText(text.picker.drop, { no: index + 1 })"
            @click="drop(index)"
          >
            <WallpaperThumb :source="shot.source" :width="128" :height="96" />
            <span
              class="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-[0.8rem] leading-none text-white"
              aria-hidden="true"
              >×</span
            >
          </button>
          <p v-if="!shots.length" class="self-center text-[0.8rem] text-echo-muted">
            {{ counted }}
          </p>
        </div>
        <p v-if="shots.length" role="status" class="shrink-0 text-[0.78rem] text-echo-muted">
          {{ counted }}
        </p>
        <EchoButton :disabled="!shots.length" @click="save">{{ text.crop.done }}</EchoButton>
      </div>
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { computed, markRaw, ref } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import WallpaperThumb from '@/components/milet/wallpaper/WallpaperThumb.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { formatTime, stepFrames } from '@/composables/sticker/clipRange'
import { useClipPlayer } from '@/composables/sticker/useClipPlayer'
import { scaledCopy } from '@/composables/wallpaper/photoSource'
import StickerPlayButton from './StickerPlayButton.vue'

const STEPS = ['backSecond', 'backFrame', 'nextFrame', 'nextSecond'] as const
/** 取下来的画面最大到这么大 */
const SHOT_EDGE = 1600

/** room 是还能取几张 */
const props = defineProps<{ url: string; room: number }>()
const emit = defineEmits<{ close: []; save: [sources: HTMLCanvasElement[]] }>()

const text = useStickerText()
const { element, status, mode, time, frameTime, duration, play, show, onEnded } = useClipPlayer(
  props.url,
  () => ({ start: 0, end: 0 }),
)
const ready = computed(() => status.value === 'ready')
const last = computed(() => Math.max(0, duration.value - 0.05))
const note = computed(() => {
  if (status.value === 'opening') return text.value.video.statuses.opening
  return status.value === 'failed' ? text.value.video.issues.unsupported : ''
})

const shots = ref<{ time: number; source: HTMLCanvasElement }[]>([])
const left = computed(() => props.room - shots.value.length)
const counted = computed(() =>
  fillText(text.value.picker.taken, { count: shots.value.length, room: left.value }),
)

function nudge(step: (typeof STEPS)[number]) {
  const moved = {
    backSecond: time.value - 1,
    backFrame: stepFrames(time.value, -1, frameTime.value),
    nextFrame: stepFrames(time.value, 1, frameTime.value),
    nextSecond: time.value + 1,
  }[step]
  show(Math.min(last.value, Math.max(0, moved)))
}

/** 取屏幕上正显示的画面，播放时也不用先停 */
function take() {
  const video = element.value
  if (!video || video.readyState < 2) return
  const at = video.currentTime
  // 连点两下不重复取同一帧
  if (shots.value.some((shot) => Math.abs(shot.time - at) < frameTime.value / 2)) return
  const source = markRaw(scaledCopy(video, video.videoWidth, video.videoHeight, SHOT_EDGE))
  shots.value.push({ time: at, source })
}

function drop(index: number) {
  const [{ source }] = shots.value.splice(index, 1)
  source.width = source.height = 0
}

function cancel() {
  for (const { source } of shots.value) source.width = source.height = 0
  emit('close')
}

/** 回头补取的画面按先后放好 */
function save() {
  const sorted = [...shots.value].sort((a, b) => a.time - b.time)
  emit(
    'save',
    sorted.map(({ source }) => source),
  )
}
</script>
