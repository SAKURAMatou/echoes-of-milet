<template>
  <button
    ref="rootRef"
    type="button"
    class="pet-avatar echo-focus pointer-events-auto relative block touch-none select-none rounded-full outline-none"
    :class="dragging ? 'pet-avatar--dragging' : 'pet-avatar--grab'"
    :aria-label="label"
    :style="{
      width: `${sizePx}px`,
      height: `${sizePx}px`,
    }"
  >
    <span
      v-if="layer"
      aria-hidden="true"
      class="pet-avatar__stage absolute inset-0"
      :class="{ 'is-blending': outgoing }"
    >
      <span ref="layerRef" class="pet-avatar__layer absolute inset-0" :style="petLayerStyle(layer)" />
      <span
        v-if="outgoing"
        ref="outgoingRef"
        class="pet-avatar__layer absolute inset-0"
        :style="petLayerStyle(outgoing)"
      />
    </span>
    <span
      v-else
      aria-hidden="true"
      class="pet-avatar__fallback absolute inset-0 grid place-items-center text-base font-black text-echo-teal/75"
    >
      Jean
    </span>
    <span class="sr-only">{{ label }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import type { ResolvedPetAnimationAsset } from '@/assets/pet'
import { PetFramePlayer, resolvePetCell } from '@/composables/pet/petFramePlayer'
import {
  isNeutralPetFrame,
  petLayerStyle,
  shouldBlendPetLayers,
  type PetLayer,
} from '@/composables/pet/petLayerCore'
import type { PetAction, PetPlayback } from '@/composables/pet/petTypes'
import { PET_ACTION_BLEND_MS } from '@/config/pet'

const props = defineProps<{
  action: PetAction
  animationGeneration: number
  playback: PetPlayback
  meta: ResolvedPetAnimationAsset | null
  sheetReady: boolean
  staticSrc: string
  sizePx: number
  dragging: boolean
  label: string
  motionEnabled: boolean
  documentVisible: boolean
}>()

const emit = defineEmits<{
  complete: [generation: number]
}>()

const rootRef = ref<HTMLElement | null>(null)
const layerRef = ref<HTMLElement | null>(null)
const outgoingRef = ref<HTMLElement | null>(null)
const player = new PetFramePlayer()
const currentFrame = ref(0)
const staticPose = ref(false)
let animationFrame = 0
let lastTimestamp = 0
let lastAction = ''
let lastGeneration = -1
let completionSentFor = -1

const layer = computed<PetLayer | null>(() => {
  const { meta } = props
  if (!meta) return null
  const source = { frameSize: meta.frameWidth, anchor: meta.anchor }
  if (props.sheetReady && props.motionEnabled && !staticPose.value) {
    return {
      ...source,
      src: meta.src,
      columns: Math.max(1, meta.columns),
      rows: Math.max(1, meta.rows),
      frame: resolvePetCell(meta, currentFrame.value),
      align: meta.align,
      neutral: isNeutralPetFrame(
        props.action,
        props.playback,
        currentFrame.value,
        meta.frameCount,
      ),
    }
  }
  if (!props.staticSrc) return null
  // 动作的静态图缺失时，宿主会改给待机静态图
  const ownStatic = props.staticSrc === meta.staticSrc
  return {
    ...source,
    src: props.staticSrc,
    columns: 1,
    rows: 1,
    frame: 0,
    align: ownStatic ? meta.align : null,
    neutral: !ownStatic || props.action === 'idle',
  }
})

/** 上一次真正画到屏幕上的画面，切换动作时用它淡出 */
let renderedLayer: PetLayer | null = null
const outgoing = shallowRef<PetLayer | null>(null)
let blendAnimations: Animation[] = []

function endBlend() {
  blendAnimations.splice(0).forEach((animation) => animation.cancel())
  outgoing.value = null
}

async function blendFrom(previous: PetLayer) {
  endBlend()
  outgoing.value = previous
  // 等新旧两层都进入 DOM；仍在同一帧内，屏幕上不会先闪出新画面
  await nextTick()
  if (outgoing.value !== previous) return
  const options = { duration: PET_ACTION_BLEND_MS, fill: 'forwards' as const }
  const fadeIn = layerRef.value?.animate?.([{ opacity: 0 }, { opacity: 1 }], options)
  const fadeOut = outgoingRef.value?.animate?.([{ opacity: 1 }, { opacity: 0 }], options)
  if (!fadeIn || !fadeOut) {
    fadeIn?.cancel()
    endBlend()
    return
  }
  blendAnimations = [fadeIn, fadeOut]
  fadeOut.onfinish = () => {
    if (outgoing.value === previous) endBlend()
  }
}

function shouldRunFrameLoop() {
  return props.motionEnabled && props.documentVisible && props.sheetReady
}

function stopFrameLoop() {
  if (animationFrame && typeof window !== 'undefined') {
    window.cancelAnimationFrame(animationFrame)
  }
  animationFrame = 0
  lastTimestamp = 0
}

function startFrameLoop() {
  if (animationFrame) return
  if (!shouldRunFrameLoop()) return
  lastTimestamp = 0
  animationFrame = requestAnimationFrame(tick)
}

function resetPlayer() {
  const meta = props.meta
  if (!meta) return
  player.select(
    props.action,
    meta,
    props.playback,
    props.playback === 'reverseOnce' ? currentFrame.value : undefined,
  )
  currentFrame.value = props.playback === 'reverseOnce' ? currentFrame.value : 0
  staticPose.value = false
  completionSentFor = -1
  lastAction = props.action
  lastGeneration = props.animationGeneration
  lastTimestamp = 0

  if (renderedLayer && props.motionEnabled && shouldBlendPetLayers(renderedLayer, layer.value)) {
    void blendFrom(renderedLayer)
  } else {
    endBlend()
  }
}

function tick(timestamp: number) {
  animationFrame = 0
  if (!props.meta || !shouldRunFrameLoop()) {
    lastTimestamp = 0
    return
  }

  if (lastTimestamp === 0) {
    lastTimestamp = timestamp
    animationFrame = requestAnimationFrame(tick)
    return
  }

  const delta = Math.min(1000, timestamp - lastTimestamp)
  lastTimestamp = timestamp
  animationFrame = requestAnimationFrame(tick)
  const result = player.tick(delta)
  currentFrame.value = result.frame
  if (!result.ended) {
    staticPose.value = false
    return
  }

  staticPose.value = false
  if (completionSentFor !== props.animationGeneration) {
    completionSentFor = props.animationGeneration
    emit('complete', props.animationGeneration)
  }
  stopFrameLoop()
}

watch(
  layer,
  (value) => {
    renderedLayer = value
  },
  { flush: 'post', immediate: true },
)

watch(
  () => [props.action, props.animationGeneration, props.playback, props.meta] as const,
  () => {
    const meta = props.meta
    if (
      !meta ||
      (lastAction === props.action && lastGeneration === props.animationGeneration)
    ) {
      return
    }
    resetPlayer()
    startFrameLoop()
  },
  { immediate: true },
)

watch(
  () => [props.motionEnabled, props.documentVisible, props.sheetReady] as const,
  () => {
    if (shouldRunFrameLoop()) {
      startFrameLoop()
    } else {
      stopFrameLoop()
    }
  },
  { immediate: true },
)

onMounted(() => {
  resetPlayer()
  startFrameLoop()
})

onBeforeUnmount(() => {
  stopFrameLoop()
  endBlend()
})

function focusSelf() {
  rootRef.value?.focus({ preventScroll: true })
}

function getElement() {
  return rootRef.value
}

defineExpose({ getElement, focus: focusSelf })
</script>

<style scoped>
.pet-avatar {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: grab;
}

.pet-avatar--dragging {
  cursor: grabbing;
}

.pet-avatar:focus-visible {
  outline: 3px solid rgb(49 127 141 / 0.7);
  outline-offset: 3px;
}

.pet-avatar__stage {
  pointer-events: none;
  isolation: isolate;
}

.pet-avatar__layer {
  background-repeat: no-repeat;
  /* 前半段是素材透明边距的统一修正，后半段是单个动作的大小校准 */
  transform: translate3d(-7.5%, -1.25%, 0) scale(1.25)
    translate(var(--pet-align-x, 0%), var(--pet-align-y, 0%)) scale(var(--pet-align-scale, 1));
  transform-origin: center;
}

/* 两层透明度相加恰好为 1，重叠处不会在淡化中途变得半透明 */
.pet-avatar__stage.is-blending .pet-avatar__layer {
  mix-blend-mode: plus-lighter;
}

.pet-avatar__fallback {
  pointer-events: none;
  user-select: none;
}
</style>
