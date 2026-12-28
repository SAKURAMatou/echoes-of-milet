<template>
  <button
    ref="rootRef"
    type="button"
    class="pet-dock echo-focus pointer-events-auto grid place-items-center overflow-hidden rounded-full"
    :aria-label="label"
    :title="label"
    :style="{ width: `${sizePx}px`, height: `${sizePx}px` }"
  >
    <span v-if="faceSrc" aria-hidden="true" class="pet-dock__face" :style="faceStyle" />
    <span v-else aria-hidden="true" class="text-[0.65rem] font-black text-echo-teal">Jean</span>
  </button>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  sizePx: number
  label: string
  /** 待机静态图；头像从里面截取，不另做素材 */
  faceSrc: string
}>()

/** 待机静态图（256×256）里头部所在的正方形 */
const FACE = { x: 50, y: 41, size: 86 }

const rootRef = ref<HTMLElement | null>(null)
const faceStyle = computed(() => {
  const scale = props.sizePx / FACE.size
  return {
    backgroundImage: `url("${props.faceSrc}")`,
    backgroundSize: `${256 * scale}px`,
    backgroundPosition: `${-FACE.x * scale}px ${-FACE.y * scale}px`,
  }
})

defineExpose({ focus: () => rootRef.value?.focus({ preventScroll: true }) })
</script>

<style scoped>
.pet-dock {
  border: 1px solid rgb(145 202 198 / 0.85);
  background: linear-gradient(145deg, rgb(255 253 243 / 0.97), rgb(239 250 247 / 0.94));
  box-shadow: 0 12px 26px -14px rgb(17 75 76 / 0.72);
  cursor: pointer;
  transition: scale var(--echo-duration-micro) var(--echo-ease-standard);
}

.pet-dock:hover {
  scale: 1.08;
}

.pet-dock__face {
  width: 100%;
  height: 100%;
  background-repeat: no-repeat;
}
</style>
