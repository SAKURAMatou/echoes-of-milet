<template>
  <div
    class="relative overflow-hidden rounded-lg"
    :style="{
      background: `linear-gradient(${backdrop?.[0] ?? '#e8f0f3'}, ${backdrop?.[1] ?? '#f5f8f9'})`,
    }"
  >
    <canvas
      ref="canvasRef"
      class="block h-full w-full cursor-grab touch-pan-y select-none outline-offset-[-3px] active:cursor-grabbing"
      tabindex="0"
      role="img"
      :aria-label="text.stage.label"
    ></canvas>
    <p
      v-if="message"
      class="pointer-events-none absolute inset-x-4 top-3 mx-auto w-fit rounded-full bg-white/85 px-3.5 py-1.5 text-center text-[0.8rem] font-bold text-echo-teal-deep"
      role="status"
    >
      {{ message }}
    </p>
    <div
      class="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2"
    >
      <p class="pb-1 text-[0.72rem] leading-snug text-echo-muted max-sm:max-w-[5.8rem]">
        {{ text.stage.hint[kind] }}
      </p>
      <div
        class="pointer-events-auto flex shrink-0 justify-end gap-2 max-sm:flex-col max-sm:items-end"
      >
        <button v-if="canTilt" type="button" :class="BUTTON" @click="tilt">
          {{ text.stage.tilt }}
        </button>
        <button v-if="kind === 'card'" type="button" :class="BUTTON" @click="stage?.turn(1)">
          {{ text.stage.flip }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import { usePopCardText } from '@/composables/lang/popCard'
import type { FaceSpec } from '@/composables/popCard/face'
import type { PopStage } from '@/composables/popCard/stage'
import type { StandOptions } from '@/composables/popCard/standArt'
import type { PopAdjust, PopKind, PopPicture } from '@/composables/popCard/types'

const BUTTON =
  'min-h-11 cursor-pointer rounded-full border border-echo-line bg-white/90 px-3.5 text-[0.84rem] font-bold text-echo-text hover:border-echo-teal'

const props = defineProps<{
  kind: PopKind
  picture: PopPicture | null
  spec: FaceSpec | null
  adjust: PopAdjust
  stand: StandOptions
  /** 正在处理照片时的提示 */
  note: string
}>()
const emit = defineEmits<{ ready: [ok: boolean] }>()

const text = usePopCardText()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const stage = shallowRef<PopStage | null>(null)
const problem = ref<'noWebgl' | 'noStand' | 'tiltFailed' | null>(null)
const canTilt = ref(false)
const backdrop = computed(() => props.spec?.colors.backdrop)
const message = computed(
  () =>
    props.note ||
    (problem.value ? text.value.stage[problem.value] : stage.value ? '' : text.value.stage.loading),
)

let alive = true

function show() {
  if (!stage.value || !props.picture || !props.spec) return
  const shown = stage.value.show(props.kind, props.picture, props.spec, props.adjust, props.stand)
  problem.value = shown ? null : 'noStand'
  emit('ready', shown)
}

onMounted(async () => {
  try {
    const { PopStage } = await import('@/composables/popCard/stage')
    if (!alive || !canvasRef.value) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.value = new PopStage(canvasRef.value, calm)
    canTilt.value =
      window.matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window
    show()
  } catch (error) {
    console.error('pop card stage failed', error)
    problem.value = 'noWebgl'
    emit('ready', false)
  }
})
onBeforeUnmount(() => {
  alive = false
  stage.value?.dispose()
})

watch(() => [props.kind, props.picture, props.spec] as const, show)
watch(
  () => ({ ...props.stand }),
  () => props.kind === 'stand' && show(),
)
watch(
  () => ({ ...props.adjust }),
  (adjust) => stage.value?.place(adjust),
)

async function tilt() {
  try {
    if (await stage.value?.followTilt()) canTilt.value = false
    else problem.value = 'tiltFailed'
  } catch {
    problem.value = 'tiltFailed'
  }
}

defineExpose({ stage })
</script>
