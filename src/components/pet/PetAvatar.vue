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
import { PET_REST_CLIPS } from '@/composables/pet/petRestCore'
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

/** 提前约一帧醒来，换帧时刻仍由浏览器的绘制决定 */
const TICK_LEAD_MS = 17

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
let frameTimer = 0
let lastTimestamp = 0
let expectedWaitMs = 0
let lastAction = ''
let lastGeneration = -1
let completionSentFor = -1

const layer = computed<PetLayer | null>(() => {
  const { meta } = props
  if (!meta) return null
  if (props.sheetReady && props.motionEnabled && !staticPose.value) {
    return {
      src: meta.src,
      columns: Math.max(1, meta.columns),
      rows: Math.max(1, meta.rows),
      frame: resolvePetCell(meta, currentFrame.value),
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
    src: props.staticSrc,
    columns: 1,
    rows: 1,
    frame: 0,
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
  if (animationFrame) window.cancelAnimationFrame(animationFrame)
  if (frameTimer) window.clearTimeout(frameTimer)
  animationFrame = 0
  frameTimer = 0
  lastTimestamp = 0
}

function requestTick() {
  animationFrame = requestAnimationFrame(tick)
}

/** 画面不变时不占用帧回调：睡到快该换帧时，再交给浏览器的下一次绘制 */
function scheduleTick(remainingMs: number) {
  expectedWaitMs = remainingMs
  const sleepMs = remainingMs - (performance.now() - lastTimestamp) - TICK_LEAD_MS
  if (sleepMs < 1) {
    requestTick()
    return
  }
  if (sleepMs === Number.POSITIVE_INFINITY) return
  frameTimer = window.setTimeout(() => {
    frameTimer = 0
    requestTick()
  }, sleepMs)
}

function startFrameLoop() {
  if (animationFrame || frameTimer) return
  if (!shouldRunFrameLoop()) return
  lastTimestamp = 0
  requestTick()
}

/** 倒放和起身从眼前的姿势开始；坐着时直接接着趴下，不先站起来 */
function startFrame(): number | undefined {
  if (props.playback === 'reverseOnce') return currentFrame.value
  if (props.playback === 'rise') return lastAction === props.action ? currentFrame.value : 0
  if (props.playback === 'rest' && props.action === 'sleep' && lastAction === 'sit') {
    const seated = currentFrame.value >= PET_REST_CLIPS.sit.seatedFrame
    return seated ? PET_REST_CLIPS.sleep.seatedFrame : 0
  }
  return undefined
}

function resetPlayer() {
  const meta = props.meta
  if (!meta) return
  // 待机可能正睡着等下一帧，新动作不能跟着等
  stopFrameLoop()
  player.select(props.action, meta, props.playback, startFrame())
  currentFrame.value = player.frame
  staticPose.value = false
  completionSentFor = -1
  lastAction = props.action
  lastGeneration = props.animationGeneration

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

  // 浏览器卡住很久时最多补 1 秒，避免动作被整段跳过
  const delta = lastTimestamp
    ? Math.min(expectedWaitMs + 1000, timestamp - lastTimestamp)
    : 0
  lastTimestamp = timestamp
  const result = player.tick(delta)
  currentFrame.value = result.frame
  staticPose.value = false
  if (!result.ended) {
    scheduleTick(result.remainingMs)
    return
  }

  stopFrameLoop()
  if (completionSentFor !== props.animationGeneration) {
    completionSentFor = props.animationGeneration
    emit('complete', props.animationGeneration)
  }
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
  // 宿主会带着最后的画面淡出，进行中的交叉淡化要让它自然播完
  blendAnimations.forEach((animation) => (animation.onfinish = null))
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
  /* 素材透明边距的统一修正 */
  transform: translate3d(-7.5%, -1.25%, 0) scale(1.25);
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
