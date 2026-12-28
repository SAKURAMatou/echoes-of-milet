<template>
  <WallpaperDialog :title="text.clip.title" :close-label="text.crop.cancel" @close="$emit('close')">
    <p class="shrink-0 px-4 py-2 text-[0.82rem] text-echo-muted sm:px-5">{{ text.clip.hint }}</p>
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
      <!-- 粗找：整段视频 -->
      <div class="flex items-center gap-3">
        <StickerChip :active="finding" :disabled="!ready" class="shrink-0" @click="toggleFind">
          {{ finding ? text.clip.stop : text.clip.find }}
        </StickerChip>
        <input
          type="range"
          class="h-11 min-w-0 flex-1 cursor-pointer accent-echo-teal"
          min="0"
          :max="limits.duration"
          step="0.01"
          :value="finding ? time : clip.start"
          :disabled="!ready"
          :aria-label="text.clip.position"
          :aria-valuetext="formatTime(finding ? time : clip.start, false)"
          @input="startAt(Number(($event.target as HTMLInputElement).value))"
        />
        <output class="shrink-0 font-accent text-[0.76rem] tabular-nums text-echo-muted">
          {{ formatTime(finding ? time : clip.start, false) }} /
          {{ formatTime(limits.duration, false) }}
        </output>
      </div>

      <!-- 细调：选框附近的几秒 -->
      <div
        class="relative h-14 cursor-pointer touch-none select-none px-3 transition-opacity"
        :class="finding && 'pointer-events-none opacity-40'"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerEnd"
        @pointercancel="onPointerEnd"
      >
        <div ref="stripRef" class="relative h-full">
          <StickerFilmstrip
            :url="url"
            :from="from"
            :span="span"
            class="absolute inset-0 rounded-control"
          />
          <div class="absolute inset-0 overflow-hidden rounded-control">
            <div
              class="absolute inset-y-0 shadow-[0_0_0_4000px_rgb(5_12_28/0.55)]"
              :style="clipStyle"
            ></div>
          </div>
          <div
            class="absolute inset-y-0 cursor-grab border-y-[3px] border-echo-teal focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-echo-sky"
            :style="clipStyle"
            role="slider"
            tabindex="0"
            :aria-label="text.clip.strip"
            aria-valuemin="0"
            :aria-valuemax="limits.duration - clip.length"
            :aria-valuenow="clip.start"
            :aria-valuetext="formatTime(clip.start)"
            @keydown="onKey"
          >
            <i
              class="absolute -inset-y-[3px] right-full w-3 cursor-ew-resize rounded-l-md bg-echo-teal"
            ></i>
            <i
              class="absolute -inset-y-[3px] left-full w-3 cursor-ew-resize rounded-r-md bg-echo-teal"
            ></i>
            <i
              v-if="mode === 'loop'"
              class="absolute inset-y-0 w-0.5 bg-white"
              :style="{ left: `${((time - clip.start) / clip.length) * 100}%` }"
            ></i>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-[1fr_1fr_6.4rem_1fr_1fr] gap-1.5 sm:mx-auto sm:w-[27rem] sm:gap-2">
        <button
          v-for="step in BACK_STEPS"
          :key="step"
          type="button"
          :class="STEP_BUTTON"
          :disabled="!ready"
          @click="nudge(step)"
        >
          {{ text.clip.steps[step] }}
        </button>
        <input
          type="text"
          autocomplete="off"
          enterkeyhint="done"
          class="h-11 min-w-0 rounded-control border border-echo-line bg-white text-center font-accent text-[0.92rem] tabular-nums"
          :value="formatTime(clip.start)"
          :disabled="!ready"
          :aria-label="text.clip.start"
          @focus="($event.target as HTMLInputElement).select()"
          @change="onTyped"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
        />
        <button
          v-for="step in NEXT_STEPS"
          :key="step"
          type="button"
          :class="STEP_BUTTON"
          :disabled="!ready"
          @click="nudge(step)"
        >
          {{ text.clip.steps[step] }}
        </button>
      </div>

      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <StickerPlayButton
            :playing="mode === 'loop'"
            :disabled="!ready"
            :aria-label="mode === 'loop' ? text.stage.pause : text.clip.loop"
            @click="mode === 'loop' ? pause() : play('loop')"
          />
          <span class="text-[0.82rem] tabular-nums text-echo-muted">
            {{ fillText(text.clip.length, { seconds: clip.length.toFixed(1) }) }}
          </span>
        </div>
        <EchoButton :disabled="!ready" @click="save">{{ text.crop.done }}</EchoButton>
      </div>
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import {
  fitClip,
  formatTime,
  moveClip,
  parseTime,
  stepFrames,
  STRIP_SECONDS,
  stripActionAt,
  stripFrom,
  trimEnd,
  trimStart,
  type Clip,
  type ClipLimits,
} from '@/composables/sticker/clipRange'
import { useClipPlayer } from '@/composables/sticker/useClipPlayer'
import StickerChip from './StickerChip.vue'
import StickerFilmstrip from './StickerFilmstrip.vue'
import StickerPlayButton from './StickerPlayButton.vue'

const BACK_STEPS = ['backSecond', 'backFrame'] as const
const NEXT_STEPS = ['nextFrame', 'nextSecond'] as const
type Step = (typeof BACK_STEPS)[number] | (typeof NEXT_STEPS)[number]
const STEP_BUTTON =
  'min-h-11 cursor-pointer rounded-control border border-echo-line-soft bg-white px-0.5 text-[0.82rem] font-bold tabular-nums hover:border-echo-teal disabled:cursor-not-allowed disabled:opacity-40'

const props = defineProps<{ url: string; initial: Clip; limits: ClipLimits }>()
const emit = defineEmits<{ close: []; save: [clip: Clip] }>()

const text = useStickerText()
const clip = shallowRef<Clip>(fitClip(props.initial, props.limits))
const span = Math.min(STRIP_SECONDS, props.limits.duration)
/** 胶片条从第几秒开始 */
const from = ref(stripFrom(clip.value, props.limits.duration, span))

const { element, status, mode, time, frameTime, play, pause, show, onEnded } = useClipPlayer(
  props.url,
  () => ({ start: clip.value.start, end: clip.value.start + clip.value.length }),
)
const ready = computed(() => status.value === 'ready')
const finding = computed(() => mode.value === 'free')
const note = computed(() => {
  if (status.value === 'opening') return text.value.video.statuses.opening
  return status.value === 'failed' ? text.value.video.issues.read : ''
})
const clipStyle = computed(() => ({
  left: `${((clip.value.start - from.value) / span) * 100}%`,
  width: `${(clip.value.length / span) * 100}%`,
}))

/** 选框动过之后，太靠边就让胶片条重新居中 */
function settle() {
  from.value = stripFrom(clip.value, props.limits.duration, span, from.value)
}

/** 从这里开始，长度不变 */
function startAt(start: number) {
  clip.value = fitClip({ ...clip.value, start }, props.limits)
  settle()
  show(clip.value.start)
}

/* ---------- 粗找 ---------- */

function toggleFind() {
  if (finding.value) startAt(time.value)
  else play('free')
}

function onTyped(event: Event) {
  const input = event.target as HTMLInputElement
  const typed = parseTime(input.value)
  if (typed !== null) startAt(typed)
  // 看不懂或超出范围时，显示实际的开始时间
  input.value = formatTime(clip.value.start)
}

/* ---------- 细调 ---------- */

function nudge(step: Step) {
  const { start } = clip.value
  if (step === 'backSecond') startAt(start - 1)
  else if (step === 'nextSecond') startAt(start + 1)
  else startAt(stepFrames(start, step === 'nextFrame' ? 1 : -1, frameTime.value))
}

function onKey(event: KeyboardEvent) {
  const back = event.key === 'ArrowLeft' || event.key === 'ArrowDown'
  if (!back && event.key !== 'ArrowRight' && event.key !== 'ArrowUp') return
  event.preventDefault()
  if (!ready.value) return
  if (event.shiftKey) nudge(back ? 'backSecond' : 'nextSecond')
  else nudge(back ? 'backFrame' : 'nextFrame')
}

const stripRef = ref<HTMLElement | null>(null)
/** 按下时的状态，拖动过程都从这里算 */
let grab: { id: number; x: number; clip: Clip; action: 'start' | 'end' | 'move' } | null = null

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || grab || !ready.value) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  const rect = stripRef.value!.getBoundingClientRect()
  const x = event.clientX - rect.left
  const pixels = rect.width / span
  const left = (clip.value.start - from.value) * pixels
  const reach = event.pointerType === 'mouse' ? 13 : 22
  const action = stripActionAt(x, left, left + clip.value.length * pixels, reach)
  if (action === 'jump') {
    // 点选框外面：选框的中间移到这里，可以接着拖
    const start = from.value + x / pixels - clip.value.length / 2
    clip.value = fitClip({ ...clip.value, start }, props.limits)
    show(clip.value.start)
  } else pause()
  grab = {
    id: event.pointerId,
    x: event.clientX,
    clip: clip.value,
    action: action === 'jump' ? 'move' : action,
  }
}

function onPointerMove(event: PointerEvent) {
  if (!grab || event.pointerId !== grab.id) return
  const delta = ((event.clientX - grab.x) / stripRef.value!.clientWidth) * span
  if (!delta) return
  if (grab.action === 'move') {
    // 拖动时胶片条不动，选框最多到边上
    const low = from.value - grab.clip.start
    const high = from.value + span - grab.clip.length - grab.clip.start
    clip.value = moveClip(grab.clip, Math.min(high, Math.max(low, delta)), props.limits)
  } else {
    const trim = grab.action === 'start' ? trimStart : trimEnd
    clip.value = trim(grab.clip, delta, props.limits)
  }
  // 拖结尾时看结尾的画面
  const { start, length } = clip.value
  show(grab.action === 'end' ? start + length - frameTime.value / 2 : start)
}

function onPointerEnd(event: PointerEvent) {
  if (!grab || event.pointerId !== grab.id) return
  grab = null
  settle()
}

function save() {
  // 还在边播边找时，以停下的地方为准
  if (finding.value) startAt(time.value)
  emit('save', clip.value)
}
</script>
